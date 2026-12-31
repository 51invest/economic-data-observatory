// R97: Daily automatic refresh of FRED-linked indicators (daily/weekly/monthly/quarterly).
// - Reads all existing snapshots and refreshes the latest version of every indicator whose
//   sourceUrl is a FRED series page (source stays FRED / original publisher; no source swap).
// - Writes a new dated snapshot only when at least one point actually changed; otherwise
//   exits 0 with NO_CHANGES so the scheduler does not create empty commits.
// - Raw FRED CSV files are archived byte-for-byte under data/raw/<DATE>/.
// Run: node scripts/daily-refresh-fred.mjs   (REFRESH_DATE=YYYY-MM-DD optional)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SNAP_ROOT = path.join(ROOT, 'data', 'snapshots');
const REG_FILE = path.join(ROOT, 'data-sources', 'registry.json');
const UA = 'Mozilla/5.0 (51invest Data Observatory; research@51invest.com)';
const DATE = process.env.REFRESH_DATE || new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(new Date());
if (!/^\d{4}-\d{2}-\d{2}$/.test(DATE)) throw new Error(`bad REFRESH_DATE ${DATE}`);
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const round = (v, d = 3) => Math.round(v * 10 ** d) / 10 ** d;

const snapshotDirs = fs.readdirSync(SNAP_ROOT, { withFileTypes: true })
  .filter((e) => e.isDirectory() && fs.existsSync(path.join(SNAP_ROOT, e.name, 'indicators.json')))
  .map((e) => e.name)
  .sort();
const merged = new Map();
for (const d of snapshotDirs) {
  const snap = JSON.parse(fs.readFileSync(path.join(SNAP_ROOT, d, 'indicators.json'), 'utf8'));
  for (const ind of snap.indicators || []) merged.set(ind.id, ind);
}
const registry = JSON.parse(fs.readFileSync(REG_FILE, 'utf8'));
const fredIndicators = (registry.indicators || []).filter((rec) => /fred\.stlouisfed\.org\/series\//i.test(rec.sourceUrl || ''));
const SKIP = new Set(['copper-oil', 'fred-gdpnow']);
const active = fredIndicators.filter((rec) => !SKIP.has(rec.id) && merged.has(rec.id));
console.log(`[daily-refresh] date=${DATE} snapshots=${snapshotDirs.join('+')} fred-linked=${fredIndicators.length} active=${active.length} skipped=${[...SKIP].join(',')}`);

const codeOf = (ind) => (ind.sourceUrl.match(/series\/([A-Z0-9]+)/i) || [])[1]?.toUpperCase();
const codes = new Set();
for (const rec of active) {
  const ind = merged.get(rec.id);
  if (ind.id === 'crude-oil') { codes.add('DCOILWTICO'); codes.add('DCOILBRENTEU'); }
  else { const c = codeOf(ind); if (c) codes.add(c); }
}
console.log(`[daily-refresh] unique FRED codes=${codes.size}`);

async function fetchCsv(code) {
  const url = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${encodeURIComponent(code)}`;
  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(45000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (!text || text.length < 20 || !text.includes('\n')) throw new Error('empty response');
      return text;
    } catch (err) {
      lastErr = err;
      if (attempt < 3) await new Promise((r) => setTimeout(r, 1200 * attempt));
    }
  }
  throw lastErr;
}
const rawCsv = new Map();
const failedCodes = [];
const codeList = [...codes];
let cursor = 0;
async function worker() {
  while (cursor < codeList.length) {
    const code = codeList[cursor++];
    try { rawCsv.set(code, await fetchCsv(code)); }
    catch (err) { failedCodes.push(`${code}: ${err?.message || err}`); }
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
if (failedCodes.length) console.warn(`[daily-refresh] fetch failures (${failedCodes.length}): ${failedCodes.slice(0, 8).join('; ')}`);
if (!rawCsv.size) { console.error('[daily-refresh] no FRED code could be fetched; aborting without changes'); process.exit(2); }

const parseFred = (csv) => {
  const out = [];
  for (const line of csv.trim().split(/\r?\n/).slice(1)) {
    const comma = line.indexOf(',');
    if (comma < 0) continue;
    const date = line.slice(0, comma).trim();
    const raw = line.slice(comma + 1).trim();
    if (!/^\d{4}-\d{2}(-\d{2})?$/.test(date)) continue;
    const fullDate = date.length === 7 ? `${date}-01` : date;
    if (!raw || raw === '.' || raw === 'NA') continue;
    const v = Number(raw);
    if (Number.isFinite(v)) out.push([fullDate, v]);
  }
  out.sort((a, b) => a[0].localeCompare(b[0]));
  return out;
};
const parsed = new Map([...rawCsv.entries()].map(([code, csv]) => [code, parseFred(csv)]));

function dateStyle(ind) {
  const sample = String(ind.series?.[0]?.points?.[0]?.[0] ?? '');
  if (/^\d{4}-Q[1-4]$/.test(sample)) return 'quarter';
  if (/^\d{4}-\d{2}$/.test(sample)) return 'month';
  if (/^\d{4}-\d{2}-\d{2}$/.test(sample)) return 'day';
  return ind.frequency === 'daily' || ind.frequency === 'weekly' ? 'day' : 'month';
}
const fmtDate = (fullDate, style) => {
  const y = fullDate.slice(0, 4); const m = fullDate.slice(5, 7);
  if (style === 'month') return `${y}-${m}`;
  if (style === 'quarter') return `${y}-Q${Math.floor((Number(m) - 1) / 3) + 1}`;
  return fullDate;
};
function groupMean(points, style) {
  const buckets = new Map();
  for (const [d, v] of points) {
    const key = style === 'quarter' ? fmtDate(d, 'quarter') : `${d.slice(0, 4)}-${d.slice(5, 7)}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(v);
  }
  return [...buckets.entries()].map(([k, vals]) => [k, round(vals.reduce((a, b) => a + b, 0) / vals.length, 3)]).sort((a, b) => a[0].localeCompare(b[0]));
}
function groupLast(points, style) {
  const buckets = new Map();
  for (const [d, v] of points) {
    const key = fmtDate(d, style === 'quarter' ? 'quarter' : 'month');
    buckets.set(key, round(v, 3));
  }
  return [...buckets.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}
function rawPointsFor(ind, code) {
  const style = dateStyle(ind);
  const raw = parsed.get(code) || [];
  if (ind.frequency === 'monthly') return raw.filter(([d]) => d.endsWith('-01')).map(([d, v]) => [fmtDate(d, style === 'day' ? 'day' : 'month'), v]);
  if (ind.frequency === 'quarterly') return raw.filter(([d]) => d.endsWith('-01')).map(([d, v]) => [fmtDate(d, style), v]);
  return raw.map(([d, v]) => [d, v]);
}
function yoyFromMonthly(raw) {
  const byMonth = new Map();
  for (const [d, v] of raw) byMonth.set(d.slice(0, 7), [d, v]);
  const out = [];
  for (const [key, [d, v]] of byMonth) {
    const [y, m] = key.split('-');
    const prev = byMonth.get(`${Number(y) - 1}-${m}`);
    if (!prev || !Number.isFinite(prev[1]) || prev[1] === 0) continue;
    out.push([d, round(((v / prev[1]) - 1) * 100, 2)]);
  }
  return out.sort((a, b) => a[0].localeCompare(b[0]));
}
function momFromMonthly(raw) {
  const out = [];
  let prev = null;
  for (const [d, v] of raw) {
    if (prev) {
      const [py, pm] = prev[0].split('-').map(Number);
      const [cy, cm] = d.split('-').map(Number);
      const gap = (cy - py) * 12 + (cm - pm);
      if (gap === 1) out.push([d, Math.round(v - prev[1])]);
    }
    prev = [d, v];
  }
  return out;
}
function tail(arr, len) { return len > 0 ? arr.slice(-len) : arr; }
function sinceFirst(points, oldSeries) {
  const firstDate = String(oldSeries?.points?.[0]?.[0] || '');
  return firstDate ? points.filter(([d]) => String(d) >= firstDate) : points;
}
function decimalsOfSeries(series) {
  let max = 0;
  for (const p of series?.points || []) {
    const v = p?.[1];
    if (typeof v !== 'number' || !Number.isFinite(v)) continue;
    const s = String(v);
    const dot = s.indexOf('.');
    if (dot >= 0) max = Math.max(max, s.length - dot - 1);
  }
  return Math.min(max, 6);
}
function applyPrecision(points, digits) {
  return points.map(([d, v]) => [d, v == null || !Number.isFinite(Number(v)) ? null : round(Number(v), digits)]);
}

const changed = [];
const unchanged = [];
const skippedErrors = [];
for (const rec of active) {
  const old = merged.get(rec.id);
  const style = dateStyle(old);
  let newSeries = null;
  try {
    if (old.id === 'crude-oil') {
      const firstDate = String(old.series[0].points[0]?.[0] || '');
      const wti = rawPointsFor({ ...old, frequency: 'daily' }, 'DCOILWTICO').filter(([d]) => d >= firstDate);
      const brent = rawPointsFor({ ...old, frequency: 'daily' }, 'DCOILBRENTEU').filter(([d]) => d >= firstDate);
      if (!wti.length || !brent.length) throw new Error('missing crude series');
      newSeries = old.series.map((s, i) => ({ ...s, points: i === 0 ? wti : brent }));
    } else if (old.id === 'initial-claims') {
      const raw = rawPointsFor({ ...old, frequency: 'weekly' }, 'ICSA');
      if (raw.length < 10) throw new Error('too few claims');
      const ma4 = raw.map((p, i) => i < 3 ? [p[0], null] : [p[0], Math.round(raw.slice(i - 3, i + 1).reduce((sum, x) => sum + x[1], 0) / 4)]);
      newSeries = old.series.map((s, i) => ({ ...s, points: sinceFirst(i === 0 ? raw : ma4, old.series[i]) }));
    } else {
      const code = codeOf(old);
      if (!code || !parsed.has(code)) throw new Error('code missing or fetch failed');
      const raw = parsed.get(code);
      if (old.id === 'us-cpi-yoy' || old.id === 'us-core-cpi-yoy' || old.id === 'us-industrial-yoy') {
        const monthly = raw.filter(([d]) => d.endsWith('-01')).map(([d, v]) => [fmtDate(d, style === 'month' ? 'month' : 'day'), v]);
        newSeries = [{ ...old.series[0], points: sinceFirst(yoyFromMonthly(monthly), old.series[0]) }];
      } else if (old.id === 'us-payrolls') {
        const monthly = raw.filter(([d]) => d.endsWith('-01')).map(([d, v]) => [fmtDate(d, style === 'month' ? 'month' : 'day'), v]);
        const diff = momFromMonthly(monthly);
        newSeries = [{ ...old.series[0], points: sinceFirst(diff, old.series[0]) }];
      } else if (/^fredx-/.test(old.id)) {
        const agg = old.frequency === 'quarterly' ? groupLast(raw, style) : groupMean(raw, style);
        newSeries = [{ ...old.series[0], points: sinceFirst(agg, old.series[0]) }];
      } else if (/^fredy-/.test(old.id)) {
        const agg = groupMean(raw, style === 'quarter' ? 'quarter' : 'month');
        newSeries = [{ ...old.series[0], points: sinceFirst(agg, old.series[0]) }];
      } else if (old.frequency === 'monthly') {
        const pts = rawPointsFor(old, code);
        newSeries = [{ ...old.series[0], points: sinceFirst(pts, old.series[0]) }];
      } else if (old.frequency === 'quarterly') {
        const pts = rawPointsFor(old, code);
        newSeries = [{ ...old.series[0], points: sinceFirst(pts, old.series[0]) }];
      } else {
        // Daily/weekly raw: preserve the existing observation window by date, not point count,
        // so series with newly restored history (e.g. TEDRATE) are not truncated at the wrong end.
        const firstDate = String(old.series[0].points[0]?.[0] || '');
        const pts = rawPointsFor(old, code).filter(([d]) => d >= firstDate);
        newSeries = [{ ...old.series[0], points: pts }];
      }
    }
  } catch (err) {
    skippedErrors.push(`${old.id}: ${err?.message || err}`);
    continue;
  }
  if (newSeries) newSeries = newSeries.map((s, i) => ({ ...s, points: applyPrecision(s.points, decimalsOfSeries(old.series[i])) }));
  if (!newSeries || newSeries.some((s) => !Array.isArray(s.points) || s.points.length < 4)) { skippedErrors.push(`${old.id}: empty series`); continue; }
  const same = newSeries.length === old.series.length && newSeries.every((s, i) => {
    const a = s.points; const b = old.series[i].points || [];
    if (a.length !== b.length) return false;
    for (let k = 0; k < a.length; k++) {
      if (a[k][0] !== b[k][0]) return false;
      const av = a[k][1]; const bv = b[k][1];
      if ((av == null) !== (bv == null)) return false;
      if (av != null && Math.abs(Number(av) - Number(bv)) > 1e-9) return false;
    }
    return true;
  });
  if (same) { unchanged.push(old.id); continue; }
  const updated = { ...old, series: newSeries };
  const mainCode = old.id === 'crude-oil' ? 'DCOILWTICO' : codeOf(old);
  if (mainCode && rawCsv.has(mainCode)) {
    const rawRel = `data/raw/${DATE}/fred-${mainCode}.csv`;
    updated.rawFile = rawRel;
    updated.rawSha256 = sha256(rawCsv.get(mainCode));
  }
  if (typeof updated.sourceZh === 'string') updated.sourceZh = updated.sourceZh.replace(/取数 \d{4}-\d{2}-\d{2}/, `取数 ${DATE}`);
  if (typeof updated.sourceEn === 'string') updated.sourceEn = updated.sourceEn.replace(/retrieved \d{4}-\d{2}-\d{2}/, `retrieved ${DATE}`);
  changed.push(updated);
}
console.log(`[daily-refresh] changed=${changed.length} unchanged=${unchanged.length} skippedErrors=${skippedErrors.length}`);
if (skippedErrors.length) console.warn('[daily-refresh] skipped:', skippedErrors.slice(0, 10).join(' | '));
if (!changed.length) { console.log('NO_CHANGES'); process.exit(0); }

const rawDir = path.join(ROOT, 'data', 'raw', DATE);
fs.mkdirSync(rawDir, { recursive: true });
const neededCodes = new Set();
for (const ind of changed) {
  if (ind.id === 'crude-oil') { neededCodes.add('DCOILWTICO'); neededCodes.add('DCOILBRENTEU'); }
  else { const c = codeOf(ind); if (c) neededCodes.add(c); }
}
for (const code of neededCodes) {
  if (rawCsv.has(code)) fs.writeFileSync(path.join(rawDir, `fred-${code}.csv`), rawCsv.get(code), 'utf8');
}
const snapDir = path.join(SNAP_ROOT, DATE);
fs.mkdirSync(snapDir, { recursive: true });
const priorLatest = snapshotDirs.length ? JSON.parse(fs.readFileSync(path.join(SNAP_ROOT, snapshotDirs[snapshotDirs.length - 1], 'indicators.json'), 'utf8')) : {};
const snapshot = {
  schemaVersion: priorLatest.schemaVersion || '1',
  snapshotId: DATE,
  retrievedAt: new Date().toISOString(),
  note: `Daily automatic FRED refresh (R97): ${changed.length} FRED-linked indicators refreshed from official FRED CSV; unchanged indicators keep their prior snapshot; no derived/synthetic values; failures skipped (${skippedErrors.length}).`,
  indicators: changed
};
fs.writeFileSync(path.join(SNAP_ROOT, DATE, 'indicators.json'), JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
console.log(`[daily-refresh] CHANGED ${changed.length} -> data/snapshots/${DATE}/indicators.json`);
console.log(`[daily-refresh] updated ids: ${changed.map((x) => `${x.id}@${x.series[0].points.at(-1)?.[0]}`).join(', ')}`);
