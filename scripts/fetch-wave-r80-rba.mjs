// R80 / Wave B (2026-12-30): Reserve Bank of Australia (RBA) tables via the DBnomics RBA provider.
// Official RBA pages were reachable on 2026-12-30: https://www.rba.gov.au/copyright/ HTTP 200 (licence verified) and
// https://www.rba.gov.au/statistics/tables/ HTTP 200. Data is pulled from DBnomics RBA (indexed 2026-12-01..12-30)
// because it provides stable machine-readable series codes; RBA tables F1.1, G1 and H5 are the underlying tables.
// Licence: Copyright and Disclaimer Notice (RBA, 2001–2026): RBA material CC BY 4.0, with special conditions for the
// Cash Rate and Financial Data — personal or commercial use permitted with attribution “Source: Reserve Bank of
// Australia [year]” / “Source: RBA [year]”, no implication of RBA endorsement, no misrepresentation, no undisclosed
// fees; ABS-sourced data (CPI, Labour Force) remains Commonwealth of Australia copyright and is subject to ABS terms.
// DBnomics RBA series contain end-of-period dates plus trailing “NA” placeholders for future periods; those are skipped
// (values untouched, no interpolation) and periods are mapped to month / quarter-start date.
// Run: node scripts/fetch-wave-r80-rba.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2026-12-30';
const RAW = path.join(ROOT, 'data', 'raw', DATE);
const PROXY = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '';
const UA = 'Mozilla/5.0 (51invest Data Observatory; research@51invest.com)';
const CURL = process.platform === 'win32' ? 'curl.exe' : 'curl';
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const BASE = 'https://api.db.nomics.world/v22/series/RBA';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url, tries = 4) {
  if (PROXY) return JSON.parse(execFileSync(CURL, ['-L', '-s', '--fail', '--compressed', '--max-time', '120', '-A', UA, '-x', PROXY, url], { maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8'));
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(90000), redirect: 'follow' });
      if (r.status === 429) throw new Error('HTTP 429 rate limited');
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json();
      if (j.error === 'rate_limited') throw new Error('rate_limited');
      return j;
    } catch (e) { last = e; await sleep(12000 * (i + 1)); }
  }
  return JSON.parse(execFileSync(CURL, ['-L', '-s', '--fail', '--compressed', '--max-time', '120', '-A', UA, url], { maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8'));
}

function periodToDate(p, kind) {
  const m = /^(\d{4})-(\d{2})/.exec(p);
  if (!m) throw new Error(`unexpected RBA period: ${p}`);
  if (kind === 'monthly') return `${m[1]}-${m[2]}`;
  if (kind === 'quarterly') {
    const month = Number(m[2]);
    const qStart = { 3: '01', 6: '04', 9: '07', 12: '10' }[month];
    if (!qStart) throw new Error(`unexpected quarter-end month in ${p}`);
    return `${m[1]}-${qStart}-01`;
  }
  throw new Error(`unknown kind ${kind}`);
}

const defs = [
  {
    id: 'rba-cash-rate', dataset: 'F1.1', rawName: 'rba-f11-money-market.json', frequency: 'monthly', chartType: 'line-area',
    codes: [['target', 'FIRMMCRT', '现金利率目标', 'Cash Rate Target'], ['interbank', 'FIRMMCRI', '银行间隔夜现金利率', 'Interbank Overnight Cash Rate']],
    titleZh: '澳大利亚现金利率：央行目标与银行间隔夜现金利率（月度，1976/1990–2026，%）',
    titleEn: 'Australia cash rate: RBA Cash Rate Target and Interbank Overnight Cash Rate (monthly, 1976/1990–2026, %)',
    shortZh: '澳大利亚现金利率', shortEn: 'Australia cash rate', unitZh: '%（年率，月度）', unitEn: '% per annum (monthly)',
    sourceZh: 'Reserve Bank of Australia — 表 F1.1 Interest Rates and Yields: Money Market（经 DBnomics RBA 镜像获取）',
    sourceEn: 'Reserve Bank of Australia — Table F1.1 Interest Rates and Yields: Money Market (via DBnomics RBA mirror)',
    sourceUrl: 'https://www.rba.gov.au/statistics/tables/',
    methodZh: '经 DBnomics RBA 数据集 F1.1（RBA 表 F1.1 Interest Rates and Yields: Money Market，月度）单系列端点获取 FIRMMCRT（Cash Rate Target）与 FIRMMCRI（Interbank Overnight Cash Rate）；周期为月末日期，统一转为 YYYY-MM，剔除 API 尾部未来月份占位值 NA（不插值、不改值）；目标利率有效 1990-08 至 2026-11（436 点），隔夜现金利率有效 1976-05 至 2026-11（607 点，原值如 6.6446741）；DBnomics 索引 2026-12-01。',
    methodEn: 'Retrieved via DBnomics RBA dataset F1.1 (RBA Table F1.1 Interest Rates and Yields: Money Market, monthly) single-series endpoints FIRMMCRT (Cash Rate Target) and FIRMMCRI (Interbank Overnight Cash Rate); end-of-month periods mapped to YYYY-MM and trailing future “NA” placeholders dropped (no interpolation, values untouched): target valid 1990-08 to 2026-11 (436 points), interbank overnight 1976-05 to 2026-11 (607 points, raw decimals kept); DBnomics indexed 2026-12-01.',
    readZh: ['澳大利亚现金利率目标与银行间隔夜现金利率是澳洲货币政策的核心价格信号；两者月度并列可看政策利率调整与货币市场实际成交利率的贴合程度。', '与澳大利亚 CPI、失业率、实际 GDP 以及 OECD/新西兰等同类央行利率对照，观察通胀目标制下的政策周期与加息/降息传导。'],
    readEn: ['The RBA Cash Rate Target and the interbank overnight cash rate are the core price signals of Australian monetary policy; comparing them monthly shows how closely market cash trades to the policy target.', 'Pair with Australian CPI, unemployment, real GDP and peer central-bank rates (OECD/NZ) to study inflation-targeting cycles and pass-through.'],
    limitsZh: ['RBA 现金利率条款允许个人或商业使用，但须按“Source: Reserve Bank of Australia [year] / Source: RBA [year]”署名，不得暗示 RBA 认可，不得误导来源，不得在未告知免费来源的情况下向客户收费；本指标为月度表（F1.1）口径而非日度表 F1，月度值与政策宣布日的具体调整日可能不完全对应；F1.1 中目标利率在镜像里仅自 1990-08 起有效（更早历史在月度表为 NA，未用其他来源补造）；原始小数未四舍五入；不派生实际利率或与其他利率的利差。'],
    limitsEn: ['RBA cash-rate terms permit personal or commercial use with “Source: Reserve Bank of Australia [year] / Source: RBA [year]” attribution, no implied endorsement, no misrepresentation, and no customer fees without disclosing the free source; this indicator uses the monthly F1.1 table (not the daily F1 table), so monthly values may not match the exact announcement date of each change; in the mirror the target is only valid from 1990-08 (earlier monthly values are NA and were not back-filled from other sources); raw decimals are untouched; no real-rate or spread derivation.']
  },
  {
    id: 'rba-cpi', dataset: 'G1', rawName: 'rba-g1-consumer-price-inflation.json', frequency: 'quarterly', chartType: 'line-area',
    codes: [['index', 'GCPIAG', 'CPI 指数（2025 年 9 月=100）', 'Consumer price index (Sep 2025=100)'], ['yoy', 'GCPIAGYP', 'CPI 同比', 'Year-ended inflation'], ['quarterly-sa', 'GCPIAGSAQP', 'CPI 季率（季调）', 'Quarterly inflation (SA)'], ['trimmed-mean-yoy', 'GCPIOCPMTMYP', '截尾均值同比（不含利息与税项变动）', 'Year-ended trimmed mean inflation (excl. interest charges and tax changes)']],
    titleZh: '澳大利亚 CPI 通胀：指数、同比、季调季率与截尾均值同比（季度，1922–2026）',
    titleEn: 'Australia CPI inflation: index, YoY, quarterly SA rate and trimmed-mean YoY (quarterly, 1922–2026)',
    shortZh: '澳大利亚 CPI 通胀', shortEn: 'Australia CPI inflation', unitZh: '指数（2025 年 9 月=100）/ %（同比、季率）', unitEn: 'index (Sep 2025=100) / % (YoY, quarterly)',
    sourceZh: 'Reserve Bank of Australia — 表 G1 Consumer Price Inflation（ABS CPI 数据；经 DBnomics RBA 镜像获取）',
    sourceEn: 'Reserve Bank of Australia — Table G1 Consumer Price Inflation (ABS CPI data; via DBnomics RBA mirror)',
    sourceUrl: 'https://www.rba.gov.au/statistics/tables/',
    methodZh: '经 DBnomics RBA 数据集 G1（RBA 表 G1 Consumer Price Inflation，季度）单系列端点获取 GCPIAG（CPI 指数，2025 年 9 月=100）、GCPIAGYP（同比）、GCPIAGSAQP（季调季率）、GCPIOCPMTMYP（截尾均值同比，不含利息费用与税项变动）；周期为季末日期，统一转为该季首月 1 日（YYYY-MM-01），剔除尾部 NA；有效区间：指数 1922-Q2 至 2026-Q3（418 点）、同比 1923-Q2 至 2026-Q3（414 点）、季调季率 1982-Q2 至 2026-Q3（178 点）、截尾均值同比 1983-Q1 至 2026-Q3（175 点）；数值未修改、不插值；DBnomics 索引 2026-10-30。',
    methodEn: 'Retrieved via DBnomics RBA dataset G1 (RBA Table G1 Consumer Price Inflation, quarterly) single-series endpoints: GCPIAG index (Sep 2025=100), GCPIAGYP YoY, GCPIAGSAQP quarterly SA inflation, GCPIOCPMTMYP trimmed-mean YoY excluding interest charges and tax changes; quarter-end periods mapped to the first day of the quarter’s first month (YYYY-MM-01), trailing NA dropped; valid: index 1922-Q2 to 2026-Q3 (418 points), YoY 1923-Q2 to 2026-Q3 (414), quarterly SA 1982-Q2 to 2026-Q3 (178), trimmed-mean YoY 1983-Q1 to 2026-Q3 (175); values unmodified, no interpolation; DBnomics indexed 2026-10-30.',
    readZh: ['CPI 同比是澳大利亚通胀目标（2–3% 区间）的主读数，截尾均值同比是 RBA 偏好的核心通胀指标，季调季率用于看最新季度动能。', '与现金利率、失业率、OECD CPI 与 GDP 对照，观察澳大利亚通胀—利率—就业三角。'],
    readEn: ['CPI YoY is Australia’s headline inflation gauge against the 2–3% target band; trimmed-mean YoY is the RBA’s preferred core measure and the quarterly SA rate shows latest-quarter momentum.', 'Pair with the cash rate, unemployment, OECD CPI and GDP to study Australia’s inflation–rate–employment triangle.'],
    limitsZh: ['RBA 表 G1 的 CPI 来自 ABS（澳大利亚统计局），RBA 版权声明明确 ABS 数据的版权属澳大利亚联邦并适用 ABS 使用条款；本站按 DBnomics RBA 镜像取得，未改动数值；指数基准为 2025 年 9 月=100，历史水平已按新基期链式重算，不能与旧基期名义值直接比较；季调季率与截尾均值同比分别仅自 1982-Q2、1983-Q1 起；季度数据会随 ABS 季度 CPI 发布与修订更新。'],
    limitsEn: ['CPI in RBA Table G1 comes from the ABS (Australian Bureau of Statistics); the RBA notice states ABS data remains Commonwealth of Australia copyright under ABS terms; retrieved via the DBnomics RBA mirror with values unmodified; the index is referenced to Sep 2025=100 and history is chain-linked to that base, so levels are not comparable with older-base nominal values; quarterly SA inflation and trimmed-mean YoY start only in 1982-Q2 and 1983-Q1; quarterly data update with ABS CPI releases and revisions.']
  },
  {
    id: 'rba-unemployment', dataset: 'H5', rawName: 'rba-h5-labour-force.json', frequency: 'monthly', chartType: 'line-area',
    codes: [['unemployment-rate', 'GLFSURSA', '失业率（季调）', 'Unemployment rate (SA)'], ['unemployment-trend', 'GLFSURTR', '失业率趋势', 'Unemployment rate trend'], ['participation', 'GLFSPRSA', '参与率（季调）', 'Participation rate (SA)'], ['employment', 'GLFSEPTSA', '就业人数（季调）', 'Employment (SA)']],
    titleZh: '澳大利亚劳动力市场：失业率、趋势失业率、参与率与就业人数（月度，1978–2026）',
    titleEn: 'Australia labour market: unemployment rate, trend unemployment, participation rate and employment (monthly, 1978–2026)',
    shortZh: '澳大利亚失业率与就业', shortEn: 'Australia unemployment & employment', unitZh: '%（失业率、参与率）；千人（就业人数）', unitEn: '% (unemployment, participation); thousand persons (employment)',
    sourceZh: 'Reserve Bank of Australia — 表 H5 Labour Force（ABS 劳动力调查数据；经 DBnomics RBA 镜像获取）',
    sourceEn: 'Reserve Bank of Australia — Table H5 Labour Force (ABS Labour Force Survey data; via DBnomics RBA mirror)',
    sourceUrl: 'https://www.rba.gov.au/statistics/tables/',
    methodZh: '经 DBnomics RBA 数据集 H5（RBA 表 H5 Labour Force，月度）单系列端点获取 GLFSURSA（失业率，季调）、GLFSURTR（失业率趋势）、GLFSPRSA（参与率，季调）、GLFSEPTSA（就业人数，季调）；周期为月末日期，统一转为 YYYY-MM，剔除尾部 NA；各系列有效 1978-02 至 2026-10（585 点）；失业率/参与率为 %，就业为千人，原始小数未修改、不插值；DBnomics 索引 2026-12-18。',
    methodEn: 'Retrieved via DBnomics RBA dataset H5 (RBA Table H5 Labour Force, monthly) single-series endpoints: GLFSURSA unemployment rate (SA), GLFSURTR unemployment rate trend, GLFSPRSA participation rate (SA), GLFSEPTSA employment (SA); end-of-month periods mapped to YYYY-MM, trailing NA dropped; each series valid 1978-02 to 2026-10 (585 points); % for rates and thousand persons for employment, raw decimals untouched, no interpolation; DBnomics indexed 2026-12-18.',
    readZh: ['失业率（季调）与 RBA 趋势失业率反映劳动力市场松紧；参与率与就业人数配合判断失业率下降来自就业增长还是劳动力退出。', '与现金利率、CPI、澳大利亚 GDP 及 OECD 失业率对照，观察 RBA 充分就业与通胀双重使命下的政策取舍。'],
    readEn: ['The unemployment rate (SA) and the RBA trend measure show labour-market tightness; participation and employment help tell whether a falling unemployment rate comes from job growth or labour-force exit.', 'Pair with the cash rate, CPI, Australian GDP and OECD unemployment rates to study the RBA’s dual mandate trade-off between full employment and inflation.'],
    limitsZh: ['RBA 表 H5 的劳动力数据来自 ABS 劳动力调查，ABS 数据版权属澳大利亚联邦并适用 ABS 条款；本站按 DBnomics RBA 镜像取得，未改动数值；原始数据为未四舍五入小数（如失业率 4.8648326）已原样保留；失业率与参与率经季调，趋势值由 RBA 平滑，不能与ABS原始趋势口径混用；镜像最新到 2026-10，后续月份以 API 更新为准。'],
    limitsEn: ['Labour data in RBA Table H5 come from the ABS Labour Force Survey; ABS data remains Commonwealth of Australia copyright under ABS terms; retrieved via the DBnomics RBA mirror, values unmodified; untouched raw decimals (e.g., unemployment 4.8648326) are kept; unemployment and participation are seasonally adjusted and the trend series is smoothed by the RBA, so do not mix with ABS trend definitions; the mirror ends at 2026-10 pending API updates.']
  }
];

const indicators = [];
for (const d of defs) {
  const rawRecords = [];
  const series = [];
  const indexedAts = new Set();
  for (const [key, code, nameZh, nameEn] of d.codes) {
    const url = `${BASE}/${d.dataset}/${code}?observations=1`;
    const j = await fetchJson(url);
    const doc = j.series?.docs?.[0];
    if (!doc) throw new Error(`RBA ${d.dataset}/${code}: no doc (${JSON.stringify(j).slice(0, 200)})`);
    indexedAts.add(doc.indexed_at || '');
    const dates = doc.period || []; const vals = doc.value || [];
    if (dates.length !== vals.length) throw new Error(`RBA ${d.dataset}/${code}: period/value length mismatch`);
    let skipped = 0;
    const points = [];
    for (let i = 0; i < dates.length; i++) {
      const v = vals[i];
      if (v === null || v === undefined || v === 'NA' || !Number.isFinite(Number(v))) { skipped++; continue; }
      points.push([periodToDate(dates[i], d.frequency), Number(v)]);
    }
    points.sort((a, b) => a[0].localeCompare(b[0]));
    if (!points.length) throw new Error(`RBA ${d.dataset}/${code}: no numeric observations`);
    console.log(`  ${d.dataset}/${code} ${key}: ${points.length} pts (${skipped} NA skipped), ${points[0][0]} → ${points.at(-1)[0]}, first ${points[0][1]}, last ${points.at(-1)[1]}`);
    rawRecords.push({ requestUrl: url, response: j });
    series.push({ key, nameZh, nameEn, points });
    await sleep(2300);
  }
  const rawObj = {
    provider: 'RBA', retrievedAt: new Date().toISOString(),
    note: 'Faithful concatenation of DBnomics v22 single-series API responses (one per series); raw values untouched incl. NA placeholders. DBnomics RBA mirror used; RBA copyright page and statistics tables page were reachable (HTTP 200) on 2026-12-30.',
    dataset: { code: d.dataset }, records: rawRecords
  };
  const rawBuf = Buffer.from(JSON.stringify(rawObj, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(RAW, d.rawName), rawBuf);
  indicators.push({
    id: d.id, group: 'economy', frequency: d.frequency, chartType: d.chartType,
    titleZh: d.titleZh, titleEn: d.titleEn, shortZh: d.shortZh, shortEn: d.shortEn,
    unitZh: d.unitZh, unitEn: d.unitEn,
    sourceZh: d.sourceZh, sourceEn: d.sourceEn, sourceUrl: d.sourceUrl,
    licenseZh: 'Reserve Bank of Australia Copyright and Disclaimer Notice（2001–2026）：除 Excluded Material/Third Party Material 外的 RBA 材料适用 CC BY 4.0；现金利率与金融数据另有特别条款，允许个人或商业使用、复制、发布与再分发，须按“Source: Reserve Bank of Australia [year]”或“Source: RBA [year]”署名，不得暗示 RBA 认可，不得误导来源，不得在未告知 RBA 官网免费发布的情况下向客户收费；ABS 来源数据（CPI、劳动力调查）版权属澳大利亚联邦并适用 ABS 条款。本站经 DBnomics RBA 镜像获取，数值未改动，仅作非误导性展示并署名 RBA。',
    licenseEn: 'Reserve Bank of Australia Copyright and Disclaimer Notice (2001–2026): RBA Material other than Excluded/Third Party Material is under CC BY 4.0; the Cash Rate and Financial Data have special conditions permitting personal or commercial use, reproduction, publication and communication with attribution “Source: Reserve Bank of Australia [year]” or “Source: RBA [year]”, no implied RBA endorsement, no misrepresentation, and no customer fees without disclosing that the RBA publishes the data free on its website; ABS-sourced data (CPI, Labour Force) remains Commonwealth of Australia copyright under ABS terms. Retrieved via the DBnomics RBA mirror, values unmodified, non-misleading display with RBA attribution.',
    methodZh: d.methodZh, methodEn: d.methodEn, readZh: d.readZh, readEn: d.readEn, limitsZh: d.limitsZh, limitsEn: d.limitsEn,
    series, sourceId: 'rba', code: `RBA/${d.dataset} (${d.codes.map((c) => c[1]).join(' + ')})`,
    rawFile: `data/raw/${DATE}/${d.rawName}`, rawSha256: sha256(rawBuf),
    lastUpdated: [...indexedAts].filter(Boolean)[0] || ''
  });
}

const snapPath = path.join(ROOT, 'data', 'snapshots', DATE, 'indicators.json');
const snap = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
const newIds = new Set(indicators.map((x) => x.id));
snap.indicators = [...snap.indicators.filter((x) => !newIds.has(x.id)), ...indicators];
snap.retrievedAt = new Date().toISOString();
if (!/R80 RBA/.test(snap.source || '')) snap.source = `${snap.source}; R80 RBA monthly cash rate, CPI inflation, labour force via DBnomics RBA`;
fs.writeFileSync(snapPath, JSON.stringify(snap, null, 2) + '\n', 'utf8');
console.log(`WROTE ${indicators.length} R80 RBA indicators; snapshot total ${snap.indicators.length}`);