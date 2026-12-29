// Fetch a bulk wave of World Bank WDI indicators (metadata in zh/en + data for 5 economies).
// Usage: node scripts/fetch-wave-wdi-bulk.mjs [targetNewCount]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SNAPSHOT_DATE = '2026-12-29';
const RAW_DIR = path.join(ROOT, 'data', 'raw', SNAPSHOT_DATE);
const SNAP_FILE = path.join(ROOT, 'data', 'snapshots', SNAPSHOT_DATE, 'indicators.json');
fs.mkdirSync(RAW_DIR, { recursive: true });
const targetNew = Number(process.argv[2] || 159);
const UA = '51invest Data Observatory research@51invest.com';
const COUNTRIES = ['WLD', 'CHN', 'IND', 'USA', 'EUU'];
const META = { WLD: ['world', '世界', 'World'], CHN: ['china', '中国', 'China'], IND: ['india', '印度', 'India'], USA: ['usa', '美国', 'United States'], EUU: ['eu', '欧盟', 'European Union'] };
const base = JSON.parse(fs.readFileSync(SNAP_FILE, 'utf8'));
const existingIds = new Set((base.indicators || []).map((x) => x.id));
const existingCodes = new Set([
  ...(base.indicators || []).map((x) => x.code).filter(Boolean),
  ...(base.indicators || []).map((x) => (String(x.sourceZh || '').match(/指标 ([A-Z0-9.]+)/) || [])[1]).filter(Boolean),
  'NY.GDP.PCAP.PP.CD','NY.GDP.MKTP.CD','NE.EXP.GNFS.ZS','NE.IMP.GNFS.ZS','BX.KLT.DINV.WD.GD.ZS','BX.TRF.PWKR.DT.GD.ZS','SI.POV.DDAY','SE.SEC.ENRR','SE.XPD.TOTL.GD.ZS','SH.MED.BEDS.ZS','SH.IMM.MEAS','SH.STA.STNT.ZS','SH.XPD.OOPC.CH.ZS','EG.ELC.RNEW.ZS','ER.H2O.FWTL.ZS','ER.PTD.TOTL.ZS','AG.LND.ARBL.ZS','AG.CON.FERT.ZS','IS.AIR.PSGR','ST.INT.ARVL']);

async function getJson(url, timeout = 25000) {
  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(timeout) });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}
function groupFor(code) {
  if (/^(SP|SH|SE|SL|SI|SN)/.test(code)) return 'society';
  if (/^(EN|EG|ER|AG)/.test(code)) return 'environment';
  if (/^(IT|FB|ST|IS)/.test(code)) return 'daily';
  return 'economy';
}
function idFor(code) { return 'wdi-' + code.toLowerCase().replace(/[^a-z0-9]+/g, '-'); }
function parseUnit(zh, en) {
  const zhM = zh.match(/（([^（）]{1,24})）/g);
  const zhU = zhM ? zhM[zhM.length - 1].replace(/^（|）$/g, '') : '原始单位';
  const enM = en.match(/\(([^()]{1,40})\)/g);
  const enU = enM ? enM[enM.length - 1].replace(/^\(|\)$/g, '') : 'original unit';
  return { zhU, enU };
}

// 1) WDI indicator catalog (source=2), filtered to real WDI series and not already present.
let all = [];
for (let page = 1; page <= 4; page++) {
  const j = await getJson(`https://api.worldbank.org/v2/indicator?format=json&source=2&per_page=1000&page=${page}`);
  if (!Array.isArray(j) || !Array.isArray(j[1]) || !j[1].length) break;
  all = all.concat(j[1]);
  if (page >= Number(j[0].pages || 1)) break;
}
console.log('WDI catalog fetched', all.length);
const candidates = all
  .filter((x) => x.id && !existingCodes.has(x.id) && x.name && !/^[A-Z0-9.]+\|/.test(x.name) && x.source?.id === '2')
  .map((x) => x.id);
console.log('candidate codes', candidates.length);

// 2) Fetch in batches with concurrency, stop at targetNew valid indicators.
const added = [];
async function fetchCode(code) {
  try {
    const [metaZh, metaEn, data] = await Promise.all([
      getJson(`https://api.worldbank.org/v2/zh/indicator/${code}?format=json`),
      getJson(`https://api.worldbank.org/v2/en/indicator/${code}?format=json`),
      getJson(`https://api.worldbank.org/v2/country/${COUNTRIES.join(';')}/indicator/${code}?format=json&per_page=1000&date=1960:2025`)
    ]);
    const zh = metaZh?.[1]?.[0]?.name, en = metaEn?.[1]?.[0]?.name;
    if (!zh || !en || !Array.isArray(data) || !Array.isArray(data[1]) || !data[1].length) return null;
    const byIso = new Map();
    for (const row of data[1]) {
      if (row.value === null || row.value === undefined) continue;
      if (!byIso.has(row.countryiso3code)) byIso.set(row.countryiso3code, []);
      byIso.get(row.countryiso3code).push([String(row.date), Number(row.value)]);
    }
    const series = [];
    for (const iso of COUNTRIES) {
      const pts = (byIso.get(iso) || []).sort((a, b) => a[0].localeCompare(b[0]));
      if (!pts.length) continue;
      const [key, nameZh, nameEn] = META[iso];
      const vals = pts.map((p) => p[1]).filter((v) => Number.isFinite(v));
      const range = Math.max(...vals) - Math.min(...vals);
      const decimals = range > 500 || Math.max(...vals) > 5000 ? 0 : range < 1 ? 2 : 1;
      const rounded = pts.map(([d, v]) => [d, decimals === 0 ? Math.round(v) : Math.round(v * 10 ** decimals) / 10 ** decimals]);
      series.push({ key, nameZh, nameEn, unitZh: parseUnit(zh, en).zhU, unitEn: parseUnit(zh, en).enU, points: rounded });
    }
    if (series.length < 2) return null;
    const id = idFor(code);
    if (existingIds.has(id)) return null;
    existingIds.add(id); existingCodes.add(code);
    const { zhU, enU } = parseUnit(zh, en);
    const rawFile = `data/raw/${SNAPSHOT_DATE}/worldbank-${id}.json`;
    fs.writeFileSync(path.join(ROOT, 'data', 'raw', SNAPSHOT_DATE, `worldbank-${id}.json`), JSON.stringify(data, null, 2) + '\n', 'utf8');
    return {
      id, code, group: groupFor(code), titleZh: zh, titleEn: en,
      shortZh: zh, shortEn: en, unitZh: zhU, unitEn: enU, frequency: 'annual',
      sourceZh: `World Bank World Development Indicators（WDI，指标 ${code}，API 取数 ${SNAPSHOT_DATE}）`,
      sourceEn: `World Bank World Development Indicators (WDI, series ${code}, API retrieved ${SNAPSHOT_DATE})`,
      sourceUrl: `https://data.worldbank.org/indicator/${code}`,
      licenseZh: 'World Bank Open Data，CC BY 4.0（署名 World Bank；可展示与再分发，须注明是否修改）。',
      licenseEn: 'World Bank Open Data, CC BY 4.0 (attribution to World Bank; display and redistribution permitted with modification notice).',
      methodZh: `World Bank WDI 指标 ${code}；按指标元数据口径整理，含世界、中国、印度、美国、欧盟多序列；空值不插值。`,
      methodEn: `World Bank WDI series ${code}; compiled per indicator metadata for World, China, India, US and EU; nulls dropped.`,
      readZh: [`${zh}（World Bank WDI）`], readEn: [`${en} (World Bank WDI)`],
      limitsZh: ['不同国家统计口径、覆盖年份与修订可能不同；跨年与跨国比较前请核对原始元数据。', '空值不插值；最新年份可能因各国报送滞后而不同。'],
      limitsEn: ['Country definitions, coverage and revisions may differ; check original metadata before cross-country comparison.', 'Nulls are dropped; latest available years vary by country reporting lag.'],
      chartType: 'line-area', series
    };
  } catch (e) { return null; }
}
const concurrency = 6;
let idx = 0;
while (idx < candidates.length && added.length < targetNew) {
  const batch = candidates.slice(idx, idx + concurrency); idx += concurrency;
  const results = await Promise.all(batch.map(fetchCode));
  for (const r of results) if (r && added.length < targetNew) added.push(r);
  if (added.length % 20 < concurrency) console.log('added', added.length, 'tried', idx);
}
if (added.length < targetNew) console.warn('WARN: only added', added.length, 'of', targetNew);
const snapshot = {
  ...base,
  snapshotId: SNAPSHOT_DATE,
  retrievedAt: new Date().toISOString(),
  note: `2026-12-29 专题快照：世界银行 WDI 专题指标（91 项 + 批量补充 ${added.length} 项）+ BLS/FRED 生活价格、OWID 长历史、NOAA/NASA 气候等，按 id 合并读取，共 ${29 + base.indicators.length + added.length} 项（含 2026-12-22 旧 29 项）。`,
  indicators: [...base.indicators, ...added]
};
fs.writeFileSync(SNAP_FILE, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
console.log(`wrote ${SNAP_FILE} total ${snapshot.indicators.length} indicators in 2026-12-29 snapshot; new WDI ${added.length}`);