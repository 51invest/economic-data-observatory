// Wave D5 (2026-12-30): IMF DataMapper / World Economic Outlook (WEO) key macro indicators.
// Fetches 8 WEO indicators for 16 major economies + World (WEOWORLD), 1980-2025 (historical only; no WEO projections).
// Run with HTTPS_PROXY=http://127.0.0.1:7890: node scripts/fetch-wave-d5.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2026-12-30';
const RAW = path.join(ROOT, 'data', 'raw', DATE);
fs.mkdirSync(RAW, { recursive: true });
const PROXY = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '';
const UA = 'Mozilla/5.0 (51invest Data Observatory; research@51invest.com)';
const CURL = process.platform === 'win32' ? 'curl.exe' : 'curl';
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const get = (url) => execFileSync(CURL, ['-L', '-s', '--fail', '--retry', '3', '--retry-all-errors', '--max-time', '90', '-A', UA, ...(PROXY ? ['-x', PROXY] : []), url], { maxBuffer: 128 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
const round = (v, d = 3) => Math.round(v * 10 ** d) / 10 ** d;

const countries = [
  ['USA', '美国', 'United States'], ['CHN', '中国', 'China'], ['JPN', '日本', 'Japan'], ['DEU', '德国', 'Germany'],
  ['IND', '印度', 'India'], ['GBR', '英国', 'United Kingdom'], ['FRA', '法国', 'France'], ['ITA', '意大利', 'Italy'],
  ['BRA', '巴西', 'Brazil'], ['CAN', '加拿大', 'Canada'], ['KOR', '韩国', 'South Korea'], ['AUS', '澳大利亚', 'Australia'],
  ['ESP', '西班牙', 'Spain'], ['MEX', '墨西哥', 'Mexico'], ['IDN', '印度尼西亚', 'Indonesia'], ['NLD', '荷兰', 'Netherlands'],
  ['WEOWORLD', '世界', 'World']
];
const defs = [
  { code: 'NGDP_RPCH', id: 'imf-weo-real-gdp-growth', zh: '实际 GDP 增长率', en: 'Real GDP growth', unitZh: '%（年变化）', unitEn: '% (annual change)', labelZh: '实际 GDP 增长率（%）', labelEn: 'Real GDP growth (%)', readZh: '各国与世界的实际经济增长脉搏，可对照通胀、失业、利率、债务与大宗商品周期。', readEn: 'Real growth pulse across economies and the world; pair with inflation, unemployment, rates, debt and commodities.' },
  { code: 'NGDPDPC', id: 'imf-weo-gdp-per-capita-usd', zh: '人均 GDP（现价美元）', en: 'GDP per capita (current US$)', unitZh: '美元/人', unitEn: 'US$/person', labelZh: '人均 GDP（现价美元/人）', labelEn: 'GDP per capita (current US$)', readZh: '以现价美元衡量的人均产出，适合观察汇率与增长叠加下的相对收入变化。', readEn: 'Per-capita output in current US$, reflecting both growth and exchange-rate movements.' },
  { code: 'PPPGDP', id: 'imf-weo-gdp-ppp', zh: 'GDP（购买力平价，现价国际元）', en: 'GDP (current PPP, int’l $)', unitZh: '十亿国际元', unitEn: 'billion int’l $', labelZh: 'GDP（现价购买力平价，十亿国际元）', labelEn: 'GDP, current PPP (billion int’l $)', readZh: '按购买力平价计的经济体量，可观察全球重心与大国份额变化。', readEn: 'Economy size at purchasing power parity—useful for shifts in global weight and great-power shares.' },
  { code: 'PCPIPCH', id: 'imf-weo-inflation', zh: '通货膨胀率（CPI 年均）', en: 'Inflation (average CPI)', unitZh: '%（年均）', unitEn: '% (annual avg)', labelZh: '通货膨胀率（CPI 年均，%）', labelEn: 'Inflation, average CPI (%)', readZh: '各国年均通胀，可与政策利率、汇率与公众通胀注意力对照。', readEn: 'Annual average CPI inflation; pair with policy rates, FX and public inflation attention.' },
  { code: 'LUR', id: 'imf-weo-unemployment-rate', zh: '失业率', en: 'Unemployment rate', unitZh: '%', unitEn: '%', labelZh: '失业率（%）', labelEn: 'Unemployment rate (%)', readZh: '跨经济体失业率，可与 GDP 增长、招聘与消费高频数据对照。', readEn: 'Cross-economy unemployment; pair with GDP growth, job postings and high-frequency spending.' },
  { code: 'GGXWDG_NGDP', id: 'imf-weo-government-debt', zh: '一般政府总债务', en: 'General government gross debt', unitZh: '% of GDP', unitEn: '% of GDP', labelZh: '一般政府总债务（% of GDP）', labelEn: 'General government gross debt (% of GDP)', readZh: '政府债务负担，可与财政赤字、利率、增长与债务可持续性讨论对照。', readEn: 'Government debt burden; pair with deficits, rates, growth and debt-sustainability analysis.' },
  { code: 'GGXCNL_NGDP', id: 'imf-weo-government-balance', zh: '一般政府净借贷/净余额', en: 'General government net lending/borrowing', unitZh: '% of GDP', unitEn: '% of GDP', labelZh: '一般政府净借贷/净余额（% of GDP）', labelEn: 'General government net lending/borrowing (% of GDP)', readZh: '财政赤字或盈余占 GDP 比例，负值表示净借贷（赤字）。', readEn: 'Fiscal balance as % of GDP; negative values indicate net borrowing (deficit).' },
  { code: 'BCA_NGDPD', id: 'imf-weo-current-account', zh: '经常账户余额', en: 'Current account balance', unitZh: '% of GDP', unitEn: '% of GDP', labelZh: '经常账户余额（% of GDP）', labelEn: 'Current account balance (% of GDP)', readZh: '贸易、收入与转移的净差额，可用于全球失衡、汇率与资本流动对照。', readEn: 'Net trade, income and transfers; useful for global imbalances, FX and capital flows.' }
];
const yearMin = 1980, yearMax = 2025;
const rawObj = { source: 'IMF DataMapper API v1 — World Economic Outlook (WEO)', endpoint: 'https://www.imf.org/external/datamapper/api/v1/', retrievedAt: new Date().toISOString(), range: `${yearMin}-${yearMax}`, countries: countries.map((c) => c[0]), indicators: {} };
const indicators = [];
for (const d of defs) {
  const url = `https://www.imf.org/external/datamapper/api/v1/${d.code}`;
  const json = JSON.parse(get(url).toString('utf8'));
  const values = json.values?.[d.code] || {};
  const series = [];
  let total = 0; let latest = '';
  for (const [code, zh, en] of countries) {
    const src = values[code] || {};
    const pts = Object.keys(src).map((y) => [y, Number(src[y])]).filter(([y, v]) => /^\d{4}$/.test(y) && Number(y) >= yearMin && Number(y) <= yearMax && Number.isFinite(v)).sort((a, b) => a[0].localeCompare(b[0])).map(([y, v]) => [y, round(v, 3)]);
    if (!pts.length) { console.log('IMF WEO', d.code, code, 'EMPTY'); continue; }
    series.push({ key: code.toLowerCase() === 'weoworld' ? 'world' : code.toLowerCase(), nameZh: zh, nameEn: en, unitZh: d.unitZh, unitEn: d.unitEn, points: pts });
    total += pts.length; if (pts.at(-1)[0] > latest) latest = pts.at(-1)[0];
  }
  if (!series.length) throw new Error(`IMF WEO ${d.code} returned no series`);
  rawObj.indicators[d.code] = { url, label: d.en, values };
  console.log('IMF WEO', d.code, 'series', series.length, 'points', total, 'latest', latest, 'first/last', series[0].points[0], series[0].points.at(-1));
  indicators.push({
    id: d.id, group: 'economy', frequency: 'annual', chartType: 'line-area',
    titleZh: `IMF WEO：${d.labelZh}（16 个经济体 + 世界，1980–2025）`, titleEn: `IMF WEO: ${d.labelEn} (16 economies + World, 1980–2025)`,
    shortZh: d.zh, shortEn: d.en, unitZh: d.unitZh, unitEn: d.unitEn,
    sourceZh: 'International Monetary Fund (IMF) — DataMapper / World Economic Outlook (WEO) 数据库',
    sourceEn: 'International Monetary Fund (IMF) — DataMapper / World Economic Outlook (WEO) database',
    sourceUrl: 'https://www.imf.org/external/datamapper/',
    licenseZh: 'IMF Data Terms：可免费下载、复制、再分发与展示，须署名 IMF；商业再分发需联系 copyright@imf.org。本站为非商业免费发布。',
    licenseEn: 'IMF Data Terms: free download, reuse, redistribution and display with IMF attribution; commercial redistribution requires permission from copyright@imf.org. This site is non-commercial.',
    methodZh: `IMF DataMapper API v1 指标 ${d.code}（${d.labelZh}），抓取 16 个主要经济体 + 世界（WEOWORLD）1980–2025 年年度原始值；不含 2026 年及以后 WEO 预测；不插值、不年化。`,
    methodEn: `IMF DataMapper API v1 indicator ${d.code} (${d.labelEn}) for 16 major economies + World (WEOWORLD), annual raw values 1980–2025; excludes WEO projections from 2026 onward; no interpolation or aggregation.`,
    readZh: [d.readZh], readEn: [d.readEn],
    limitsZh: ['DataMapper 返回 IMF WEO 最新版本，历史值会随每次 WEO 发布修订；本快照只取 1980–2025，不含预测；WEOWORLD 为 IMF 世界聚合，不是国家值的简单相加；跨国比较受汇率、PPP 与统计口径影响。'],
    limitsEn: ['DataMapper returns the latest WEO vintage; historical values are revised with each WEO release; this snapshot keeps 1980–2025 only, excluding projections; WEOWORLD is an IMF aggregate, not a simple sum; cross-country comparisons depend on exchange rates, PPP and statistical definitions.'],
    series, sourceId: 'imf-datamapper', code: `IMF DataMapper/WEO/${d.code}`
  });
}
const rawBuf = Buffer.from(JSON.stringify(rawObj));
const rawName = 'imf-datamapper-weo-1980-2025.json';
fs.writeFileSync(path.join(RAW, rawName), rawBuf);
const rawInfo = { rawFile: `data/raw/${DATE}/${rawName}`, rawSha256: sha256(rawBuf) };
for (const ind of indicators) Object.assign(ind, rawInfo);

const snapPath = path.join(ROOT, 'data', 'snapshots', DATE, 'indicators.json');
const snap = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
const newIds = new Set(indicators.map((x) => x.id));
snap.indicators = [...snap.indicators.filter((x) => !newIds.has(x.id)), ...indicators];
snap.retrievedAt = new Date().toISOString();
snap.source = 'Wave D1 + D2 + D2b + D3 + D4 + D5 high-confidence open sources (Indeed, TSA, Opportunity Insights, Treasury, Open-Meteo; ILOSTAT, AMECO, GGDC/PWT, UN WPP; OWID, Maddison 2023; IMF PortWatch, Wikimedia Pageviews; HM Land Registry, PRISM, Census BFS, FAOSTAT; IMF DataMapper WEO)';
fs.writeFileSync(snapPath, JSON.stringify(snap, null, 2) + '\n', 'utf8');
console.log(`WROTE ${indicators.length} Wave D5 indicators; snapshot total ${snap.indicators.length}`);