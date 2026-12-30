// Refresh ILOSTAT unemployment & informal-employment indicators from the official ILOSTAT
// data API (https://rplumber.ilo.org/data/indicator/). Keeps existing AUS informal series
// from the 2023-12 DBnomics snapshot because the official API currently returns no AUS rows.
// Run with HTTPS_PROXY=http://127.0.0.1:7890: node scripts/refresh-ilostat-official.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2026-12-30';
const RAW = path.join(ROOT, 'data', 'raw', DATE);
const SNAP = path.join(ROOT, 'data', 'snapshots', DATE, 'indicators.json');
const PROXY = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '';
const UA = 'Mozilla/5.0 (51invest Data Observatory; research@51invest.com)';
const CURL = process.platform === 'win32' ? 'curl.exe' : 'curl';
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const writeRaw = (name, buf) => { fs.writeFileSync(path.join(RAW, name), buf); return { rawFile: `data/raw/${DATE}/${name}`, rawSha256: sha256(buf) }; };
const get = (url) => execFileSync(CURL, ['-L', '-s', '--fail', '--retry', '3', '--retry-all-errors', '--max-time', '60', '-A', UA, ...(PROXY ? ['-x', PROXY] : []), url], { maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
const parseCsv = (text) => {
  const lines = text.trim().split(/\r?\n/);
  const header = lines.shift().split(',');
  return lines.map((l) => { const c = l.split(','); const o = {}; header.forEach((h, i) => { o[h] = c[i] ?? ''; }); return o; });
};
const API = 'https://rplumber.ilo.org/data/indicator/';

const snap = JSON.parse(fs.readFileSync(SNAP, 'utf8'));
const byId = new Map(snap.indicators.map((x) => [x.id, x]));

// ---- 1) Unemployment rate: UNE_DEAP_SEX_AGE_RT_A, SEX_T, AGE_YTHADULT_YGE15 ----
{
  const une = byId.get('ilo-unemployment-rate');
  if (!une) throw new Error('ilo-unemployment-rate missing from snapshot');
  const countries = une.series.map((s) => s.key.toUpperCase());
  const payload = { source: 'ILOSTAT official data API — UNE_DEAP_SEX_AGE_RT_A (sex=SEX_T, classif1=AGE_YTHADULT_YGE15)', endpoint: API, retrievedAt: new Date().toISOString(), countries: [] };
  let latest = '';
  for (const c of countries) {
    const url = `${API}?id=UNE_DEAP_SEX_AGE_RT_A&ref_area=${c}&sex=SEX_T&classif1=AGE_YTHADULT_YGE15&format=.csv`;
    const txt = get(url).toString('utf8');
    const rows = parseCsv(txt).filter((r) => r.ref_area === c && r.indicator === 'UNE_DEAP_SEX_AGE_RT' && Number.isFinite(Number(r.obs_value)) && /^\d{4}$/.test(r.time));
    if (!rows.length) throw new Error(`ILO unemployment ${c}: empty response`);
    payload.countries.push({ country: c, url, rows });
    const s = une.series.find((x) => x.key === c.toLowerCase());
    s.points = rows.map((r) => [r.time, Number(r.obs_value)]).sort((a, b) => a[0].localeCompare(b[0]));
    const last = s.points.at(-1)[0]; if (last > latest) latest = last;
    console.log('ILO unemployment', c, s.points.length, s.points[0][0], '..', last, s.points.at(-1)[1]);
  }
  const raw = writeRaw('ilostat-official-unemployment.json', Buffer.from(JSON.stringify(payload)));
  une.sourceZh = 'International Labour Organization — ILOSTAT 官方数据 API（UNE_DEAP_SEX_AGE_RT_A；年度失业率，15 岁以上，全部性别）';
  une.sourceEn = 'International Labour Organization — ILOSTAT official data API (UNE_DEAP_SEX_AGE_RT_A; annual unemployment rate, 15+, total)';
  une.sourceUrl = API;
  une.code = 'ILO/ILOSTAT/UNE_DEAP_SEX_AGE_RT_A';
  une.methodZh = `ILOSTAT 官方 API rplumber.ilo.org/data/indicator：指标 UNE_DEAP_SEX_AGE_RT_A（年度失业率，15 岁以上，全部性别），ref_area 16 国；2026-12-30 抓取并整表替换原 DBnomics 2023-12 镜像序列（最新年份至 ${latest}；印度尼西亚为 2024）；原始值不插值。`;
  une.methodEn = `ILOSTAT official API rplumber.ilo.org/data/indicator: UNE_DEAP_SEX_AGE_RT_A (annual unemployment rate, 15+, total), 16 countries; fetched 2026-12-30 and replaced the 2023-12 DBnomics mirror series (latest year ${latest}; Indonesia 2024); raw values, no interpolation.`;
  une.rawFile = raw.rawFile; une.rawSha256 = raw.rawSha256;
}

// ---- 2) Informal employment rate: EMP_NIFL_SEX_RT_A (filter sex=SEX_T client-side; AUS kept from 2023-12 DBnomics) ----
{
  const inf = byId.get('ilo-informal-employment-rate');
  if (!inf) throw new Error('ilo-informal-employment-rate missing from snapshot');
  const countries = inf.series.map((s) => s.key.toUpperCase());
  const payload = { source: 'ILOSTAT official data API — EMP_NIFL_SEX_RT_A (total sex rows)', endpoint: API, retrievedAt: new Date().toISOString(), countries: [], retainedFromDbnomics: [] };
  let latest = '';
  for (const c of countries) {
    const url = `${API}?id=EMP_NIFL_SEX_RT_A&ref_area=${c}&format=.csv`;
    const rows = parseCsv(get(url).toString('utf8')).filter((r) => r.ref_area === c && r.indicator === 'EMP_NIFL_SEX_RT' && r.sex === 'SEX_T' && Number.isFinite(Number(r.obs_value)) && /^\d{4}$/.test(r.time));
    const s = inf.series.find((x) => x.key === c.toLowerCase());
    if (!rows.length) {
      payload.retainedFromDbnomics.push({ country: c, reason: 'official API returned no rows; retained 2023-12 DBnomics mirror series', last: s.points.at(-1)[0] });
      console.log('ILO informal', c, 'EMPTY -> kept', s.points.length, '..', s.points.at(-1)[0]);
      continue;
    }
    payload.countries.push({ country: c, url, rows });
    s.points = rows.map((r) => [r.time, Number(r.obs_value)]).sort((a, b) => a[0].localeCompare(b[0]));
    const last = s.points.at(-1)[0]; if (last > latest) latest = last;
    console.log('ILO informal', c, s.points.length, s.points[0][0], '..', last, s.points.at(-1)[1]);
  }
  const raw = writeRaw('ilostat-official-informal.json', Buffer.from(JSON.stringify(payload)));
  inf.sourceZh = 'International Labour Organization — ILOSTAT 官方数据 API（EMP_NIFL_SEX_RT_A；年度非正规就业率，全部性别）';
  inf.sourceEn = 'International Labour Organization — ILOSTAT official data API (EMP_NIFL_SEX_RT_A; annual informal employment rate, total)';
  inf.sourceUrl = API;
  inf.code = 'ILO/ILOSTAT/EMP_NIFL_SEX_RT_A';
  inf.methodZh = `优先使用 ILOSTAT 官方 API rplumber.ilo.org/data/indicator：指标 EMP_NIFL_SEX_RT_A（年度非正规就业占总就业比例，全部性别），2026-12-30 抓取，最新年份至 ${latest}；澳大利亚官方 API 当前无返回，保留 2023-12 DBnomics 镜像序列（至 2021）并在此注明；原始值不插值。`;
  inf.methodEn = `Uses the ILOSTAT official API rplumber.ilo.org/data/indicator where available: EMP_NIFL_SEX_RT_A (annual informal employment share, total sex), fetched 2026-12-30, latest year ${latest}; Australia returned no rows from the official API, so its 2023-12 DBnomics mirror series (through 2021) is retained and noted here; raw values, no interpolation.`;
  inf.rawFile = raw.rawFile; inf.rawSha256 = raw.rawSha256;
}

snap.retrievedAt = new Date().toISOString();
fs.writeFileSync(SNAP, JSON.stringify(snap, null, 2) + '\n', 'utf8');
console.log(`UPDATED ILO indicators in ${SNAP}`);