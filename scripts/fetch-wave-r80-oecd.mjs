// R80 / Wave B (2026-12-30): OECD SDMX — Key short-term economic indicators (OECD.SDD.STES / DSD_KEI@DF_KEI, v4.0).
// 6 original indicators across 9 major economies + available OECD/G7/G20/EA20 aggregates.
// Licence: OECD Terms and Conditions — data may be extracted, copied, adapted, distributed and embedded for any
// purpose including commercial use with OECD citation/attribution (checked 2026-12-30; terms page is Cloudflare-
// protected for bots, text verified via indexed official terms; SDMX API itself is open, HTTP 200).
// Raw SDMX-JSON responses are saved byte-for-byte under data/raw/<DATE>/ and merged into the daily snapshot by id.
// No derived series: values are raw OECD SDMX observations (rounded to 2 decimals for display), no interpolation.
// Run: node scripts/fetch-wave-r80-oecd.mjs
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
const BASE = 'https://sdmx.oecd.org/public/rest/data/OECD.SDD.STES,DSD_KEI@DF_KEI,4.0';
const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

async function fetchBuf(url, tries = 2) {
  if (PROXY) {
    return execFileSync(CURL, ['-L', '-s', '--fail', '--retry', '3', '--retry-all-errors', '--max-time', '180', '-A', UA, '-x', PROXY, url], { maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  }
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/csv, application/vnd.sdmx.data+csv;version=1.0' }, signal: AbortSignal.timeout(120000), redirect: 'follow' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 100) throw new Error('empty response');
      return buf;
    } catch (e) { last = e; await new Promise((res) => setTimeout(res, 1500 * (i + 1))); }
  }
  return execFileSync(CURL, ['-L', '-s', '--fail', '--retry', '2', '--max-time', '180', '-A', UA, url], { maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
}

const COUNTRIES = [
  ['USA', '美国', 'United States'], ['DEU', '德国', 'Germany'], ['GBR', '英国', 'United Kingdom'],
  ['FRA', '法国', 'France'], ['ITA', '意大利', 'Italy'], ['CAN', '加拿大', 'Canada'],
  ['KOR', '韩国', 'South Korea'], ['AUS', '澳大利亚', 'Australia'], ['ESP', '西班牙', 'Spain']
];
const AGG = {
  OECD: ['oecd', 'OECD 合计', 'OECD total'], G7: ['g7', 'G7', 'G7'], G20: ['g20', 'G20', 'G20'], EA20: ['ea20', '欧元区（20 国）', 'Euro area (20 countries)']
};

function normPeriod(t) {
  const m = /^(\d{4})-?Q([1-4])$/.exec(String(t));
  if (m) return `${m[1]}-${String((Number(m[2]) - 1) * 3 + 1).padStart(2, '0')}-01`;
  const mm = /^(\d{4})-(\d{2})$/.exec(String(t));
  if (mm) return `${mm[1]}-${mm[2]}`;
  return String(t);
}

// Parse OECD SDMX-CSV (header row + one row per observation). The SDMX-JSON multi-series response from
// sdmx.oecd.org was found to return only a subset of observations (79 vs 872 rows for the same CSV query),
// so the official csvfile format is used as the reliable source format.
function parseCsv(buf, match) {
  const lines = buf.toString('utf8').trim().split(/\r?\n/);
  if (lines.length < 2) throw new Error('OECD CSV response too short');
  const cols = lines[0].split(',').map((c) => c.trim());
  const col = (name) => cols.indexOf(name);
  const iArea = col('REF_AREA'); const iTime = col('TIME_PERIOD'); const iVal = col('OBS_VALUE');
  if (iArea < 0 || iTime < 0 || iVal < 0) throw new Error(`OECD CSV missing columns: ${lines[0].slice(0, 120)}`);
  const filterIdx = Object.keys(match).map((k) => [col(k), match[k]]);
  const out = new Map();
  for (let i = 1; i < lines.length; i++) {
    const c = lines[i].split(',');
    let ok = true;
    for (const [ci, v] of filterIdx) if (ci < 0 || c[ci] !== v) { ok = false; break; }
    if (!ok) continue;
    const v = Number(c[iVal]);
    if (!Number.isFinite(v)) continue;
    const period = normPeriod(c[iTime]);
    if (!/^\d{4}-(\d{2}(-\d{2})?)$/.test(period)) continue;
    const area = c[iArea];
    if (!out.has(area)) out.set(area, new Map());
    out.get(area).set(period, round(v, 2));
  }
  const res = new Map();
  for (const [area, m] of out) res.set(area, [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])));
  return res;
}

const defs = [
  {
    id: 'oecd-unemployment-rate', slug: 'unemp', freq: 'monthly', start: '1990-01', match: { FREQ: 'M', MEASURE: 'UNEMP', UNIT_MEASURE: 'PT_LF', ACTIVITY: '_T', ADJUSTMENT: 'Y', TRANSFORMATION: '_Z' },
    aggregates: ['OECD', 'G7'],
    titleZh: 'OECD 调和失业率（9 个经济体 + OECD / G7，月度，1990–2026）', titleEn: 'OECD harmonised unemployment rate (9 economies + OECD / G7, monthly, 1990–2026)',
    shortZh: 'OECD 失业率', shortEn: 'OECD unemployment rate', unitZh: '%（劳动力占比）', unitEn: '% of labour force', seriesUnitZh: '%', seriesUnitEn: '%',
    measureZh: 'UNEMP（失业率，占劳动力比例）', measureEn: 'UNEMP (unemployment, % of labour force)',
    methodZh: 'OECD SDMX KEI 数据流 DSD_KEI@DF_KEI 指标 UNEMP：REF_AREA=9 个主要经济体 + OECD / G7；FREQ=M（月度）；UNIT_MEASURE=PT_LF；ADJUSTMENT=Y（季调/日历调整）；1990-01 起至最新月；原始观测值保留两位小数，缺失期剔除，不插值。',
    methodEn: 'OECD SDMX KEI dataflow DSD_KEI@DF_KEI measure UNEMP for 9 major economies + OECD / G7; FREQ=M (monthly); UNIT_MEASURE=PT_LF; ADJUSTMENT=Y (seasonally/calendar adjusted); from 1990-01 to latest month; raw observations rounded to 2 decimals, missing periods dropped, no interpolation.',
    readZh: ['比较不同经济体的失业率水平与周期：上升通常伴随需求走弱，但劳动参与率变化也会影响失业率。', '可与 CPI、政策/市场利率、综合领先指标与 GDP 增速对照，观察菲利普斯曲线式关系（相关不等于因果）。'],
    readEn: ['Compare unemployment levels and cycles across economies: rising rates usually accompany weaker demand, but labour-force participation also matters.', 'Pair with CPI, policy/market rates, the CLI and GDP growth to study Phillips-curve-like relationships (correlation is not causation).'],
    limitsZh: ['各国统计口径、季调方法与劳动力调查频率不同；OECD 调和口径虽提高可比性但仍非完全一致；历史值会随基准修订与季调因子更新；短期月度波动不宜过度解读。'],
    limitsEn: ['National definitions, seasonal-adjustment methods and labour-force survey practices differ; OECD harmonisation improves but does not guarantee comparability; history is revised with benchmarks and seasonal factors; do not over-read single monthly moves.']
  },
  {
    id: 'oecd-cpi-yoy', slug: 'cpi', freq: 'monthly', start: '1990-01', match: { FREQ: 'M', MEASURE: 'CP', UNIT_MEASURE: 'GR', ACTIVITY: '_Z', ADJUSTMENT: '_Z', TRANSFORMATION: 'GY' },
    aggregates: ['OECD', 'G7', 'EA20'],
    titleZh: 'OECD 消费者价格同比（9 个经济体 + G7 / OECD / 欧元区，月度，1990–2026）', titleEn: 'OECD consumer price inflation YoY (9 economies + G7 / OECD / Euro area, monthly, 1990–2026)',
    shortZh: 'OECD CPI 同比', shortEn: 'OECD CPI YoY', unitZh: '%（同比）', unitEn: '% YoY', seriesUnitZh: '%', seriesUnitEn: '%',
    measureZh: 'CP（消费者价格指数，同比增长 GY）', measureEn: 'CP (consumer prices, growth rate over 1 year GY)',
    methodZh: 'OECD SDMX KEI 数据流 DSD_KEI@DF_KEI 指标 CP：UNIT_MEASURE=GR、TRANSFORMATION=GY（同比变化）；REF_AREA=9 个主要经济体 + G7 / OECD / 欧元区（EA20）；FREQ=M；1990-01 起至最新月；原始同比值保留两位小数，缺失期剔除，不插值、不自行重算。',
    methodEn: 'OECD SDMX KEI dataflow DSD_KEI@DF_KEI measure CP: UNIT_MEASURE=GR, TRANSFORMATION=GY (growth over 1 year); 9 major economies + G7 / OECD / Euro area (EA20); FREQ=M; from 1990-01 to latest month; raw YoY values rounded to 2 decimals, missing periods dropped, no interpolation or re-computation.',
    readZh: ['消费价格同比是最常见的通胀读数：可与政策利率、失业率、GDP 增速与公众通胀关注度对照。', '比较各国通胀路径与能源/食品冲击、汇率与财政政策的关系；跨国水平差异常含税制与权重差异。'],
    readEn: ['Headline consumer-price inflation is the most familiar inflation gauge: pair with policy rates, unemployment, GDP growth and public attention to inflation.', 'Compare inflation paths across countries against energy/food shocks, exchange rates and fiscal policy; level gaps often reflect tax and weight differences.'],
    limitsZh: ['各国 CPI 篮子权重、房租与医疗口径不同；同比受基期效应影响；商品价格与税制调整会短期扭曲读数；OECD 发布的是经协调的指标，但历史值会随权重与基期更新而修订。'],
    limitsEn: ['CPI basket weights, shelter and health definitions differ by country; YoY is base-dependent; commodity prices and tax changes distort short-term readings; OECD harmonises the series but history is revised with weights and bases.']
  },
  {
    id: 'oecd-long-term-rate', slug: 'irlt', freq: 'monthly', start: '1990-01', match: { FREQ: 'M', MEASURE: 'IRLT', UNIT_MEASURE: 'PA', ACTIVITY: '_Z', ADJUSTMENT: '_Z', TRANSFORMATION: '_Z' },
    aggregates: ['EA20'],
    titleZh: 'OECD 长期国债收益率（10 年期，9 个经济体 + 欧元区，月度，1990–2026）', titleEn: 'OECD long-term government bond yields (10-year, 9 economies + Euro area, monthly, 1990–2026)',
    shortZh: 'OECD 长期利率', shortEn: 'OECD long-term rate', unitZh: '%（年化）', unitEn: '% p.a.', seriesUnitZh: '%', seriesUnitEn: '%',
    measureZh: 'IRLT（长期利率，10 年期政府债券收益率）', measureEn: 'IRLT (long-term interest rate, 10-year government bond yield)',
    methodZh: 'OECD SDMX KEI 数据流 DSD_KEI@DF_KEI 指标 IRLT：UNIT_MEASURE=PA（年化百分比）；REF_AREA=9 个主要经济体 + 欧元区（EA20）；FREQ=M；1990-01 起至最新月；月度原始值保留两位小数，缺失期剔除，不插值。',
    methodEn: 'OECD SDMX KEI dataflow DSD_KEI@DF_KEI measure IRLT: UNIT_MEASURE=PA (percent per annum); 9 major economies + Euro area (EA20); FREQ=M; from 1990-01 to latest month; monthly raw values rounded to 2 decimals, missing periods dropped, no interpolation.',
    readZh: ['长期国债收益率是长期增长、通胀与风险溢价的综合定价；可与短期利率对照观察收益率曲线。', '长端利率上行会提高贴现率，对久期较长的资产估值形成压力（仅机制说明，不是预测）。'],
    readEn: ['Long-term government bond yields price long-run growth, inflation and risk premia; compare with short-term rates to read the curve.', 'Higher long yields raise discount rates and weigh on long-duration assets (mechanism only, not a forecast).'],
    limitsZh: ['各国基准债券期限、流动性与税收处理不同；欧元区以高评级成员国国债为基准；月均是期间加权近似；危机期市场定价可能脱离基本面。'],
    limitsEn: ['Benchmark maturities, liquidity and tax treatment differ; the Euro area benchmark uses high-rated member bonds; monthly figures are period averages; crisis pricing can diverge from fundamentals.']
  },
  {
    id: 'oecd-short-term-rate', slug: 'ir3tib', freq: 'monthly', start: '1990-01', match: { FREQ: 'M', MEASURE: 'IR3TIB', UNIT_MEASURE: 'PA', ACTIVITY: '_Z', ADJUSTMENT: '_Z', TRANSFORMATION: '_Z' },
    aggregates: ['EA20'],
    titleZh: 'OECD 短期利率（3 个月银行间，9 个经济体 + 欧元区，月度，1990–2026）', titleEn: 'OECD short-term interest rates (3-month interbank, 9 economies + Euro area, monthly, 1990–2026)',
    shortZh: 'OECD 短期利率', shortEn: 'OECD short-term rate', unitZh: '%（年化）', unitEn: '% p.a.', seriesUnitZh: '%', seriesUnitEn: '%',
    measureZh: 'IR3TIB（短期利率，3 个月银行间利率）', measureEn: 'IR3TIB (short-term interbank rate, 3-month)',
    methodZh: 'OECD SDMX KEI 数据流 DSD_KEI@DF_KEI 指标 IR3TIB：UNIT_MEASURE=PA（年化百分比）；REF_AREA=9 个主要经济体 + 欧元区（EA20）；FREQ=M；1990-01 起至最新月；月度原始值保留两位小数，缺失期剔除，不插值。',
    methodEn: 'OECD SDMX KEI dataflow DSD_KEI@DF_KEI measure IR3TIB: UNIT_MEASURE=PA (percent per annum); 9 major economies + Euro area (EA20); FREQ=M; from 1990-01 to latest month; monthly raw values rounded to 2 decimals, missing periods dropped, no interpolation.',
    readZh: ['3 个月银行间利率紧贴货币政策操作目标，是观察政策松紧与融资成本的短端读数。', '与长期利率对照可见期限利差的陡峭与倒挂；与实际通胀对照可粗略观察实际利率。'],
    readEn: ['Three-month interbank rates track policy targets closely and are the short-end read on policy stance and funding costs.', 'Compare with long rates for curve steepness or inversion; compare with inflation for a rough real-rate read.'],
    limitsZh: ['不是政策利率本身（存在利差与市场摩擦）；不同国家报价惯例与抵押/无抵押口径不同；月均是期间平均而非月末值；负利率时期需注意零下界。'],
    limitsEn: ['Not the policy rate itself (spreads and frictions remain); quoting conventions and collateralised/uncollateralised bases differ; monthly values are period averages not month-end; sub-zero rates possible.']
  },
  {
    id: 'oecd-leading-indicator', slug: 'cli', freq: 'monthly', start: '1990-01', match: { FREQ: 'M', MEASURE: 'LI', UNIT_MEASURE: 'IX', ACTIVITY: '_T', ADJUSTMENT: 'AA', TRANSFORMATION: '_Z' },
    aggregates: ['G7', 'G20'],
    titleZh: 'OECD 综合领先指标 CLI（9 个经济体 + G7 / G20，月度，1990–2026）', titleEn: 'OECD composite leading indicators CLI (9 economies + G7 / G20, monthly, 1990–2026)',
    shortZh: 'OECD 领先指标 CLI', shortEn: 'OECD CLI', unitZh: '指数（振幅调整，长期均值=100）', unitEn: 'index (amplitude adjusted, long-term average = 100)', seriesUnitZh: '指数', seriesUnitEn: 'index',
    measureZh: 'LI（综合领先指标 CLI，振幅调整）', measureEn: 'LI (composite leading indicator, amplitude adjusted)',
    methodZh: 'OECD SDMX KEI 数据流 DSD_KEI@DF_KEI 指标 LI：UNIT_MEASURE=IX、ADJUSTMENT=AA（振幅调整，长期均值=100）；REF_AREA=9 个主要经济体 + G7 / G20；FREQ=M；1990-01 起至最新月；原始指数值保留两位小数，缺失期剔除，不插值。',
    methodEn: 'OECD SDMX KEI dataflow DSD_KEI@DF_KEI measure LI: UNIT_MEASURE=IX, ADJUSTMENT=AA (amplitude adjusted, long-term average = 100); 9 major economies + G7 / G20; FREQ=M; from 1990-01 to latest month; raw index values rounded to 2 decimals, missing periods dropped, no interpolation.',
    readZh: ['CLI 汇总工业生产、订单、信心、利率与股价等先行信息，围绕 100 波动：高于 100 表示高于长期趋势，下行接近 100 常被视为放缓信号。', '常用作周期拐点的早期提示，可对照 GDP、失业率与工业生产等同步指标。'],
    readEn: ['The CLI bundles leading information such as industrial production, orders, confidence, rates and share prices around 100: above 100 means above long-run trend, and a decline toward 100 is often read as slowing momentum.', 'Use as an early hint on turning points alongside coincident measures such as GDP, unemployment and industrial output.'],
    limitsZh: ['CLI 是统计合成的先行指标，并非预测保证：拐点信号可能出现假阳性；历史值会随新数据与年度重估修订；指数水平只在同一国家的时间序列内有意义，跨国水平比较需注意归一化差异。'],
    limitsEn: ['The CLI is a statistical composite, not a guaranteed forecast: turning-point signals can be false; history is revised with new data and annual re-estimation; index levels are meaningful within a country over time, cross-country levels need care.']
  },
  {
    id: 'oecd-gdp-growth-qoq', slug: 'gdp', freq: 'quarterly', start: '1990-Q1', match: { FREQ: 'Q', MEASURE: 'B1GQ_Q', UNIT_MEASURE: 'GR', ACTIVITY: '_T', ADJUSTMENT: 'Y', TRANSFORMATION: 'G1' },
    aggregates: ['OECD', 'G20', 'EA20'],
    titleZh: 'OECD 实际 GDP 季调环比增速（9 个经济体 + OECD / G20 / 欧元区，季度，1990–2026）', titleEn: 'OECD real GDP growth QoQ (9 economies + OECD / G20 / Euro area, quarterly, 1990–2026)',
    shortZh: 'OECD GDP 环比', shortEn: 'OECD GDP QoQ', unitZh: '%（季调环比）', unitEn: '% (seasonally adjusted QoQ)', seriesUnitZh: '%', seriesUnitEn: '%',
    measureZh: 'B1GQ_Q（实际 GDP 物量，季调环比增长率 G1）', measureEn: 'B1GQ_Q (real GDP volume, period-on-period growth G1)',
    methodZh: 'OECD SDMX KEI 数据流 DSD_KEI@DF_KEI 指标 B1GQ_Q：UNIT_MEASURE=GR、ADJUSTMENT=Y、TRANSFORMATION=G1（季调环比）；REF_AREA=9 个主要经济体 + OECD / G20 / 欧元区（EA20）；FREQ=Q；1990-Q1 起至最新季度；季度观测以季度首日 YYYY-MM-DD 记录，原始值保留两位小数，不插值、不年化。',
    methodEn: 'OECD SDMX KEI dataflow DSD_KEI@DF_KEI measure B1GQ_Q: UNIT_MEASURE=GR, ADJUSTMENT=Y, TRANSFORMATION=G1 (QoQ growth, seasonally adjusted); 9 major economies + OECD / G20 / Euro area (EA20); FREQ=Q; from 1990-Q1 to latest quarter; quarterly observations dated at quarter start YYYY-MM-DD; raw values rounded to 2 decimals, no interpolation or annualisation.',
    readZh: ['季调环比增速是观察短期增长动能最直接的季度读数；可与 CLI、失业率、CPI 与政策利率对照。', '单季读数波动大，连续两到三个季度的方向往往比单季更可靠（同时注意技术性衰退的常见定义）。'],
    readEn: ['Seasonally adjusted QoQ growth is the most direct quarterly read on momentum; pair with the CLI, unemployment, CPI and policy rates.', 'Single quarters are volatile; two to three consecutive quarters often carry more signal than one (noting common technical-recession definitions).'],
    limitsZh: ['季度 GDP 会随初步估算、年度基准与季调因子反复修订；季环比受季调方法影响，不同国家修订幅度不同；OECD 汇总（OECD/G20/EA20）为成员加权合成而非简单相加；本快照不年化、不折算同比。'],
    limitsEn: ['Quarterly GDP is revised repeatedly with preliminary estimates, benchmarks and seasonal factors; QoQ depends on seasonal adjustment and revisions vary by country; OECD/G20/EA20 aggregates are weighted composites not simple sums; this snapshot does not annualise or convert to YoY.']
  }
];

const indicators = [];
for (const d of defs) {
  const areas = [...COUNTRIES.map((c) => c[0]), ...d.aggregates];
  const key = `${areas.join('+')}.${Object.values(d.match).join('.')}`;
  const url = `${BASE}/${key}?startPeriod=${d.start}&format=csvfile`;
  console.log('OECD query', d.slug, 'areas', areas.length, 'key', key);
  const buf = await fetchBuf(url);
  if (!/DATAFLOW,REF_AREA/.test(buf.toString('utf8').slice(0, 200))) throw new Error(`OECD ${d.slug}: unexpected response (${buf.length} bytes)`);
  const parsed = parseCsv(buf, d.match);
  const series = [];
  const byArea = new Map(COUNTRIES.map(([code, zh, en]) => [code, { key: code.toLowerCase(), nameZh: zh, nameEn: en }]));
  for (const ag of d.aggregates) { const [k, zh, en] = AGG[ag]; byArea.set(ag, { key: k, nameZh: zh, nameEn: en }); }
  for (const area of areas) {
    const pts = parsed.get(area);
    if (!pts || !pts.length) { console.log('OECD', d.slug, area, 'EMPTY'); continue; }
    const s = byArea.get(area);
    series.push({ key: s.key, nameZh: s.nameZh, nameEn: s.nameEn, unitZh: d.seriesUnitZh, unitEn: d.seriesUnitEn, points: pts });
  }
  if (series.length < 9) throw new Error(`OECD ${d.slug}: too few series (${series.length})`);
  const totalPts = series.reduce((a, s) => a + s.points.length, 0);
  const lastDates = series.map((s) => s.points.at(-1)[0]).sort();
  console.log('OECD', d.slug, 'series', series.length, 'points', totalPts, 'firstStart', series.map((s) => s.points[0][0]).sort()[0], 'latest', lastDates.at(-1), 'sample', series[0].key, series[0].points.at(-1));
  const rawName = `oecd-kei-${d.slug}.csv`;
  fs.writeFileSync(path.join(RAW, rawName), buf);
  indicators.push({
    id: d.id, group: 'economy', frequency: d.freq, chartType: 'line-area',
    titleZh: d.titleZh, titleEn: d.titleEn, shortZh: d.shortZh, shortEn: d.shortEn,
    unitZh: d.unitZh, unitEn: d.unitEn,
    sourceZh: `OECD — Key Short-term Economic Indicators（SDMX：OECD.SDD.STES / DSD_KEI@DF_KEI v4.0，${d.measureZh}）`,
    sourceEn: `OECD — Key Short-term Economic Indicators (SDMX: OECD.SDD.STES / DSD_KEI@DF_KEI v4.0, ${d.measureEn})`,
    sourceUrl: 'https://sdmx.oecd.org/public/rest/data/OECD.SDD.STES,DSD_KEI@DF_KEI,4.0/',
    licenseZh: 'OECD Terms and Conditions（数据条款）：可将数据提取、下载、复制、改编、打印、分发、分享与嵌入，包括商业用途，但须按 OECD 指定格式署名并注明访问日期（OECD (year), dataset name, data source, DOI or URL (accessed on date)）；不得暗示 OECD 背书。本站为非商业免费发布。',
    licenseEn: 'OECD Terms and Conditions (Data): data may be extracted, downloaded, copied, adapted, printed, distributed, shared and embedded for any purpose, including commercial use, provided appropriate credit is given in the OECD citation format with access date (OECD (year), dataset name, data source, DOI or URL (accessed on date)); no implication of OECD endorsement. This site is non-commercial.',
    methodZh: d.methodZh, methodEn: d.methodEn,
    readZh: d.readZh, readEn: d.readEn, limitsZh: d.limitsZh, limitsEn: d.limitsEn,
    series, sourceId: 'oecd-sdmx', code: `OECD/SDMX/OECD.SDD.STES/DSD_KEI@DF_KEI/${d.slug.toUpperCase()}`,
    rawFile: `data/raw/${DATE}/${rawName}`, rawSha256: sha256(buf)
  });
}

const snapPath = path.join(ROOT, 'data', 'snapshots', DATE, 'indicators.json');
const snap = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
const newIds = new Set(indicators.map((x) => x.id));
snap.indicators = [...snap.indicators.filter((x) => !newIds.has(x.id)), ...indicators];
snap.retrievedAt = new Date().toISOString();
if (!/R80 OECD/.test(snap.source || '')) snap.source = `${snap.source}; R80 OECD SDMX KEI (unemployment, CPI YoY, long/short rates, CLI, GDP QoQ)`;
fs.writeFileSync(snapPath, JSON.stringify(snap, null, 2) + '\n', 'utf8');
console.log(`WROTE ${indicators.length} R80 OECD indicators; snapshot total ${snap.indicators.length}`);