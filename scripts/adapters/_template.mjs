// 51invest data-source adapter template (R83 / Wave E1, 2026-12-30).
// Independent implementation following core/docs/107-data-source-adapter-contract-2026-12-30.md.
// It does not copy code from OpenBB (AGPL-3.0) or any other copyleft project; only the general provider-adapter idea
// (metadata → fetch → extract → normalize → validate → raw archive → ledger) is implemented from scratch.
//
// How to use for a new source:
//   1. Copy this file to scripts/adapters/<sourceId>.mjs and fill SOURCE_META + SERIES_SPEC.
//   2. Fetch raw bytes with fetchBuffer() (retries only on network/429/5xx; NEVER bypasses 401/402/403/429);
//      write the untouched raw file under data/raw/<YYYY-MM-DD>/ and record sha256.
//   3. Normalize into { key, nameZh, nameEn, unitZh, unitEn, points: [[date, number], ...] } and validate with
//      validateSeriesPoints().
//   4. Add SOURCES/META/USE/candidates entries, run build-source-ledger / build-license-review / build-master-ledger,
//      then sync:content → check → build:charts → test:new-sites → Terminal smoke (docs/107 six update points).
import crypto from 'node:crypto';

export class FetchError extends Error {
  constructor(message, { code = 'fetch-error', status = 0, url = '', retryable = false, sourceId = '' } = {}) {
    super(message);
    this.name = 'FetchError';
    this.code = code;
    this.status = status;
    this.url = url;
    this.retryable = retryable;
    this.sourceId = sourceId;
  }
}

export const SOURCE_META_TEMPLATE = {
  id: '<source-id>',
  publisher: '<original publisher>',
  datasetName: '<dataset / table>',
  sourceUrl: 'https://<official landing page>',
  licenseName: '<licence name>',
  licenseUrl: 'https://<licence page>',
  attribution: '<required attribution string>',
  termsCheckedAt: '<YYYY-MM-DD>',
  commercialUse: 'yes|no (...)',
  redistribution: 'yes|no (...)',
  modification: 'yes|no (...)',
  shareAlike: 'no',
  licenseZh: '<中文许可说明>',
  licenseEn: '<English licence note>',
  boundaryZh: '<中文展示边界>',
  boundaryEn: '<English display boundary>'
};

const REQUIRED_META_FIELDS = ['id', 'publisher', 'datasetName', 'sourceUrl', 'licenseName', 'licenseUrl', 'attribution', 'termsCheckedAt', 'commercialUse', 'redistribution', 'modification', 'licenseZh', 'licenseEn', 'boundaryZh', 'boundaryEn'];

export function validateSourceMeta(meta) {
  const errors = [];
  for (const k of REQUIRED_META_FIELDS) if (!meta || !meta[k] || String(meta[k]).trim() === '') errors.push(`missing meta field ${k}`);
  if (meta?.termsCheckedAt && !/^\d{4}-\d{2}-\d{2}$/.test(meta.termsCheckedAt)) errors.push('termsCheckedAt must be YYYY-MM-DD');
  if (meta?.sourceUrl && !/^https?:\/\//.test(meta.sourceUrl)) errors.push('sourceUrl must be http(s)');
  if (meta?.licenseUrl && !/^https?:\/\//.test(meta.licenseUrl)) errors.push('licenseUrl must be http(s)');
  return errors;
}

const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Fetch raw bytes with a strict no-bypass policy.
 * 401/402/403/404 are non-retryable and immediately raise FetchError (record the status; never retry with tricks).
 * 408/425/429/5xx and network timeouts are retried with exponential backoff.
 */
export async function fetchBuffer(url, {
  sourceId = '', userAgent = 'Mozilla/5.0 (51invest Data Observatory; research@51invest.com)',
  timeoutMs = 60000, retries = 3, retryDelayMs = 1500, maxBytes = 64 * 1024 * 1024, headers = {}, fetchImpl = globalThis.fetch
} = {}) {
  let lastError = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetchImpl(url, { headers: { 'User-Agent': userAgent, Accept: '*/*', ...headers }, redirect: 'follow', signal: AbortSignal.timeout(timeoutMs) });
      if (!res.ok) {
        const retryable = RETRYABLE_STATUS.has(res.status);
        if (!retryable || attempt === retries) {
          throw new FetchError(`HTTP ${res.status}`, { code: retryable ? 'http-retryable-exhausted' : 'http-blocked', status: res.status, url, retryable, sourceId });
        }
        await sleep(retryDelayMs * Math.pow(2, attempt));
        continue;
      }
      const len = Number(res.headers.get('content-length') || 0);
      if (len > maxBytes) throw new FetchError(`response too large: ${len} bytes`, { code: 'too-large', status: res.status, url, retryable: false, sourceId });
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > maxBytes) throw new FetchError(`response too large: ${buf.length} bytes`, { code: 'too-large', status: res.status, url, retryable: false, sourceId });
      if (buf.length === 0) throw new FetchError('empty response body', { code: 'empty-response', status: res.status, url, retryable: true, sourceId });
      return buf;
    } catch (e) {
      if (e instanceof FetchError && !e.retryable) throw e;
      lastError = e;
      if (attempt === retries) break;
      await sleep(retryDelayMs * Math.pow(2, attempt));
    }
  }
  if (lastError instanceof FetchError) throw lastError;
  throw new FetchError(`network failure after ${retries + 1} attempts: ${lastError?.message || lastError}`, { code: 'network-error', url, retryable: true, sourceId });
}

export function periodToDate(period, frequency) {
  const s = String(period);
  if (frequency === 'annual') { if (!/^\d{4}/.test(s)) throw new Error(`bad annual period ${s}`); return s.slice(0, 4); }
  if (frequency === 'monthly') { const m = /^(\d{4})-?(\d{2})/.exec(s); if (!m) throw new Error(`bad monthly period ${s}`); return `${m[1]}-${m[2]}`; }
  if (frequency === 'quarterly') {
    const q = /^(\d{4})-?Q([1-4])$/i.exec(s);
    if (q) return `${q[1]}-${String((Number(q[2]) - 1) * 3 + 1).padStart(2, '0')}-01`;
    const m = /^(\d{4})-?(\d{2})/.exec(s);
    if (m) { const month = Number(m[2]); const qm = month <= 3 ? '01' : month <= 6 ? '04' : month <= 9 ? '07' : '10'; return `${m[1]}-${qm}-01`; }
    throw new Error(`bad quarterly period ${s}`);
  }
  const d = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (!d) throw new Error(`bad ${frequency} period ${s}`);
  return `${d[1]}-${d[2]}-${d[3]}`;
}

/** Validate normalized series points: non-empty, finite numbers, ascending and unique dates. */
export function validateSeriesPoints(points, frequency = 'annual') {
  const errors = [];
  if (!Array.isArray(points) || points.length === 0) return ['series has no points'];
  const allowed = new Set(['daily', 'weekly', 'monthly', 'quarterly', 'annual']);
  if (!allowed.has(frequency)) errors.push(`unsupported frequency ${frequency}`);
  let prev = null; const seen = new Set();
  points.forEach((p, i) => {
    if (!Array.isArray(p) || p.length !== 2) { errors.push(`point ${i} is not [date, value]`); return; }
    const [d, v] = p;
    try { periodToDate(d, frequency); } catch (e) { errors.push(`point ${i}: ${e.message}`); }
    if (typeof v !== 'number' || !Number.isFinite(v)) errors.push(`point ${i} non-finite value ${v}`);
    if (prev !== null && String(d) <= String(prev)) errors.push(`point ${i} date not ascending: ${d} after ${prev}`);
    if (seen.has(d)) errors.push(`duplicate date ${d}`);
    seen.add(d); prev = d;
  });
  return errors;
}

export function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }

/** Minimal normalized indicator builder matching registry/snapshot conventions. */
export function buildIndicator({ id, group = 'economy', frequency = 'annual', chartType = 'line-area', titles, units, source, license, method, read, limits, series, sourceId, code, rawFile, rawSha256 }) {
  const metaErrors = validateSourceMeta(source);
  if (metaErrors.length) throw new Error(`invalid source meta: ${metaErrors.join('; ')}`);
  const errors = [];
  for (const s of series || []) for (const e of validateSeriesPoints(s.points, frequency)) errors.push(`${s.key}: ${e}`);
  if (errors.length) throw new Error(`invalid series: ${errors.join('; ')}`);
  return { id, group, frequency, chartType, titleZh: titles.zh, titleEn: titles.en, shortZh: titles.shortZh, shortEn: titles.shortEn, unitZh: units.zh, unitEn: units.en, sourceZh: source.sourceZh, sourceEn: source.sourceEn, sourceUrl: source.sourceUrl, licenseZh: license.zh, licenseEn: license.en, methodZh: method.zh, methodEn: method.en, readZh: read.zh, readEn: read.en, limitsZh: limits.zh, limitsEn: limits.en, series, sourceId, code, rawFile, rawSha256 };
}

/** Offline self-test: no network calls. Returns { ok, checks }. */
export function runAdapterSelfTest() {
  const checks = [];
  const expect = (name, fn) => { try { fn(); checks.push({ name, ok: true }); } catch (e) { checks.push({ name, ok: false, error: e.message }); } };
  const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
  expect('periodToDate annual/monthly/quarterly/daily', () => {
    assert(periodToDate('2026', 'annual') === '2026', 'annual');
    assert(periodToDate('2026-11', 'monthly') === '2026-11', 'monthly');
    assert(periodToDate('2026-Q3', 'quarterly') === '2026-07-01', 'quarterly Q');
    assert(periodToDate('2026-11-30', 'daily') === '2026-11-30', 'daily');
  });
  expect('validateSeriesPoints accepts clean series', () => assert(validateSeriesPoints([['2024', 1], ['2025', 2]], 'annual').length === 0, 'clean series rejected'));
  expect('validateSeriesPoints rejects empty/duplicate/non-finite', () => {
    assert(validateSeriesPoints([], 'annual').length > 0, 'empty accepted');
    assert(validateSeriesPoints([['2025', 1], ['2024', 2]], 'annual').length > 0, 'unordered accepted');
    assert(validateSeriesPoints([['2024', null]], 'annual').length > 0, 'null accepted');
  });
  expect('validateSourceMeta requires licence + attribution', () => {
    assert(validateSourceMeta(SOURCE_META_TEMPLATE).length > 0, 'template placeholders accepted');
    const ok = { ...SOURCE_META_TEMPLATE, id: 'x', publisher: 'p', datasetName: 'd', sourceUrl: 'https://example.org', licenseName: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/', attribution: 'Source: example', termsCheckedAt: '2026-12-30', commercialUse: 'yes', redistribution: 'yes', modification: 'yes', licenseZh: '许可', licenseEn: 'licence', boundaryZh: '边界', boundaryEn: 'boundary' };
    assert(validateSourceMeta(ok).length === 0, 'valid meta rejected');
  });
  expect('FetchError keeps status + retryable flags', () => { const e = new FetchError('HTTP 403', { code: 'http-blocked', status: 403, retryable: false }); assert(e.status === 403 && e.retryable === false && e.code === 'http-blocked', 'fields'); });
  return { ok: checks.every((c) => c.ok), checks };
}
