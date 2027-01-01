// Wave R110 (2027-01-01): finish the accessible-source sweep + derived-chart inputs.
// New sources (6):
//   - World Bank quarterly public debt (QPSD, API source 20): 3 indicators
//   - World Bank Quarterly External Debt Statistics SDDS (QEDS, source 22): 2 indicators
//   - World Bank Joint External Debt Hub (JEDH, source 54): 4 indicators
//   - World Bank Exporter Dynamics Database (EDB, source 30): 3 indicators
//   - World Bank Remittance Prices Worldwide — Receiving Countries (source 77): 1 indicator
//   - NOAA NCEI Climate at a Glance — global land/ocean annual temperature anomalies: 1 indicator (3 series)
// Existing source expanded:
//   - Our World in Data: consumption-based CO₂ emissions per capita and total (2 indicators, 17 series each)
// Public APIs / public CSV only; no scraping or access-control bypass; raw responses archived with sha256.
// Run: $env:HTTPS_PROXY='http://127.0.0.1:7890'; node scripts/fetch-wave-r110.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2027-01-01';
const RAW = path.join(ROOT, 'data', 'raw', DATE);
fs.mkdirSync(RAW, { recursive: true });
const UA = '51invest Data Observatory (research@51invest.com)';
const PROXY = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '';
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchText(url, { timeout = 45, headers = {} } = {}) {
  let last;
  for (let i = 1; i <= 3; i++) {
    try {
      const args = ['-sS', '-L', '--fail', '--compressed', '--max-time', String(timeout), '-A', UA];
      if (PROXY) args.push('-x', PROXY);
      for (const [k, v] of Object.entries(headers)) args.push('-H', `${k}: ${v}`);
      args.push(url);
      return execFileSync('curl.exe', args, { maxBuffer: 64 * 1024 * 1024, encoding: 'utf8' });
    } catch (e) { last = e; if (i < 3) await sleep(800 * i); }
  }
  throw new Error(`${url}: ${String(last?.stderr || last?.message || last).slice(0, 240)}`);
}
async function fetchJson(url, opts) { return JSON.parse(await fetchText(url, opts)); }

const C16 = [
  ['CHN', 'chn', 156, '中国', 'China'], ['USA', 'usa', 840, '美国', 'United States'], ['IND', 'ind', 356, '印度', 'India'],
  ['JPN', 'jpn', 392, '日本', 'Japan'], ['DEU', 'deu', 276, '德国', 'Germany'], ['GBR', 'gbr', 826, '英国', 'United Kingdom'],
  ['FRA', 'fra', 250, '法国', 'France'], ['ITA', 'ita', 380, '意大利', 'Italy'], ['BRA', 'bra', 76, '巴西', 'Brazil'],
  ['CAN', 'can', 124, '加拿大', 'Canada'], ['KOR', 'kor', 410, '韩国', 'Korea'], ['AUS', 'aus', 36, '澳大利亚', 'Australia'],
  ['ESP', 'esp', 724, '西班牙', 'Spain'], ['MEX', 'mex', 484, '墨西哥', 'Mexico'], ['IDN', 'idn', 360, '印度尼西亚', 'Indonesia'],
  ['NLD', 'nld', 528, '荷兰', 'Netherlands']
];
const C = Object.fromEntries(C16.map(([a, b, c, d, e]) => [a, { iso3: a, key: b, m49: c, zh: d, en: e }]));
const WB_COUNTRY = C16.map((x) => x[0]).join(';');
const WB_ALIAS = { CN: 'CHN', US: 'USA', IN: 'IND', JP: 'JPN', DE: 'DEU', GB: 'GBR', FR: 'FRA', IT: 'ITA', BR: 'BRA', CA: 'CAN', KR: 'KOR', AU: 'AUS', ES: 'ESP', MX: 'MEX', ID: 'IDN', NL: 'NLD' };

function sortPoints(points) {
  const m = new Map();
  for (const [d, v] of points) { const n = Number(v); if (d != null && Number.isFinite(n)) m.set(String(d), n); }
  return [...m.entries()].sort((a, b) => String(a[0]).localeCompare(String(b[0])));
}
function writeRaw(name, content) {
  const buf = Buffer.isBuffer(content) ? content : Buffer.from(content);
  fs.writeFileSync(path.join(RAW, name), buf);
  return { rawFile: `data/raw/${DATE}/${name}`, rawSha256: sha256(buf) };
}
function toIsoDate(raw) {
  const s = String(raw).trim();
  let m = s.match(/^(\d{4})Q([1-4])$/);
  if (m) return `${m[1]}-${String((Number(m[2]) - 1) * 3 + 1).padStart(2, '0')}-01`;
  m = s.match(/^(\d{4})M(\d{2})$/);
  if (m) return `${m[1]}-${m[2]}-01`;
  if (/^\d{4}$/.test(s)) return s;
  m = s.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/);
  if (m) return m[3] ? `${m[1]}-${m[2]}-${m[3]}` : `${m[1]}-${m[2]}-01`;
  return s;
}

const indicators = [];

// ---------- 1. World Bank remaining time-series sub-libraries ----------
async function fetchWbIndicator(id, sourceId, dateRange = '1960:2027') {
  let page = 1, totalPages = 1, rows = [], meta = null;
  while (page <= totalPages && page <= 12) {
    const src = sourceId ? `&source=${sourceId}` : '';
    const url = `https://api.worldbank.org/v2/country/${WB_COUNTRY}/indicator/${encodeURIComponent(id)}?format=json&per_page=1000&page=${page}${src}&date=${dateRange}`;
    const j = await fetchJson(url);
    if (!Array.isArray(j) || !Array.isArray(j[1])) throw new Error(`WB ${id}: unexpected response ${JSON.stringify(j).slice(0, 120)}`);
    meta = j[0]; rows.push(...j[1]); totalPages = Number(meta?.pages || 1); page++;
  }
  const byKey = new Map();
  for (const r of rows) {
    const iso = WB_ALIAS[r.country?.id] || r.country?.id; if (!C[iso] || r.value == null) continue;
    const v = Number(r.value); if (!Number.isFinite(v)) continue;
    const d = toIsoDate(r.date);
    if (!byKey.has(C[iso].key)) byKey.set(C[iso].key, { key: C[iso].key, nameZh: C[iso].zh, nameEn: C[iso].en, points: [] });
    byKey.get(C[iso].key).points.push([d, v]);
  }
  const series = [...byKey.values()].map((s) => ({ ...s, points: sortPoints(s.points) })).filter((s) => s.points.length >= 2)
    .sort((a, b) => C16.findIndex((x) => x[1] === a.key) - C16.findIndex((x) => x[1] === b.key));
  const kept = rows.filter((r) => C[WB_ALIAS[r.country?.id] || r.country?.id] && r.value != null).map((r) => ({ iso: WB_ALIAS[r.country?.id] || r.country?.id, date: r.date, value: Number(r.value) }));
  return { series, meta, rows: kept };
}

async function wbGroup(rawName, sourceId, datasetZh, datasetEn, datasetShortEn, sourceUrl, specs, { source } = {}) {
  const archive = { sourceId, source, sourceUrl, fetchedAt: new Date().toISOString(), indicators: {} };
  const temp = [];
  for (const spec of specs) {
    await sleep(160);
    const res = await fetchWbIndicator(spec.code, source, spec.dateRange);
    if (!res.series.length) { console.log('WB SKIP no data', spec.id); continue; }
    const dates = res.series.flatMap((s) => s.points.map((p) => p[0])).sort();
    archive.indicators[spec.code] = { totalPagesMeta: res.meta, rows: res.rows };
    temp.push({ spec, res, dmin: dates[0], dmax: dates.at(-1) });
  }
  if (!temp.length) return;
  const info = writeRaw(rawName, JSON.stringify(archive, null, 2) + '\n');
  for (const { spec, res, dmin, dmax } of temp) {
    const pts = res.series.reduce((n, s) => n + s.points.length, 0);
    indicators.push({
      id: spec.id, sourceId, group: spec.group, frequency: spec.frequency, chartType: spec.chartType || 'line',
      titleZh: spec.titleZh, titleEn: spec.titleEn, shortZh: spec.shortZh, shortEn: spec.shortEn, unitZh: spec.unitZh, unitEn: spec.unitEn,
      sourceZh: `World Bank ${datasetZh}（指标 ${spec.code}，经 World Bank API source=${source} 取数 2027-01-01）`,
      sourceEn: `World Bank ${datasetEn} (indicator ${spec.code}, retrieved via World Bank API source=${source} 2027-01-01)`,
      sourceUrl,
      licenseZh: `World Bank Open Data，${datasetZh}，CC BY 4.0（署名 World Bank 及其数据提供方；注明是否修改）。`,
      licenseEn: `World Bank Open Data, ${datasetEn}, CC BY 4.0 (attribute World Bank and its data providers; indicate changes).`,
      methodZh: `World Bank ${datasetZh} 指标 ${spec.code} 原始观察值；16 个经济体中有数据的 ${res.series.length} 国（空值剔除、不插值）；数据范围 ${dmin}–${dmax}（${res.series.length} 系列 / ${pts} 点）；原始 API 响应归档并记 sha256。${spec.extraMethodZh || ''}`,
      methodEn: `Raw observations for World Bank ${datasetZh} indicator ${spec.code}; ${res.series.length} of 16 economies with data (nulls dropped, no interpolation); coverage ${dmin}–${dmax} (${res.series.length} series / ${pts} points); raw API response archived with sha256. ${spec.extraMethodEn || ''}`,
      readZh: spec.readZh, readEn: spec.readEn,
      limitsZh: [...spec.limitsZh, 'World Bank 数据集口径、覆盖年份与修订以数据集页面与指标元数据为准；跨国可比性有限。'],
      limitsEn: [...spec.limitsEn, 'Definitions, coverage years and revisions per the World Bank dataset page and indicator metadata; cross-country comparability is limited.'],
      series: res.series, code: spec.code, rawFile: info.rawFile, rawSha256: info.rawSha256
    });
    console.log('WB ok', spec.id, res.series.length, 'series', pts, 'points', dmin, '..', dmax);
  }
}

await wbGroup('wb-qpsd-2027-01-01.json', 'worldbank-qpsd', 'Quarterly Public Sector Debt (QPSD)', 'Quarterly Public Sector Debt (QPSD)', 'QPSD', 'https://databank.worldbank.org/source/quarterly-public-sector-debt', [
  {
    id: 'wb-qpsd-gg-debt-gdp', code: 'DP.DOD.DECT.CR.GG.Z1', group: 'economy', frequency: 'quarterly',
    titleZh: '一般政府 gross debt：全部期限与工具（% of GDP，季度，14 国）', titleEn: 'General government gross debt, all maturities and instruments (% of GDP, quarterly, 14 economies)',
    shortZh: '一般政府总债务（QPSD）', shortEn: 'General gov gross debt (QPSD)', unitZh: '% of GDP', unitEn: '% of GDP',
    readZh: ['一般政府（中央+地方+社保基金）按名义价值计算的未偿还债务存量占 GDP 比例；季度频率可观察债务率的年内波动与季节性。', '可与 IMF WEO 年度一般政府总债务互相校验，但合并范围与年度口径可能不同。'],
    readEn: ['General government (central + local + social security) gross debt stock at nominal value as % of GDP; quarterly frequency reveals intra-year swings.', 'Cross-check with annual IMF WEO general government debt, though consolidation and definitions may differ.'],
    limitsZh: ['QPSD 由各国财政部/央行/统计机构报送，覆盖国家与季报及时性差异大；本快照 16 国中 14 国有数据（澳大利亚自 1995Q1，部分国家较晚）；分母为世行整理的名义 GDP，季度值可能为滚动四季或当季折年，不能替代官方债务可持续性评估。', '韩国 2024Q4 一般政府总债务原始值 0.0496% GDP 明显低于 2023Q4 的 50.56（约千分之一），疑似源数据单位/录入异常；本快照保留原始值，图室排行剔除韩国该季度，使用前需向来源核实。'],
    limitsEn: ['QPSD is reported by national treasuries/central banks/statistical offices with uneven coverage and timeliness; 14 of 16 economies have data (Australia from 1995Q1, some much later); the GDP denominator is compiled by the World Bank and quarterly values may be rolling or annualised; not a substitute for official debt-sustainability analysis.', 'Korea 2024Q4 general government gross debt is reported as 0.0496% of GDP versus 50.56 in 2023Q4 (about 1/1000), an apparent source unit/entry anomaly; raw value retained, excluded from the room ranking, and flagged for verification.']
  },
  {
    id: 'wb-qpsd-gg-external-creditors-gdp', code: 'DP.DOD.DECX.CR.GG.Z1', group: 'economy', frequency: 'quarterly',
    titleZh: '一般政府债务：外部债权人持有（% of GDP，季度，12 国）', titleEn: 'General government debt held by external creditors (% of GDP, quarterly, 12 economies)',
    shortZh: '一般政府外债（外部债权人）', shortEn: 'General gov debt, external creditors', unitZh: '% of GDP', unitEn: '% of GDP',
    readZh: ['按债权人居住地划分，一般政府 gross debt 中由外部债权人持有的部分占 GDP 比例；与“外债余额（QEDS）”和“外币计价债务”是不同概念。'],
    readEn: ['General government gross debt held by non-resident creditors as % of GDP; distinct from gross external debt (QEDS) and from foreign-currency-denominated debt.'],
    limitsZh: ['“外部债权人”按债权人居住地划分，不等于外币计价债务；跨国定义与再融资结构差异大；16 国中 12 国有数据（1995Q1–2026Q2）；未反映期限结构与利率成本。', '韩国 2024Q4 外部债权人债务原始值 0.0099% GDP 明显低于 2023Q4 的 9.656（约千分之一），疑似源数据单位/录入异常；本快照保留原始值并提示需向来源核实，图室未使用韩国该指标。'],
    limitsEn: ['“External creditors” is by creditor residence and is not the same as foreign-currency debt; definitions and refinancing structures differ; 12 of 16 economies have data (1995Q1–2026Q2); maturity structure and interest costs are not shown.', 'Korea 2024Q4 external-creditor debt is reported as 0.0099% of GDP versus 9.656 in 2023Q4 (about 1/1000), an apparent source unit/entry anomaly; raw value retained and flagged for verification; charts do not use this Korean series.']
  },
  {
    id: 'wb-qpsd-gg-domestic-currency-gdp', code: 'DP.DOD.DECN.CR.GG.Z1', group: 'economy', frequency: 'quarterly',
    titleZh: '一般政府债务：本币计价（% of GDP，季度，10 国）', titleEn: 'General government debt denominated in domestic currency (% of GDP, quarterly, 10 economies)',
    shortZh: '一般政府本币债务', shortEn: 'General gov debt, domestic currency', unitZh: '% of GDP', unitEn: '% of GDP',
    readZh: ['按计价货币划分，一般政府 gross debt 中以本国货币计价的债务占 GDP 比例；本币占比高通常意味着汇率错配风险较低，但并不消除利率与展期风险。'],
    readEn: ['General government gross debt denominated in domestic currency as % of GDP; a high domestic-currency share generally lowers FX mismatch risk but does not remove interest-rate or rollover risk.'],
    limitsZh: ['本币计价与外部债权人/外币计价并非同一维度；16 国中 10 国有数据（1995Q1–2026Q2）；部分国家仅覆盖近年，不能与全部债务直接相加得出外币债务。', '韩国 2024Q4 本币债务原始值 0.0490% GDP 明显低于 2023Q4 的 50.03（约千分之一），疑似源数据单位/录入异常；本快照保留原始值并提示需向来源核实，图室未使用韩国该指标。'],
    limitsEn: ['Domestic-currency denomination is not the same dimension as external creditors or foreign currency; 10 of 16 economies have data (1995Q1–2026Q2); some countries only recent years; do not mechanically subtract from total to infer FX debt.', 'Korea 2024Q4 domestic-currency debt is reported as 0.0490% of GDP versus 50.03 in 2023Q4 (about 1/1000), an apparent source unit/entry anomaly; raw value retained and flagged for verification; charts do not use this Korean series.']
  }
], { source: 20 });

await wbGroup('wb-qeds-2027-01-01.json', 'worldbank-qeds', 'Quarterly External Debt Statistics — SDDS', 'Quarterly External Debt Statistics — SDDS', 'QEDS (SDDS)', 'https://databank.worldbank.org/source/quarterly-external-debt-statistics-(sdds)', [
  {
    id: 'wb-qeds-external-debt-usd', code: 'DT.DOD.DECT.CD.AR.US', group: 'economy', frequency: 'quarterly',
    titleZh: '对外总债务余额：所有部门、所有期限（季度，当期美元，16 国）', titleEn: 'Gross external debt position, all sectors, all maturities (quarterly, current USD, 16 economies)',
    shortZh: '对外总债务余额（QEDS）', shortEn: 'Gross external debt (QEDS)', unitZh: '美元（当期）', unitEn: 'current USD',
    readZh: ['一国居民对非居民的全部对外债务负债存量（所有部门、所有期限、所有工具，按当期美元计）；常与 GDP、外汇储备比较观察外部脆弱性。'],
    readEn: ['Stock of all external debt liabilities of residents to non-residents (all sectors, maturities, instruments, in current USD); compare with GDP and reserves to gauge external vulnerability.'],
    limitsZh: ['QEDS SDDS 由参与国按季度报送，覆盖 16 国（1998Q1–2026Q2，1,500 点）；是债务总额而非净额（未扣对外资产）；按当期美元计价，汇率与估值变动会影响存量；不含表外负债与部分货币市场工具，跨国口径可能不同。'],
    limitsEn: ['QEDS SDDS is reported quarterly by participating countries; 16 economies covered (1998Q1–2026Q2, 1,500 points); gross rather than net of external assets; current-USD valuation moves with exchange rates; excludes off-balance-sheet items and some money-market instruments, and national definitions vary.']
  },
  {
    id: 'wb-qeds-external-debt-fx-usd', code: 'DT.DOD.DECT.CD.FC.US', group: 'economy', frequency: 'quarterly',
    titleZh: '外币计价的对外总债务余额（季度，当期美元，16 国）', titleEn: 'Gross external debt position in foreign currency (quarterly, current USD, 16 economies)',
    shortZh: '外币计价对外债务（QEDS）', shortEn: 'FX-denominated external debt (QEDS)', unitZh: '美元（当期）', unitEn: 'current USD',
    readZh: ['对外总债务中以非本国货币计价的负债余额（按当期美元计）；外币占比高意味着本币贬值会推高债务负担。'],
    readEn: ['External debt liabilities denominated in foreign currency (valued in current USD); a high foreign-currency share amplifies the debt burden when the domestic currency depreciates.'],
    limitsZh: ['外币计价与“外部债权人持有”不同：一笔本币债可由非居民持有，一笔外币债也可由居民持有；本快照 16 国中 16 国有部分年份数据（1998Q1–2026Q2，777 点），部分国家序列较短或中断；按当期美元折算受汇率影响。'],
    limitsEn: ['Foreign-currency denomination differs from creditor residence: domestic-currency debt may be held abroad and FX debt may be held by residents; 16 economies have some years (1998Q1–2026Q2, 777 points) with some short or interrupted series; current-USD conversion moves with FX.']
  }
], { source: 22 });

await wbGroup('wb-jedh-2027-01-01.json', 'worldbank-jedh', 'Joint External Debt Hub (JEDH)', 'Joint External Debt Hub (JEDH)', 'JEDH', 'https://www.jedh.org/', [
  {
    id: 'wb-jedh-debt-securities-nonres', code: 'Q.1C0.1C0.C.9E.ALL.DSTT.1.ALL.MV.TO1.ALL', group: 'economy', frequency: 'quarterly',
    titleZh: '非居民持有的债务证券余额（JEDH / IMF CPIS，季度，当期美元，16 国）', titleEn: 'Debt securities held by non-residents (JEDH / IMF CPIS, quarterly, current USD, 16 economies)',
    shortZh: '非居民持有债务证券（JEDH）', shortEn: 'Debt securities held by non-residents', unitZh: '美元（当期）', unitEn: 'current USD',
    readZh: ['按债权人/市场来源统计，非居民持有的该国发行的债务证券存量；与 QEDS（债务人按部门报送的对外债务）互为镜像，可用于交叉核对。'],
    readEn: ['Creditor/market-based stock of domestic debt securities held by non-residents; mirrors the debtor-reported QEDS external debt and can be used for cross-checks.'],
    limitsZh: ['原始数据来自 IMF Coordinated Portfolio Investment Survey（CPIS），由 World Bank JEDH 汇总；覆盖 16 国（592 点，2001–2025Q2），季度序列可能缺失部分报告期；与 QEDS 的统计边界和估值方法不同，不应直接视为同一口径。'],
    limitsEn: ['Sourced from IMF CPIS and compiled by the World Bank JEDH; 16 economies (592 points, 2001–2025Q2) with some quarters missing; definitions and valuation differ from QEDS and should not be treated as identical.']
  },
  {
    id: 'wb-jedh-intl-debt-securities', code: 'Q.5B0.5B0.M.3P.ALL.DSIT.1.ALL.NV.TO1.ALL', group: 'economy', frequency: 'quarterly',
    titleZh: '国际债务证券余额：所有期限（JEDH / BIS，季度，当期美元，7 国）', titleEn: 'International debt securities outstanding, all maturities (JEDH / BIS, quarterly, current USD, 7 economies)',
    shortZh: '国际债务证券余额（BIS）', shortEn: 'International debt securities (BIS)', unitZh: '美元（当期）', unitEn: 'current USD',
    readZh: ['按发行人居住地统计的国际债务证券存量（含货币市场工具与债券，所有期限）；用于观察跨境债券融资规模。'],
    readEn: ['International debt securities outstanding by issuer residence (money-market instruments and bonds, all maturities); tracks cross-border bond financing.'],
    limitsZh: ['原始数据来自 BIS International Debt Securities Statistics，经 JEDH 汇总；本快照覆盖 16 国（1,936 点，1996Q1–2026Q1）；按发行人居住地统计，与国民口径/持有人口径不同。'],
    limitsEn: ['Sourced from BIS International Debt Securities Statistics via JEDH; 16 economies covered (1,936 points, 1996Q1–2026Q1); by issuer residence, differing from nationality or holder-based measures.']
  },
  {
    id: 'wb-jedh-portfolio-assets', code: 'Q.1C0.1C0.C.9A.ALL.PITT.1.ALL.MV.TO1.ALL', group: 'economy', frequency: 'quarterly',
    titleZh: '证券投资资产：居民持有的境外证券（JEDH / IMF CPIS，季度，当期美元，7 国）', titleEn: 'Portfolio investment assets held abroad (JEDH / IMF CPIS, quarterly, current USD, 7 economies)',
    shortZh: '境外证券投资资产（JEDH）', shortEn: 'Portfolio investment assets', unitZh: '美元（当期）', unitEn: 'current USD',
    readZh: ['居民持有的境外股权与债务证券存量，是外部资产的一部分；可与对外负债对照观察一国对外净头寸。'],
    readEn: ['Residents’ holdings of foreign equity and debt securities, an external asset; read against external liabilities for net external position context.'],
    limitsZh: ['来源 IMF CPIS，经 JEDH 汇总；覆盖 16 国（557 点，2001Q4–2025Q2）；不含直接投资、储备资产与其他投资，不能等同于完整对外资产。'],
    limitsEn: ['IMF CPIS via JEDH; 16 economies (557 points, 2001Q4–2025Q2); excludes direct investment, reserves and other investment, so not total external assets.']
  },
  {
    id: 'wb-jedh-reserves-ex-gold', code: 'Q.1C0.1C0.C.9A.MOA.RXGT.1.ALL.MV.TO1.ALL', group: 'economy', frequency: 'quarterly',
    titleZh: '国际储备：不含黄金（JEDH / IMF IFS，季度，当期美元，7 国）', titleEn: 'International reserves excluding gold (JEDH / IMF IFS, quarterly, current USD, 7 economies)',
    shortZh: '国际储备（不含黄金）', shortEn: 'International reserves excl. gold', unitZh: '美元（当期）', unitEn: 'current USD',
    readZh: ['官方持有的国际储备资产（不含黄金）存量，包括外汇、SDR、IMF 储备头寸等；常与短期外债或总外债比观察偿付缓冲。'],
    readEn: ['Official international reserve assets excluding gold (FX, SDRs, IMF reserve position etc.); compare with short-term or total external debt for buffers.'],
    limitsZh: ['来源 IMF IFS，经 JEDH 汇总；覆盖 16 国（2,320 点，1990Q1–2026Q1）；不含黄金，不等同于全部外部缓冲；储备充足性评估需结合短期外债与资本流动。'],
    limitsEn: ['IMF IFS via JEDH; 16 economies (2,320 points, 1990Q1–2026Q1); excludes gold and is not the full external buffer; adequacy needs short-term debt and capital-flow context.']
  }
], { source: 54 });

await wbGroup('wb-edb-2027-01-01.json', 'worldbank-edb', 'Exporter Dynamics Database (EDB)', 'Exporter Dynamics Database (EDB)', 'EDB', 'https://databank.worldbank.org/source/exporter-dynamics-database', [
  {
    id: 'wb-edb-exporters', code: 'A1', group: 'economy', frequency: 'annual',
    titleZh: '出口商数量（EDB，4 国，家）', titleEn: 'Number of exporters (EDB, 4 economies, firms)',
    shortZh: '出口商数量（EDB）', shortEn: 'Number of exporters (EDB)', unitZh: '家', unitEn: 'firms',
    readZh: ['基于海关出口交易记录统计的当年有出口的企业数量；可观察出口市场的企业广延边际。'],
    readEn: ['Firms with export transactions in the year, based on customs records; captures the extensive margin of exporting.'],
    limitsZh: ['本快照 16 国中仅 4 国返回数据（45 点，1997–2014），且各国数据年份最短 3 年；出口企业识别依赖海关数据库与统计门槛，跨国不可直接比较；EDB 数据不再更新至近年。'],
    limitsEn: ['Only 4 of 16 economies have data (45 points, 1997–2014), with some countries only 3 years; exporter identification depends on customs data and thresholds, so cross-country levels are not directly comparable; EDB is not updated to recent years.']
  },
  {
    id: 'wb-edb-entrants', code: 'A2', group: 'economy', frequency: 'annual',
    titleZh: '新进入出口商数量（EDB，4 国，家）', titleEn: 'Number of exporter entrants (EDB, 4 economies, firms)',
    shortZh: '出口新进入者（EDB）', shortEn: 'Exporter entrants (EDB)', unitZh: '家', unitEn: 'firms',
    readZh: ['当年首次进入出口市场的企业数；与退出数结合可观察出口企业更替。'],
    readEn: ['Firms entering export markets in the year; combine with exiters to see exporter turnover.'],
    limitsZh: ['16 国中 4 国有数据（39 点，1998–2014）；“进入”依赖海关数据库覆盖与历史回溯，跨国门槛不一。'],
    limitsEn: ['4 of 16 economies covered (39 points, 1998–2014); “entry” depends on customs database coverage and historical back-casting, with differing thresholds.']
  },
  {
    id: 'wb-edb-exiters', code: 'A3', group: 'economy', frequency: 'annual',
    titleZh: '退出出口商数量（EDB，4 国，家）', titleEn: 'Number of exporter exiters (EDB, 4 economies, firms)',
    shortZh: '出口退出者（EDB）', shortEn: 'Exporter exiters (EDB)', unitZh: '家', unitEn: 'firms',
    readZh: ['当年退出出口市场的企业数；可与进入数一起观察出口企业周转与净进入。'],
    readEn: ['Firms leaving export markets in the year; read with entrants for turnover and net entry.'],
    limitsZh: ['16 国中 4 国有数据（39 点，1998–2014）；企业退出不等于停产，可能只是当年无出口记录；不同国家海关数据处理不同。'],
    limitsEn: ['4 of 16 economies (39 points, 1998–2014); exit is not necessarily firm closure—it may simply mean no exports that year; customs processing differs across countries.']
  }
], { source: 30 });

await wbGroup('wb-rpwrecv-2027-01-01.json', 'worldbank-rpwrecv', 'Remittance Prices Worldwide — Receiving Countries', 'Remittance Prices Worldwide — Receiving Countries', 'RPW receiving', 'https://remittanceprices.worldbank.org/', [
  {
    id: 'wb-rpw-recv-cost', code: 'SI.RMT.COST.IB.ZS', group: 'economy', frequency: 'quarterly',
    titleZh: '向该国汇款的交易成本：接收端平均（RPW，季度，%，6 国）', titleEn: 'Average transaction cost of sending remittances to a country (RPW, quarterly, %, 6 economies)',
    shortZh: '汇款接收端成本（RPW）', shortEn: 'Remittance cost to country (RPW)', unitZh: '%（汇款金额）', unitEn: '% of amount sent',
    readZh: ['从各主要汇出国向该国汇款的交易成本平均（简单平均，占汇款金额比例）；数值越低表示汇款成本越低，可观察普惠金融与汇款效率。'],
    readEn: ['Average transaction cost of sending remittances to the country across corridors and providers as % of the amount sent; lower is better and tracks remittance efficiency.'],
    limitsZh: ['本快照 16 国中仅 6 国返回数据（179 点，2011Q1–2020Q3），序列止于 2020 年且为旧版汇总；按汇款走廊与渠道简单平均，未按汇款量加权，也不含非正规渠道；与现有“汇出端”成本指标（worldbank-rws）方向不同。'],
    limitsEn: ['Only 6 of 16 economies have data (179 points, 2011Q1–2020Q3); the series ends in 2020 and is the legacy aggregate; simple average across corridors/providers, not volume-weighted, excluding informal channels; differs in direction from the existing sending-side indicator (worldbank-rws).']
  }
], { source: 77 });

// ---------- 2. NOAA NCEI Climate at a Glance — global annual temperature anomalies ----------
{
  const endpoints = [
    ['land_ocean', '全球陆地与海洋', 'Global land & ocean', 'https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/global/time-series/globe/land_ocean/12/12/1850-2025/data.csv'],
    ['land', '全球陆地', 'Global land', 'https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/global/time-series/globe/land/12/12/1850-2025/data.csv'],
    ['ocean', '全球海洋', 'Global ocean', 'https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/global/time-series/globe/ocean/12/12/1850-2025/data.csv']
  ];
  const archive = { sourceId: 'noaa-ncei', dataset: 'NOAA NCEI Climate at a Glance — Global Time Series (annual land/ocean temperature anomalies)', fetchedAt: new Date().toISOString(), endpoints: [] };
  const series = [];
  for (const [key, zh, en, url] of endpoints) {
    await sleep(120);
    const text = await fetchText(url);
    const rows = [];
    for (const ln of text.split(/\r?\n/)) {
      if (!ln || ln.startsWith('#')) continue;
      const m = ln.match(/^(\d{4}),(-?\d+(?:\.\d+)?)\s*$/);
      if (!m) continue;
      const y = Number(m[1]); if (y < 1850 || y > 2025) continue;
      rows.push([m[1], Number(m[2])]);
    }
    const pts = sortPoints(rows);
    if (pts.length >= 2) series.push({ key, nameZh: zh, nameEn: en, points: pts });
    archive.endpoints.push({ key, url, sha256: sha256(Buffer.from(text)), rows: pts.length, first: pts[0], last: pts.at(-1), text });
  }
  const info = writeRaw('noaa-ncei-global-temp-2027-01-01.json', JSON.stringify(archive, null, 2) + '\n');
  const pts = series.reduce((n, s) => n + s.points.length, 0);
  indicators.push({
    id: 'noaa-ncei-global-temp-anomaly', sourceId: 'noaa-ncei', group: 'environment', frequency: 'annual', chartType: 'line',
    titleZh: '全球地表温度距平：陆地与海洋（NOAA NCEI，1850–2025，°C）', titleEn: 'Global land and ocean surface temperature anomalies (NOAA NCEI, 1850–2025, °C)',
    shortZh: '全球温度距平（NOAA NCEI）', shortEn: 'Global temperature anomaly (NOAA NCEI)', unitZh: '°C（相对 1901–2000 年均值）', unitEn: '°C (relative to 1901–2000 mean)',
    sourceZh: 'NOAA National Centers for Environmental Information (NCEI) — Climate at a Glance: Global Time Series（2027-01-01 取数）',
    sourceEn: 'NOAA National Centers for Environmental Information (NCEI) — Climate at a Glance: Global Time Series (retrieved 2027-01-01)',
    sourceUrl: 'https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/global/time-series/',
    licenseZh: '美国政府作品 / 公共领域（NOAA NCEI 公开数据；署名 NOAA National Centers for Environmental Information）。',
    licenseEn: 'U.S. Government work / public domain (NOAA NCEI public data; attribution NOAA National Centers for Environmental Information).',
    methodZh: `NOAA NCEI Climate at a Glance global time series 三组年度 CSV（globe/land_ocean、globe/land、globe/ocean，12 月/12 个月跨度，1850–2025）原始距平值；相对 1901–2000 年均值，单位 °C；空值不插值；三组原始 CSV 的内容与 sha256 归档于 raw JSON（${series.length} 系列 / ${pts} 点）。`,
    methodEn: `Raw annual anomaly series from three NOAA NCEI Climate at a Glance CSV endpoints (globe/land_ocean, globe/land, globe/ocean; December / 12-month; 1850–2025); relative to the 1901–2000 mean in °C; no interpolation; original CSV texts and sha256 archived in the raw JSON (${series.length} series / ${pts} points).`,
    readZh: ['1850–2025 年全球地表温度距平（相对 1901–2000 年均值）；陆地与海洋合并序列用于观察长期变暖，陆地单独序列通常升温更快、年际波动更大。', '可与 NASA GISTEMP 等独立数据集互证，但基准期与覆盖方法不同，比较前需统一基准。'],
    readEn: ['Global surface temperature anomalies 1850–2025 relative to the 1901–2000 mean; the land-ocean blend tracks long-run warming while land alone typically warms faster with larger year-to-year swings.', 'Cross-check with NASA GISTEMP and other datasets, but baselines and methods differ—rebase before comparing levels.'],
    limitsZh: ['NOAA NCEI 使用其自有陆地台站与海洋再分析（ERSST）方法，与其他机构（NASA GISTEMP、HadCRUT、Berkeley Earth）存在方法和基准差异；19 世纪观测覆盖稀疏，早期不确定性大；2025 为当前版本年度值，后续可能修订；不用于局地气候或单年归因。'],
    limitsEn: ['NOAA NCEI uses its own land-station and ocean reanalysis (ERSST) methods, differing from NASA GISTEMP, HadCRUT and Berkeley Earth in method and baseline; 19th-century coverage is sparse with larger uncertainty; 2025 annual values are current-release and subject to revision; not for local climate or single-year attribution.'],
    series, code: 'NCEI CAG globe/{land_ocean,land,ocean}/12/12/1850-2025', rawFile: info.rawFile, rawSha256: info.rawSha256
  });
  console.log('NOAA ok', series.length, 'series', pts, 'points', series.map((s) => `${s.key}:${s.points.length}(${s.points[0][0]}..${s.points.at(-1)[0]})`).join(', '));
}

// ---------- 3. Our World in Data: consumption-based CO₂ (existing source) ----------
{
  const entityMap = { World: ['world', '世界', 'World'], China: ['chn', '中国', 'China'], 'United States': ['usa', '美国', 'United States'], India: ['ind', '印度', 'India'], Japan: ['jpn', '日本', 'Japan'], Germany: ['deu', '德国', 'Germany'], 'United Kingdom': ['gbr', '英国', 'United Kingdom'], France: ['fra', '法国', 'France'], Italy: ['ita', '意大利', 'Italy'], Brazil: ['bra', '巴西', 'Brazil'], Canada: ['can', '加拿大', 'Canada'], 'South Korea': ['kor', '韩国', 'Korea'], Australia: ['aus', '澳大利亚', 'Australia'], Spain: ['esp', '西班牙', 'Spain'], Mexico: ['mex', '墨西哥', 'Mexico'], Indonesia: ['idn', '印度尼西亚', 'Indonesia'], Netherlands: ['nld', '荷兰', 'Netherlands'] };
  const order = ['world', ...C16.map((x) => x[1])];
  const parseOwid = (text) => {
    const lines = text.trim().split(/\r?\n/); const header = lines[0].split(',');
    const valIdx = header.findIndex((h, i) => i >= 3); // 4th column in both grapher CSVs
    const by = new Map();
    for (const ln of lines.slice(1)) {
      const cols = ln.split(','); if (cols.length <= valIdx) continue;
      const ent = cols[0].trim(); const meta = entityMap[ent]; if (!meta) continue;
      const year = cols[2].trim(); const val = Number(cols[valIdx]); if (!/^\d{4}$/.test(year) || !Number.isFinite(val)) continue;
      const key = meta[0]; if (!by.has(key)) by.set(key, { key, nameZh: meta[1], nameEn: meta[2], points: [] });
      by.get(key).points.push([year, val]);
    }
    return [...by.values()].map((s) => ({ ...s, points: sortPoints(s.points) })).filter((s) => s.points.length >= 2).sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  };
  const metaText = await fetchText('https://ourworldindata.org/grapher/consumption-co2-per-capita.metadata.json');
  const metaInfo = writeRaw('owid-consumption-co2-metadata-2027-01-01.json', metaText);
  const fetchOwid = async (slug, rawName) => {
    const url = `https://ourworldindata.org/grapher/${slug}.csv`;
    const text = await fetchText(url);
    const info = writeRaw(rawName, text);
    const series = parseOwid(text);
    return { info, series, url };
  };
  const perCap = await fetchOwid('consumption-co2-per-capita', 'owid-consumption-co2-per-capita-2027-01-01.csv');
  const total = await fetchOwid('consumption-co2-emissions', 'owid-consumption-co2-emissions-2027-01-01.csv');
  const common = { sourceId: 'owid', group: 'environment', frequency: 'annual', chartType: 'line', sourceUrl: 'https://ourworldindata.org/grapher/consumption-co2-per-capita', licenseZh: 'Our World in Data 整理数据，CC BY 4.0（署名 OWID 与原始提供方 Global Carbon Project / Global Carbon Budget；注明修改）。', licenseEn: 'Our World in Data compilation, CC BY 4.0 (attribute OWID and original provider Global Carbon Project / Global Carbon Budget; indicate changes).' };
  const srcZh = 'Our World in Data — Per capita consumption-based CO₂ emissions（Global Carbon Budget 2026；2027-01-01 取数）';
  const srcEn = 'Our World in Data — Per capita consumption-based CO₂ emissions (Global Carbon Budget 2026; retrieved 2027-01-01)';
  const commonLimitsZh = ['消费端排放按最终消费地重新分配：生产端排放 − 出口隐含排放 + 进口隐含排放；数据仅含化石燃料与工业 CO₂，不含土地利用变化、毁林、土壤与植被排放；国际航空与航运不计入单个国家/地区（仅计入全球合计）。', '消费端核算依赖多区域投入产出模型与贸易数据，存在模型与版本修订不确定性；2024 年数据为当前版本最新年，后续可能修订；人口分母采用多来源估计。'];
  const commonLimitsEn = ['Consumption-based emissions reallocate emissions to where goods and services are consumed: production-based minus emissions embodied in exports plus emissions embodied in imports; covers fossil fuels and industry CO₂ only, excludes land-use change, deforestation, soils and vegetation; international aviation and shipping are excluded from individual countries (only in the global total).', 'Consumption-based estimates depend on multi-regional input-output models and trade data with model/version uncertainty; 2024 is the latest year in the current release and may be revised; per-capita figures use population estimates from multiple sources.'];
  if (perCap.series.length) indicators.push({
    ...common, id: 'owid-consumption-co2-per-capita', titleZh: '人均消费端 CO₂ 排放（OWID，1990–2024；世界至 2025，吨/人/年）', titleEn: 'Per capita consumption-based CO₂ emissions (OWID, 1990–2024; World to 2025, tonnes/person/yr)',
    shortZh: '人均消费端 CO₂（OWID）', shortEn: 'Consumption-based CO₂ per capita', unitZh: '吨 CO₂/人/年', unitEn: 'tonnes CO₂/person/yr',
    sourceZh: srcZh, sourceEn: srcEn, licenseZh: common.licenseZh, licenseEn: common.licenseEn,
    methodZh: `OWID grapher CSV 原始值（consumption-co2-per-capita.csv，列 Per capita consumption-based CO₂ emissions）；按 Entity+Year 解析，取 16 国 + 世界，共 ${perCap.series.length} 系列；1990–2024 年度值（世界序列含 2025），空值不插值；单位吨 CO₂/人/年；原始 CSV 归档并记 sha256；元数据快照归档。`,
    methodEn: `Raw OWID grapher CSV values (consumption-co2-per-capita.csv, column Per capita consumption-based CO₂ emissions); parsed by Entity+Year for 16 economies + World, ${perCap.series.length} series; annual 1990–2024 (World includes 2025), nulls dropped, no interpolation; tonnes CO₂/person/yr; raw CSV archived with sha256 and metadata snapshot saved.`,
    readZh: ['消费端人均 CO₂ 把生产一国消费品的排放算在使用地：高于生产端表示净进口碳（如部分发达经济体），低于生产端表示净出口碳（如部分制造大国）。', '可与生产端人均 CO₂、人均 GDP、GDP 碳排放强度并读，观察“消费—生产”脱钩与碳泄漏。'],
    readEn: ['Consumption-based per-capita CO₂ assigns emissions to where goods are consumed: above production-based means net carbon imports (some advanced economies), below means net carbon exports (some manufacturing hubs).', 'Read with territorial per-capita CO₂, GDP per capita and carbon intensity to see consumption–production decoupling and carbon leakage.'],
    limitsZh: commonLimitsZh, limitsEn: commonLimitsEn, series: perCap.series, code: 'OWID consumption-co2-per-capita.csv', rawFile: perCap.info.rawFile, rawSha256: perCap.info.rawSha256
  });
  if (total.series.length) indicators.push({
    ...common, id: 'owid-consumption-co2', titleZh: '消费端 CO₂ 排放总量（OWID，1990–2024；世界至 2025，吨/年）', titleEn: 'Consumption-based CO₂ emissions, total (OWID, 1990–2024; World to 2025, tonnes/yr)',
    shortZh: '消费端 CO₂ 总量（OWID）', shortEn: 'Consumption-based CO₂ total', unitZh: '吨 CO₂/年', unitEn: 'tonnes CO₂/yr',
    sourceZh: 'Our World in Data — Consumption-based CO₂ emissions（Global Carbon Budget 2026；2027-01-01 取数）', sourceEn: 'Our World in Data — Consumption-based CO₂ emissions (Global Carbon Budget 2026; retrieved 2027-01-01)', licenseZh: common.licenseZh, licenseEn: common.licenseEn,
    methodZh: `OWID grapher CSV 原始值（consumption-co2-emissions.csv，列 Annual consumption-based CO₂ emissions）；按 Entity+Year 解析，取 16 国 + 世界，共 ${total.series.length} 系列；1990–2024 年度值（世界序列含 2025），空值不插值；单位吨 CO₂/年；原始 CSV 归档并记 sha256。`,
    methodEn: `Raw OWID grapher CSV values (consumption-co2-emissions.csv, column Annual consumption-based CO₂ emissions); parsed by Entity+Year for 16 economies + World, ${total.series.length} series; annual 1990–2024 (World includes 2025), nulls dropped, no interpolation; tonnes CO₂/yr; raw CSV archived with sha256.`,
    readZh: ['消费端 CO₂ 总量衡量一国消费活动对应的全球化石燃料与工业 CO₂ 排放，适合与生产端总量、GDP 总额并读比较经济规模与排放责任。'],
    readEn: ['Total consumption-based CO₂ tracks emissions embodied in a country’s consumption, useful alongside territorial totals and GDP for scale and responsibility comparisons.'],
    limitsZh: commonLimitsZh, limitsEn: commonLimitsEn, series: total.series, code: 'OWID consumption-co2-emissions.csv', rawFile: total.info.rawFile, rawSha256: total.info.rawSha256
  });
  const terr = await fetchOwid('co2-emissions-per-capita', 'owid-co2-emissions-per-capita-2027-01-01.csv');
  if (terr.series.length) indicators.push({
    sourceId: 'owid', group: 'environment', frequency: 'annual', chartType: 'line', sourceUrl: 'https://ourworldindata.org/grapher/co2-emissions-per-capita',
    licenseZh: 'Our World in Data 整理数据，CC BY 4.0（署名 OWID 与原始提供方 Global Carbon Project / Global Carbon Budget；注明修改）。', licenseEn: 'Our World in Data compilation, CC BY 4.0 (attribute OWID and original provider Global Carbon Project / Global Carbon Budget; indicate changes).',
    id: 'owid-territorial-co2-per-capita', titleZh: '人均生产端（领土）CO₂ 排放（OWID，1750–2025，吨/人/年）', titleEn: 'Per capita territorial CO₂ emissions (OWID, 1750–2025, tonnes/person/yr)',
    shortZh: '人均领土 CO₂（OWID）', shortEn: 'Territorial CO₂ per capita', unitZh: '吨 CO₂/人/年', unitEn: 'tonnes CO₂/person/yr',
    sourceZh: 'Our World in Data — CO₂ emissions per capita（Global Carbon Budget 2026；2027-01-01 取数）', sourceEn: 'Our World in Data — CO₂ emissions per capita (Global Carbon Budget 2026; retrieved 2027-01-01)',
    methodZh: `OWID grapher CSV 原始值（co2-emissions-per-capita.csv，列 Annual CO₂ emissions (per capita)）；按 Entity+Year 解析，取 16 国 + 世界，共 ${terr.series.length} 系列；覆盖 1750–2025 的可得年份（各国起始年份不同：世界/印度/英国/澳大利亚自 1750，美国自 1800，中国自 1907，韩国自 1905；所有序列至 2025；与消费端序列按 1990–2024 共同年份派生对照）；空值不插值；单位吨 CO₂/人/年；原始 CSV 归档并记 sha256。`,
    methodEn: `Raw OWID grapher CSV values (co2-emissions-per-capita.csv, column Annual CO₂ emissions (per capita)); parsed by Entity+Year for 16 economies + World, ${terr.series.length} series; available years 1750–2025 (start years vary: World/India/UK/Australia from 1750, US from 1800, China from 1907, Korea from 1905; all series to 2025; use common 1990–2024 years for derived comparisons with consumption-based series); nulls dropped, no interpolation; tonnes CO₂/person/yr; raw CSV archived with sha256.`,
    readZh: ['按生产地（领土）计算的人均化石燃料与工业 CO₂ 排放；与消费端人均 CO₂ 的差（消费端 − 生产端）近似表示净进口碳，正值为净进口、负值为净出口。', '与人均 GDP、消费端排放并读，可观察出口导向制造业的“生产—消费”碳转移。'],
    readEn: ['Per-capita fossil-fuel and industry CO₂ emitted within territorial borders; the gap (consumption-based minus territorial) approximates net imported carbon—positive = net importer, negative = net exporter.', 'Read with GDP per capita and consumption-based emissions to see carbon transfers in export-oriented manufacturing.'],
    limitsZh: ['仅含化石燃料与工业 CO₂，不含土地利用变化/毁林；国际航空与航运不计入单个国家（仅全球合计）；领土口径不含进口产品隐含排放；人口分母采用多来源估计；与既有 OWID 长历史指标重叠部分年份，本指标以 16 国 + 世界覆盖用于与消费端口径对照。'],
    limitsEn: ['Fossil-fuel and industry CO₂ only, excluding land-use change and deforestation; international aviation and shipping excluded from individual countries (global total only); territorial basis excludes emissions embodied in imports; population estimates come from multiple sources; overlaps existing OWID long-history series but provides 16 economies + World for direct comparison with consumption-based figures.'],
    series: terr.series, code: 'OWID co2-emissions-per-capita.csv', rawFile: terr.info.rawFile, rawSha256: terr.info.rawSha256
  });
  console.log('OWID consumption+territorial CO2 ok', perCap.series.length, total.series.length, terr.series.length, 'series');
}

// ---------- merge into snapshot 2027-01-01 ----------
const snapPath = path.join(ROOT, 'data', 'snapshots', DATE, 'indicators.json');
const prev = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
const newIds = new Set(indicators.map((x) => x.id));
const prevList = (prev.indicators || []).filter((x) => !newIds.has(x.id));
const merged = { ...prev, retrievedAt: new Date().toISOString(), indicators: [...prevList, ...indicators] };
fs.writeFileSync(snapPath, JSON.stringify(merged, null, 2) + '\n');
console.log(`R110 merged ${indicators.length} new indicators into ${path.relative(ROOT, snapPath)}; snapshot total ${merged.indicators.length}`);
console.log('new source counts:', Object.entries(indicators.reduce((m, x) => (m[x.sourceId] = (m[x.sourceId] || 0) + 1, m), {})).map(([k, v]) => `${k}:${v}`).join(', '));
