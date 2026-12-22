// Fetch the 8 real indicators used by the charts-site sample prototype.
// Sources: Tencent public daily K endpoint, FRED CSV (no key), Alternative.me public API.
// Output: data/raw/<date>/* + data/snapshots/<date>/sample-indicators.json
// Run: node scripts/fetch-sample-data.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SNAPSHOT_DATE = '2026-12-22';
const RAW_DIR = path.join(ROOT, 'data', 'raw', SNAPSHOT_DATE);
const SNAP_DIR = path.join(ROOT, 'data', 'snapshots', SNAPSHOT_DATE);
fs.mkdirSync(RAW_DIR, { recursive: true });
fs.mkdirSync(SNAP_DIR, { recursive: true });

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

async function fetchText(url, { retries = 3, headers = {} } = {}) {
  let lastErr;
  for (let i = 1; i <= retries; i++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': UA, Accept: '*/*', ...headers },
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (!text || text.length < 20) throw new Error('empty body');
      return text;
    } catch (e) {
      lastErr = e;
      if (i < retries) await new Promise((r) => setTimeout(r, 1200 * i));
    }
  }
  throw new Error(`fetch failed ${url}: ${lastErr?.message}`);
}

function parseFredCsv(csv) {
  const lines = csv.trim().split(/\r?\n/);
  const out = [];
  for (let i = 1; i < lines.length; i++) {
    const [date, raw] = lines[i].split(',');
    if (!date || raw == null) continue;
    const v = Number(raw);
    if (!Number.isFinite(v)) continue; // FRED uses "." for missing
    out.push([date, v]);
  }
  return out;
}

function tailByDays(points, days) {
  if (!points.length) return points;
  const last = new Date(points.at(-1)[0] + 'T00:00:00Z').getTime();
  const cutoff = last - days * 86400000;
  return points.filter(([d]) => new Date(d + 'T00:00:00Z').getTime() >= cutoff);
}

function firstDayOfMonth(d) { return d.slice(0, 7) + '-01'; }

const retrievedAt = new Date().toISOString();
console.log('snapshot date', SNAPSHOT_DATE, 'retrievedAt', retrievedAt);

// ---------- 1. Tencent K-line: Shanghai Composite ----------
const tencentUrl = 'https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param=sh000001,day,,,260,qfq';
const tencentRaw = await fetchText(tencentUrl);
fs.writeFileSync(path.join(RAW_DIR, 'tencent-sh000001-day.json'), tencentRaw);
const tJson = JSON.parse(tencentRaw);
const tRows = tJson?.data?.sh000001?.day || tJson?.data?.sh000001?.qfqday || [];
if (!tRows.length) throw new Error('Tencent kline empty');
const sseCloses = [];
const sseVolume = [];
for (const r of tRows) {
  const [date, open, close, high, low, volume] = r;
  const c = Number(close);
  const v = Number(volume);
  if (!date || !Number.isFinite(c)) continue;
  sseCloses.push([date, c]);
  sseVolume.push([date, Number.isFinite(v) ? Math.round((v / 1e8) * 10000) / 10000 : null]);
}
// MA20 on closes
const sseMa20 = [];
for (let i = 0; i < sseCloses.length; i++) {
  if (i < 19) { sseMa20.push([sseCloses[i][0], null]); continue; }
  let sum = 0;
  for (let k = i - 19; k <= i; k++) sum += sseCloses[k][1];
  sseMa20.push([sseCloses[i][0], Math.round((sum / 20) * 100) / 100]);
}
console.log('tencent rows', sseCloses.length, sseCloses[0], sseCloses.at(-1));

// ---------- 2. FRED CSV series ----------
const fredSeries = {
  T10Y2Y: { file: 'fred-T10Y2Y.csv', windowDays: 365 * 5 },
  VIXCLS: { file: 'fred-VIXCLS.csv', windowDays: 365 * 5 },
  ICSA: { file: 'fred-ICSA.csv', windowDays: 365 * 5 },
  MORTGAGE30US: { file: 'fred-MORTGAGE30US.csv', windowDays: 365 * 5 },
  DEXCHUS: { file: 'fred-DEXCHUS.csv', windowDays: 365 * 3 },
  PCOPPUSDM: { file: 'fred-PCOPPUSDM.csv', windowDays: 0 },
  POILBREUSDM: { file: 'fred-POILBREUSDM.csv', windowDays: 0 },
};
const fred = {};
for (const [id, cfg] of Object.entries(fredSeries)) {
  const url = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}`;
  const csv = await fetchText(url);
  fs.writeFileSync(path.join(RAW_DIR, cfg.file), csv);
  const pts = parseFredCsv(csv);
  if (!pts.length) throw new Error(`FRED ${id} empty`);
  fred[id] = cfg.windowDays ? tailByDays(pts, cfg.windowDays) : pts;
  console.log('fred', id, 'rows', fred[id].length, fred[id][0], fred[id].at(-1));
}

// ICSA 4-week moving average
const icsaMa4 = [];
for (let i = 0; i < fred.ICSA.length; i++) {
  if (i < 3) { icsaMa4.push([fred.ICSA[i][0], null]); continue; }
  const avg = (fred.ICSA[i][1] + fred.ICSA[i - 1][1] + fred.ICSA[i - 2][1] + fred.ICSA[i - 3][1]) / 4;
  icsaMa4.push([fred.ICSA[i][0], Math.round(avg)]);
}

// Copper / Brent ratio (monthly, same month)
const oilMap = new Map(fred.POILBREUSDM.map(([d, v]) => [firstDayOfMonth(d), v]));
const copperOil = [], copperPts = [], oilPts = [];
for (const [d, cu] of fred.PCOPPUSDM) {
  const m = firstDayOfMonth(d);
  const oil = oilMap.get(m);
  if (!Number.isFinite(oil) || oil <= 0) continue;
  copperOil.push([d, Math.round((cu / oil) * 100) / 100]);
  copperPts.push([d, Math.round(cu * 100) / 100]);
  oilPts.push([d, Math.round(oil * 100) / 100]);
}
console.log('copper-oil', copperOil.length, copperOil[0], copperOil.at(-1));

// ---------- 3. Alternative.me Fear & Greed ----------
const fngUrl = 'https://api.alternative.me/fng/?limit=0&format=json';
const fngRaw = await fetchText(fngUrl);
fs.writeFileSync(path.join(RAW_DIR, 'alternative-fng.json'), fngRaw);
const fngJson = JSON.parse(fngRaw);
const fngAll = (fngJson?.data || [])
  .map((x) => {
    const d = new Date(Number(x.timestamp) * 1000);
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
    return { date, value: Number(x.value), cls: x.value_classification };
  })
  .filter((x) => Number.isFinite(x.value))
  .sort((a, b) => a.date.localeCompare(b.date));
if (fngAll.length < 365) throw new Error('FNG short');
const fng365 = fngAll.slice(-365).map((x) => [x.date, x.value]);
console.log('fng rows', fngAll.length, 'latest', fngAll.at(-1), 'window', fng365[0], fng365.at(-1));

// ---------- Build normalized snapshot ----------
const indicators = [
  {
    id: 'sse-composite',
    group: 'market',
    titleZh: '上证指数与成交量',
    titleEn: 'Shanghai Composite & volume',
    shortZh: 'A 股最常用的市场温度计：价格和成交量一起看，才知道涨跌有没有人跟。',
    shortEn: 'The most-watched A-share thermometer: price and volume together show whether a move has participation.',
    unitZh: '点 / 亿手',
    unitEn: 'index points / 100m lots',
    frequency: 'daily',
    sourceZh: '腾讯财经公开日 K 接口（原始行情：上海证券交易所）',
    sourceEn: 'Tencent Finance public daily K-line endpoint (underlying quotes: Shanghai Stock Exchange)',
    sourceUrl: 'https://gu.qq.com/sh000001/gp',
    licenseZh: '公开网页行情接口，仅用于指标展示与评论，不批量再分发；原始行情归交易所与数据提供方。',
    licenseEn: 'Public web quote endpoint used for indicator display only, no bulk redistribution; underlying quotes belong to the exchange and data provider.',
    methodZh: '日收盘价取腾讯日 K 接口；成交量按接口返回的“手”换算为亿手；MA20 为最近 20 个交易日收盘均值，前 19 个交易日留空。',
    methodEn: 'Daily close from Tencent’s daily K endpoint; volume converted from lots to 100m lots; MA20 is the 20-trading-day average of closes, blank for the first 19 days.',
    readZh: [
      '先把指数当成“大公司温度计”：它由权重股主导，指数涨不等于多数股票涨。',
      '价格和成交量要一起读：上涨放量说明分歧加大且有资金参与，缩量上涨则要多一分怀疑。',
      'MA20 只用来滤掉单日噪声，站上或跌破均线是状态描述，不是买卖信号。',
    ],
    readEn: [
      'Treat the index as a large-cap thermometer: it is weight-driven, so an up day does not mean most stocks rose.',
      'Read price with volume: rising volume on gains means more disagreement and participation; thin-volume gains deserve more doubt.',
      'MA20 only filters single-day noise. Above or below it is a state description, not a trading signal.',
    ],
    limitsZh: [
      '指数不能代表中小盘和多数个股的体感，最好配合涨跌家数一起看。',
      '不同数据源的成交量单位不同，不能与成交金额直接混用。',
    ],
    limitsEn: [
      'The index does not represent small caps or the median stock; pair it with advance/decline breadth.',
      'Volume units differ across providers and must not be mixed with turnover value.',
    ],
    chartType: 'line-volume',
    series: [
      { key: 'close', nameZh: '上证指数', nameEn: 'SSE Composite', unitZh: '点', unitEn: 'points', points: sseCloses },
      { key: 'ma20', nameZh: 'MA20', nameEn: 'MA20', unitZh: '点', unitEn: 'points', points: sseMa20 },
      { key: 'volume', nameZh: '成交量', nameEn: 'Volume', unitZh: '亿手', unitEn: '100m lots', points: sseVolume },
    ],
  },
  {
    id: 'fear-greed',
    group: 'market',
    titleZh: '加密恐惧与贪婪指数',
    titleEn: 'Crypto Fear & Greed Index',
    shortZh: '把波动、动量、社媒热度等分项合成 0—100 的情绪读数；极度恐惧常被当作反向情绪的观察窗。',
    shortEn: 'A 0–100 sentiment composite of volatility, momentum, social heat and more; extreme fear is watched as a contrarian window.',
    unitZh: '0—100',
    unitEn: '0–100',
    frequency: 'daily',
    sourceZh: 'Alternative.me 公开 API',
    sourceEn: 'Alternative.me public API',
    sourceUrl: 'https://alternative.me/crypto/fear-and-greed-index/',
    licenseZh: 'Alternative.me 公开接口数据，署名引用，仅作展示。',
    licenseEn: 'Alternative.me public API data, cited with attribution, display only.',
    methodZh: '直接采用 Alternative.me 每个自然日发布的指数值与分类，不自行改算；缺失日期在日历中留灰。',
    methodEn: 'Uses Alternative.me’s daily index value and classification as published; no recomputation; missing dates stay grey in the calendar.',
    readZh: [
      '0—24 极度恐惧，25—49 恐惧，50—74 贪婪，75—100 极度贪婪。',
      '极端读数表示情绪拥挤，不代表价格会立刻反转；看连续区间和拐点比看单日更有信息量。',
      '本快照最新读数（2026-12-22）为 12，属于极度恐惧。',
    ],
    readEn: [
      '0–24 extreme fear, 25–49 fear, 50–74 greed, 75–100 extreme greed.',
      'Extreme readings mark crowded sentiment, not an immediate reversal; streaks and turning points carry more information than one day.',
      'Latest reading in this snapshot (2026-12-22) is 12, extreme fear.',
    ],
    limitsZh: [
      '只覆盖加密市场，对传统资产的解释力有限。',
      '分项权重由数据商设定，历史修订不可见。',
    ],
    limitsEn: [
      'Covers crypto only; limited explanatory power for traditional assets.',
      'Component weights are set by the provider and historical revisions are not visible.',
    ],
    chartType: 'gauge-calendar',
    series: [
      { key: 'fng', nameZh: '恐惧与贪婪指数', nameEn: 'Fear & Greed', unitZh: '0—100', unitEn: '0–100', points: fng365 },
    ],
    extra: { allTimeFirst: fngAll[0].date, allTimeCount: fngAll.length },
  },
  {
    id: 'vix',
    group: 'market',
    titleZh: 'VIX 恐慌指数',
    titleEn: 'CBOE Volatility Index (VIX)',
    shortZh: '标普 500 期权隐含波动率——市场愿意为未来 30 天的波动付多少钱。',
    shortEn: 'Implied volatility on S&P 500 options — what the market pays for the next 30 days of turbulence.',
    unitZh: '点',
    unitEn: 'index points',
    frequency: 'daily',
    sourceZh: 'FRED（VIXCLS；原始发布：CBOE）',
    sourceEn: 'FRED (VIXCLS; original publisher: CBOE)',
    sourceUrl: 'https://fred.stlouisfed.org/series/VIXCLS',
    licenseZh: '按 FRED 引用条款署名，原始序列归 CBOE，仅作非商业展示。',
    licenseEn: 'Cited under FRED terms; original series belongs to CBOE; non-commercial display only.',
    methodZh: '取 FRED 日度 VIXCLS 收盘值，缺失值剔除、不插值；展示最近 5 年。',
    methodEn: 'Daily VIXCLS closes from FRED; missing values dropped, no interpolation; last five years shown.',
    readZh: [
      '20 以下通常被视为平静，20—30 波动升温，30 以上常对应市场冲击。',
      'VIX 是“保险价格”而不是方向预测：市场急跌时它往往瞬间飙升，平静时也会长期低迷。',
    ],
    readEn: [
      'Below 20 is usually read as calm, 20–30 as warming, above 30 as shock conditions.',
      'VIX is an insurance price, not a direction forecast: it spikes in sell-offs and can stay low for a long time.',
    ],
    limitsZh: [
      '只反映标普 500 期权，不覆盖 A 股、信用或利率波动。',
      '低位不等于不会突然跳升。',
    ],
    limitsEn: [
      'Only S&P 500 options; says nothing about A-shares, credit or rates volatility.',
      'A low level does not rule out a sudden spike.',
    ],
    chartType: 'area-threshold',
    series: [
      { key: 'vix', nameZh: 'VIX', nameEn: 'VIX', unitZh: '点', unitEn: 'points', points: fred.VIXCLS },
    ],
  },
  {
    id: 'initial-claims',
    group: 'real',
    titleZh: '美国初请失业金人数',
    titleEn: 'US Initial Jobless Claims',
    shortZh: '每周四公布的上周首次申请失业金人数，是就业市场最快的高频读数。',
    shortEn: 'Weekly new unemployment claims — the fastest high-frequency read on the US labour market.',
    unitZh: '人',
    unitEn: 'persons',
    frequency: 'weekly',
    sourceZh: 'FRED（ICSA；原始发布：美国劳工部 ETA）',
    sourceEn: 'FRED (ICSA; original publisher: US Department of Labor, ETA)',
    sourceUrl: 'https://fred.stlouisfed.org/series/ICSA',
    licenseZh: '按 FRED 引用条款署名，原始序列为美国政府统计，仅作非商业展示。',
    licenseEn: 'Cited under FRED terms; original series is US government statistics; non-commercial display only.',
    methodZh: '取 FRED 周度 ICSA 原始人数；4 周移动平均为最近 4 个观测的算术平均，前 3 周留空；展示最近 5 年。',
    methodEn: 'Weekly ICSA from FRED; 4-week average is the mean of the last four observations, blank for the first three weeks; last five years shown.',
    readZh: [
      '单周初请波动很大，看 4 周均值的方向更稳；初请持续抬升往往先于失业率上行。',
      '接近历史低位说明裁员少，但不代表招聘强或工资涨。',
    ],
    readEn: [
      'Single weeks are noisy; the 4-week average is steadier, and a sustained rise often leads the unemployment rate.',
      'Near-record lows mean few layoffs, not necessarily strong hiring or wage growth.',
    ],
    limitsZh: [
      '季节调整口径会随年份修订；个别州曾出现技术性异常值。',
      '初请只反映“刚开始领”，不代表长期失业或劳动参与率。',
    ],
    limitsEn: [
      'Seasonal factors are revised each year; individual states have had technical outliers.',
      'Claims only capture new filings, not long-term unemployment or participation.',
    ],
    chartType: 'line-ma',
    series: [
      { key: 'claims', nameZh: '初请人数', nameEn: 'Initial claims', unitZh: '人', unitEn: 'persons', points: fred.ICSA },
      { key: 'ma4', nameZh: '4 周均值', nameEn: '4-week average', unitZh: '人', unitEn: 'persons', points: icsaMa4 },
    ],
  },
  {
    id: 'mortgage30',
    group: 'real',
    titleZh: '美国 30 年按揭利率',
    titleEn: 'US 30-Year Mortgage Rate',
    shortZh: '房贷利率直接影响购房、再融资和居民月供，是“生活体感”的利率。',
    shortEn: 'The mortgage rate that feeds straight into housing, refinancing and household monthly payments.',
    unitZh: '%',
    unitEn: '%',
    frequency: 'weekly',
    sourceZh: 'FRED（MORTGAGE30US；原始发布：Freddie Mac PMMS）',
    sourceEn: 'FRED (MORTGAGE30US; original publisher: Freddie Mac PMMS)',
    sourceUrl: 'https://fred.stlouisfed.org/series/MORTGAGE30US',
    licenseZh: '按 FRED 引用条款署名，原始来源 Freddie Mac，仅作非商业展示。',
    licenseEn: 'Cited under FRED terms; original source Freddie Mac; non-commercial display only.',
    methodZh: '取 FRED 周度 30 年期固定按揭平均合同利率，阶梯线展示；不插值，展示最近 5 年。',
    methodEn: 'Weekly 30-year fixed average contract rate from FRED shown as a step line; no interpolation; last five years.',
    readZh: [
      '利率上行压制购房与再融资，下行则改善月供和换房意愿。',
      '与 10 年期美债的差值可以看住房信贷的加价和风险偏好。',
    ],
    readEn: [
      'Higher rates suppress purchases and refinancing; lower rates ease monthly payments and mobility.',
      'The gap to the 10-year Treasury shows the spread and risk appetite in housing credit.',
    ],
    limitsZh: [
      '这是全国平均合同利率，不代表任何一笔具体贷款。',
      '周度数据本身滞后约一周。',
    ],
    limitsEn: [
      'A national average contract rate, not any specific loan.',
      'Weekly data lag by roughly a week.',
    ],
    chartType: 'step-line',
    series: [
      { key: 'rate', nameZh: '30 年固定按揭利率', nameEn: '30-year fixed mortgage rate', unitZh: '%', unitEn: '%', points: fred.MORTGAGE30US },
    ],
  },
  {
    id: 'copper-oil',
    group: 'real',
    titleZh: '铜油比',
    titleEn: 'Copper-to-Oil Ratio',
    shortZh: '铜是“工业的血液”，油是“通胀的温度”；两者之比把增长预期和能源成本放进同一个数。',
    shortEn: 'Copper is industrial demand, oil is energy cost; their ratio packs growth expectations and inflation pressure into one number.',
    unitZh: '桶/吨',
    unitEn: 'barrels per tonne',
    frequency: 'monthly',
    sourceZh: '本站派生：FRED PCOPPUSDM（IMF 铜价，美元/吨）÷ POILBREUSDM（IMF 布伦特油价，美元/桶）',
    sourceEn: 'Derived here: FRED PCOPPUSDM (IMF copper, USD/tonne) ÷ POILBREUSDM (IMF Brent, USD/barrel)',
    sourceUrl: 'https://fred.stlouisfed.org/series/PCOPPUSDM',
    licenseZh: '按 FRED 引用条款署名；原始价格归 IMF Primary Commodity Prices；本站派生列按同口径展示。',
    licenseEn: 'Cited under FRED terms; original prices from IMF Primary Commodity Prices; derived column shown under the same terms.',
    methodZh: '同月铜价除以同月布伦特油价，不插值、不做滚动平均；派生列由本站计算，展示最近 10 年。',
    methodEn: 'Same-month copper price divided by same-month Brent, no interpolation or smoothing; derived by this site; last ten years shown.',
    readZh: [
      '比值上行可以来自铜涨、油跌或两者同时发生，必须回到分项看是需求故事还是成本故事。',
      '铜油比常被当作全球制造业景气的粗略温度计。',
    ],
    readEn: [
      'A rising ratio can come from higher copper, lower oil, or both; go back to the components to tell a demand story from a cost story.',
      'Often used as a rough thermometer of global manufacturing activity.',
    ],
    limitsZh: [
      '铜价与油价都受库存、金融属性和地缘扰动影响，不是纯增长指标。',
      '月度价格滞后约 1 个月，最新完整月份为 2026-11。',
    ],
    limitsEn: [
      'Both prices are moved by inventories, financial flows and geopolitics; not a pure growth gauge.',
      'Monthly prices lag about a month; latest complete month is 2026-11.',
    ],
    chartType: 'line-area',
    series: [
      { key: 'ratio', nameZh: '铜油比', nameEn: 'Copper/oil ratio', unitZh: '桶/吨', unitEn: 'bbl/t', points: copperOil.slice(-120) },
      { key: 'copper', nameZh: '铜价', nameEn: 'Copper price', unitZh: '美元/吨', unitEn: 'USD/t', points: copperPts.slice(-120) },
      { key: 'oil', nameZh: '布伦特油价', nameEn: 'Brent price', unitZh: '美元/桶', unitEn: 'USD/bbl', points: oilPts.slice(-120) },
    ],
  },
  {
    id: 't10y2y',
    group: 'global',
    titleZh: '美债 10 年–2 年利差',
    titleEn: 'US 10Y–2Y Treasury Spread',
    shortZh: '长端减短端，全球最常被讨论的衰退预警温度计；倒挂后的再陡峭同样值得看。',
    shortEn: 'Long yield minus short yield — the most-discussed recession thermometer; the re-steepening after inversion matters too.',
    unitZh: '百分点',
    unitEn: 'percentage points',
    frequency: 'daily',
    sourceZh: 'FRED（T10Y2Y，由美国财政部 10 年期与 2 年期常期限收益率派生）',
    sourceEn: 'FRED (T10Y2Y, derived from US Treasury 10-year and 2-year constant-maturity yields)',
    sourceUrl: 'https://fred.stlouisfed.org/series/T10Y2Y',
    licenseZh: '按 FRED 引用条款署名；原始收益率序列为美国财政部公开数据，仅作非商业展示。',
    licenseEn: 'Cited under FRED terms; underlying yields are US Treasury public data; non-commercial display only.',
    methodZh: '直接取 FRED 日度 T10Y2Y，缺失值剔除；负值（倒挂）与正值用不同颜色区分；展示最近 5 年。',
    methodEn: 'Daily T10Y2Y from FRED, missing values dropped; negative (inverted) and positive values are colored differently; last five years shown.',
    readZh: [
      '负值（倒挂）表示 2 年期收益率高于 10 年期；本快照最新 2026-12-21 读数为 0.16 个百分点，仍在正值区间。',
      '历史上倒挂与衰退之间时滞很长，不能据此推断具体时点，也不能把倒挂当成“必有衰退”的保证。',
    ],
    readEn: [
      'A negative reading means the 2-year yield is above the 10-year; the latest reading in this snapshot (2026-12-21) is 0.16 pp, still positive.',
      'The historical lag between inversion and recession is long; it cannot time a recession and is not a guarantee.',
    ],
    limitsZh: [
      '期限溢价、QE 与监管变化都会改变利差水平，历史阈值未必适用。',
      '这只是美国国债曲线的一段，不含信用利差。',
    ],
    limitsEn: [
      'Term premium, QE and regulation shift the level; historical thresholds may not hold.',
      'Only one segment of the US Treasury curve; no credit spreads.',
    ],
    chartType: 'diverging-bars',
    series: [
      { key: 'spread', nameZh: '10Y–2Y 利差', nameEn: '10Y–2Y spread', unitZh: '百分点', unitEn: 'pp', points: fred.T10Y2Y },
    ],
  },
  {
    id: 'usdcny',
    group: 'global',
    titleZh: '美元兑人民币',
    titleEn: 'USD/CNY Exchange Rate',
    shortZh: '人民币汇率既是资金流向的结果，也是输入型通胀和出口利润的变量。',
    shortEn: 'The yuan exchange rate is both a result of capital flows and an input into import prices and exporter margins.',
    unitZh: '人民币/美元',
    unitEn: 'CNY per USD',
    frequency: 'daily',
    sourceZh: 'FRED（DEXCHUS；原始发布：美联储理事会 H.10）',
    sourceEn: 'FRED (DEXCHUS; original publisher: Federal Reserve Board H.10)',
    sourceUrl: 'https://fred.stlouisfed.org/series/DEXCHUS',
    licenseZh: '按 FRED 引用条款署名；原始序列为美联储 H.10 统计，仅作非商业展示。',
    licenseEn: 'Cited under FRED terms; original series is Federal Reserve H.10 statistics; non-commercial display only.',
    methodZh: '取 FRED 日度 DEXCHUS（人民币/美元）参考汇率，缺失值剔除；展示最近 3 年。',
    methodEn: 'Daily DEXCHUS (CNY per USD) reference rate from FRED, missing values dropped; last three years shown.',
    readZh: [
      '数值上行表示人民币相对美元贬值，下行表示升值。',
      '汇率是结果也是原因：它同时受利差、贸易顺差和风险偏好影响。',
    ],
    readEn: [
      'A higher value means the yuan weakens against the dollar; lower means it strengthens.',
      'The rate is both an outcome and an input: rate differentials, trade surplus and risk appetite all matter.',
    ],
    limitsZh: [
      '美联储 H.10 是日度参考汇率，不是实时交易价；也不等于中间价。',
      '单一汇率对的一段走势不能代表整体贸易条件。',
    ],
    limitsEn: [
      'Federal Reserve H.10 is a daily reference rate, not a live trading price and not the PBOC fixing.',
      'One currency pair over one window does not represent overall terms of trade.',
    ],
    chartType: 'line-area',
    series: [
      { key: 'usdcny', nameZh: '美元兑人民币', nameEn: 'USD/CNY', unitZh: '人民币/美元', unitEn: 'CNY per USD', points: fred.DEXCHUS },
    ],
  },
];

const snapshot = {
  schemaVersion: '0.1-sample',
  snapshotId: SNAPSHOT_DATE,
  retrievedAt,
  note: 'Sample snapshot for the 51invest charts sub-site prototype. Raw files are kept under data/raw/<date>/; each series is traceable to its public source.',
  indicators,
};

const snapPath = path.join(SNAP_DIR, 'sample-indicators.json');
fs.writeFileSync(snapPath, JSON.stringify(snapshot, null, 2));
console.log('wrote', snapPath, 'indicators', indicators.length);
for (const ind of indicators) {
  const s0 = ind.series[0].points;
  console.log(`${ind.id.padEnd(16)} ${s0[0][0]} → ${s0.at(-1)[0]}  n=${s0.length}  latest=${s0.at(-1)[1]}`);
}