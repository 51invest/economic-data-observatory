// Fetch Wave B indicators (6) on top of the 8 Wave A indicators.
// Sources: FRED CSV (no key), Tencent public daily K, World Bank Pink Sheet XLSX (CC BY 4.0).
// Output: data/raw/2026-12-22/* + data/snapshots/2026-12-22/indicators.json (14 indicators)
// Run: node scripts/fetch-wave-b.mjs

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SNAPSHOT_DATE = '2026-12-22';
const RAW_DIR = path.join(ROOT, 'data', 'raw', SNAPSHOT_DATE);
const SNAP_DIR = path.join(ROOT, 'data', 'snapshots', SNAPSHOT_DATE);
fs.mkdirSync(RAW_DIR, { recursive: true });
fs.mkdirSync(SNAP_DIR, { recursive: true });

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
async function fetchBuffer(url, { retries = 3, headers = {} } = {}) {
  let lastErr;
  for (let i = 1; i <= retries; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: '*/*', ...headers }, signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (!buf.length) throw new Error('empty body');
      return buf;
    } catch (e) {
      lastErr = e;
      if (i < retries) await new Promise((r) => setTimeout(r, 1200 * i));
    }
  }
  throw new Error(`fetch failed ${url}: ${lastErr?.message}`);
}
const fetchText = async (url, opts) => (await fetchBuffer(url, opts)).toString('utf8');

function parseFredCsv(csv) {
  const lines = csv.trim().split(/\r?\n/);
  const out = [];
  for (let i = 1; i < lines.length; i++) {
    const [date, raw] = lines[i].split(',');
    if (!date || raw == null) continue;
    const v = Number(raw);
    if (!Number.isFinite(v)) continue;
    out.push([date, v]);
  }
  return out;
}
const tailByDays = (points, days) => {
  if (!points.length || !days) return points;
  const last = new Date(points.at(-1)[0] + 'T00:00:00Z').getTime();
  const cutoff = last - days * 86400000;
  return points.filter(([d]) => new Date(d + 'T00:00:00Z').getTime() >= cutoff);
};
const round = (value, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;

// ---------- minimal ZIP reader for World Bank XLSX ----------
function readZip(buffer) {
  let eocd = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('ZIP EOCD not found');
  const count = buffer.readUInt16LE(eocd + 10);
  const cdOffset = buffer.readUInt32LE(eocd + 16);
  const entries = new Map();
  let p = cdOffset;
  for (let i = 0; i < count; i++) {
    if (buffer.readUInt32LE(p) !== 0x02014b50) break;
    const method = buffer.readUInt16LE(p + 10);
    const compSize = buffer.readUInt32LE(p + 20);
    const nameLen = buffer.readUInt16LE(p + 28);
    const extraLen = buffer.readUInt16LE(p + 30);
    const commentLen = buffer.readUInt16LE(p + 32);
    const localOffset = buffer.readUInt32LE(p + 42);
    const name = buffer.subarray(p + 46, p + 46 + nameLen).toString('utf8');
    const lNameLen = buffer.readUInt16LE(localOffset + 26);
    const lExtraLen = buffer.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const comp = buffer.subarray(dataStart, dataStart + compSize);
    let data;
    if (method === 0) data = comp;
    else if (method === 8) data = zlib.inflateRawSync(comp);
    else throw new Error(`Unsupported ZIP method ${method} for ${name}`);
    entries.set(name, data);
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function parseSharedStrings(xml) {
  return [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) =>
    [...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join('')
  );
}

function parseSheetRows(xml, strings) {
  const rows = [];
  for (const rowMatch of xml.matchAll(/<row[^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)) {
    const row = { num: Number(rowMatch[1]), cells: {} };
    for (const cellMatch of rowMatch[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cellMatch[1];
      const inner = cellMatch[2] ?? '';
      const ref = attrs.match(/r="([A-Z]+)\d+"/)?.[1];
      if (!ref) continue;
      const type = attrs.match(/t="([^"]+)"/)?.[1] ?? '';
      const v = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? '';
      if (!v) continue;
      row.cells[ref] = type === 's' ? strings[Number(v)] ?? '' : v;
    }
    rows.push(row);
  }
  return rows;
}

const retrievedAt = new Date().toISOString();
console.log('Wave B snapshot', SNAPSHOT_DATE, retrievedAt);

// ---------- World Bank Pink Sheet: Gold & Silver ----------
const wbUrl = 'https://thedocs.worldbank.org/en/doc/74e8be41ceb20fa0da750cda2f6b9e4e-0050012026/related/CMO-Historical-Data-Monthly.xlsx';
const wbBuf = await fetchBuffer(wbUrl);
fs.writeFileSync(path.join(RAW_DIR, 'worldbank-CMO-Historical-Data-Monthly.xlsx'), wbBuf);
const zip = readZip(wbBuf);
const strings = parseSharedStrings(zip.get('xl/sharedStrings.xml').toString('utf8'));
const sheetXml = zip.get('xl/worksheets/sheet2.xml').toString('utf8');
const wbRows = parseSheetRows(sheetXml, strings);
const headerRow = wbRows.find((row) => row.num === 5);
if (!headerRow) throw new Error('World Bank header row missing');
const goldCol = Object.entries(headerRow.cells).find(([, value]) => String(value).trim().toLowerCase() === 'gold')?.[0];
const silverCol = Object.entries(headerRow.cells).find(([, value]) => String(value).trim().toLowerCase() === 'silver')?.[0];
if (!goldCol || !silverCol) throw new Error('Gold/Silver columns not found');
const wbMonthly = [];
for (const row of wbRows) {
  if (row.num < 7) continue;
  const period = String(row.cells.A ?? '').trim();
  const m = period.match(/^(\d{4})M(\d{2})$/);
  if (!m) continue;
  const gold = Number(row.cells[goldCol]);
  const silver = Number(row.cells[silverCol]);
  if (!Number.isFinite(gold) || !Number.isFinite(silver) || gold <= 0 || silver <= 0) continue;
  wbMonthly.push({ date: `${m[1]}-${m[2]}-01`, gold, silver });
}
if (wbMonthly.length < 500) throw new Error(`World Bank monthly rows too few: ${wbMonthly.length}`);
const lastWbDate = wbMonthly.at(-1).date;
const wbStart = new Date(`${lastWbDate}T00:00:00Z`);
wbStart.setUTCFullYear(wbStart.getUTCFullYear() - 10);
const wbWindow = wbMonthly.filter((row) => row.date >= wbStart.toISOString().slice(0, 10));
const goldSilverRatio = wbWindow.map((row) => [row.date, round(row.gold / row.silver, 2)]);
const goldSeries = wbWindow.map((row) => [row.date, round(row.gold, 2)]);
const silverSeries = wbWindow.map((row) => [row.date, round(row.silver, 2)]);
console.log('worldbank gold-silver', wbWindow.length, wbWindow[0], wbWindow.at(-1));

// ---------- FRED series ----------
const fredSeries = {
  GASREGW: { file: 'fred-GASREGW.csv', windowDays: 365 * 5 },
  UNRATE: { file: 'fred-UNRATE.csv', windowDays: 365 * 10 },
  DTWEXBGS: { file: 'fred-DTWEXBGS.csv', windowDays: 365 * 5 },
  DCOILWTICO: { file: 'fred-DCOILWTICO.csv', windowDays: 365 * 5 },
  DCOILBRENTEU: { file: 'fred-DCOILBRENTEU.csv', windowDays: 365 * 5 }
};
const fred = {};
for (const [id, cfg] of Object.entries(fredSeries)) {
  const csv = await fetchText(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}`);
  fs.writeFileSync(path.join(RAW_DIR, cfg.file), csv);
  const pts = parseFredCsv(csv);
  if (!pts.length) throw new Error(`FRED ${id} empty`);
  fred[id] = tailByDays(pts, cfg.windowDays);
  console.log('fred', id, fred[id].length, fred[id][0], fred[id].at(-1));
}

// ---------- Tencent: Hang Seng Index ----------
const hsiUrl = 'https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param=hkHSI,day,,,260,qfq';
const hsiRaw = await fetchText(hsiUrl);
fs.writeFileSync(path.join(RAW_DIR, 'tencent-hkHSI-day.json'), hsiRaw);
const hsiJson = JSON.parse(hsiRaw);
const hsiRows = hsiJson?.data?.hkHSI?.day || hsiJson?.data?.hkHSI?.qfqday || [];
if (!hsiRows.length) throw new Error('Hang Seng rows empty');
const hsiCloses = [];
for (const row of hsiRows) {
  const [date, , close] = row;
  const c = Number(close);
  if (date && Number.isFinite(c)) hsiCloses.push([date, round(c, 2)]);
}
const hsiMa20 = [];
for (let i = 0; i < hsiCloses.length; i++) {
  if (i < 19) { hsiMa20.push([hsiCloses[i][0], null]); continue; }
  let sum = 0;
  for (let k = i - 19; k <= i; k++) sum += hsiCloses[k][1];
  hsiMa20.push([hsiCloses[i][0], round(sum / 20, 2)]);
}
console.log('hang seng', hsiCloses.length, hsiCloses[0], hsiCloses.at(-1));

// ---------- Build snapshot ----------
const baseFile = path.join(SNAP_DIR, 'sample-indicators.json');
const base = fs.existsSync(baseFile) ? JSON.parse(fs.readFileSync(baseFile, 'utf8')) : { indicators: [] };
const baseIndicators = (base.indicators ?? []).filter((item) => !['gold-silver', 'us-gasoline', 'us-unemployment', 'hang-seng', 'usd-broad', 'crude-oil'].includes(item.id));

const waveB = [
  {
    id: 'gold-silver',
    group: 'real',
    titleZh: '金银比',
    titleEn: 'Gold-to-Silver Ratio',
    shortZh: '一盎司黄金能换多少盎司白银：观察避险需求与工业需求相对强弱的慢变量。',
    shortEn: 'How many ounces of silver one ounce of gold buys — a slow gauge of relative safe-haven versus industrial demand.',
    unitZh: '盎司银 / 盎司金',
    unitEn: 'oz silver per oz gold',
    frequency: 'monthly',
    sourceZh: 'World Bank Commodity Price Data（Pink Sheet，2026-10-02 更新）',
    sourceEn: 'World Bank Commodity Price Data (The Pink Sheet, updated 2026-10-02)',
    sourceUrl: 'https://www.worldbank.org/en/research/commodity-markets',
    licenseZh: 'World Bank Pink Sheet，CC BY 4.0；署名引用。',
    licenseEn: 'World Bank Pink Sheet, CC BY 4.0; cited with attribution.',
    methodZh: '取同一张 Pink Sheet 月度价格表中的黄金与白银名义美元/金衡盎司价格，同月相除并保留两位小数；不插值；展示最近 10 年（至 2026-09）。',
    methodEn: 'Monthly nominal USD per troy ounce gold and silver from the same Pink Sheet table; same-month ratio rounded to two decimals; no interpolation; last 10 years shown (through 2026-09).',
    readZh: [
      '比值上升表示黄金相对白银走强，常与避险需求升温或工业需求偏弱同时出现；比值下降则相反。',
      '它是相对价格而非方向信号：白银波动通常更大，单月跳变并不罕见。',
      '最好与实际利率、美元和工业周期一起看，不要单独作为买卖依据。'
    ],
    readEn: [
      'A rising ratio means gold is stronger than silver, often alongside safe-haven demand or softer industrial demand; a falling ratio is the reverse.',
      'It is a relative price, not a direction signal: silver is usually more volatile and one-month jumps are common.',
      'Read it with real rates, the dollar and the industrial cycle — never as a stand-alone trading signal.'
    ],
    limitsZh: [
      'World Bank 月度价格为均价口径，与期货或现货收盘价不同，不能与日频行情直接拼接。',
      '历史均值随样本期变化；比值处于高位不代表会马上回归。',
      'Pink Sheet 月度更新有滞后，最新月可能尚未覆盖。'
    ],
    limitsEn: [
      'World Bank monthly prices are averages, not futures or spot closes; do not splice them with daily quotes.',
      'Historical averages depend on the sample period; a high ratio does not imply imminent reversion.',
      'The Pink Sheet updates monthly with a lag, so the latest month may not yet be included.'
    ],
    chartType: 'line-area',
    series: [
      { key: 'ratio', nameZh: '金银比', nameEn: 'Gold/Silver ratio', unitZh: '盎司银/盎司金', unitEn: 'oz silver/oz gold', points: goldSilverRatio },
      { key: 'gold', nameZh: '黄金价格', nameEn: 'Gold price', unitZh: '美元/金衡盎司', unitEn: 'USD/troy oz', points: goldSeries },
      { key: 'silver', nameZh: '白银价格', nameEn: 'Silver price', unitZh: '美元/金衡盎司', unitEn: 'USD/troy oz', points: silverSeries }
    ]
  },
  {
    id: 'us-gasoline',
    group: 'real',
    titleZh: '美国汽油零售价',
    titleEn: 'US Regular Gasoline Retail Price',
    shortZh: '全美常规汽油零售均价：居民日常体感最强、也最直接进入通胀预期的价格之一。',
    shortEn: 'US average retail price for regular gasoline — one of the most visible prices in household inflation expectations.',
    unitZh: '美元/加仑',
    unitEn: 'USD/gallon',
    frequency: 'weekly',
    sourceZh: 'FRED GASREGW（原始发布：美国能源信息署 EIA）',
    sourceEn: 'FRED GASREGW (original publisher: US Energy Information Administration)',
    sourceUrl: 'https://fred.stlouisfed.org/series/GASREGW',
    licenseZh: '按 FRED 引用条款署名；原始序列为美国联邦政府公开数据（EIA），非商业展示。',
    licenseEn: 'Cited under FRED terms; original series is US federal public data (EIA); non-commercial display.',
    methodZh: '取 FRED 每周 GASREGW 全美常规汽油零售均价（所有配方、所有销售方式），缺失值剔除、不插值；展示最近 5 年。',
    methodEn: 'Weekly US regular gasoline retail price (all formulations, all sales) from FRED GASREGW; missing values dropped, no interpolation; last five years shown.',
    readZh: [
      '周度价格通常跟随原油、炼油利润与季节性出行需求变化；夏季与假期前常见抬升。',
      '看同比方向比看单周更稳定，但同比也受基期油价与炼厂事故影响。',
      '汽油价会进入整体 CPI 的能源分项，却不等于核心通胀。'
    ],
    readEn: [
      'Weekly prices track crude, refining margins and seasonal driving demand; increases are common before summer and holidays.',
      'Year-over-year direction is steadier than one week, but the base effect and refinery outages still matter.',
      'Gasoline feeds headline CPI energy, not core inflation.'
    ],
    limitsZh: [
      '全国均价掩盖了州税、城市与乡村价差，不代表你所在地区。',
      '零售价调整有粘性，不能与原油期货价格机械对应。',
      'FRED 周度数据通常按周一发布，含节假日滞后。'
    ],
    limitsEn: [
      'The national average hides state taxes and urban/rural gaps and is not your local price.',
      'Retail prices are sticky and do not map one-for-one to crude futures.',
      'FRED weekly values are published on Mondays and can lag around holidays.'
    ],
    chartType: 'line-area',
    series: [
      { key: 'gas', nameZh: '常规汽油零售均价', nameEn: 'Regular gasoline retail price', unitZh: '美元/加仑', unitEn: 'USD/gallon', points: fred.GASREGW }
    ]
  },
  {
    id: 'us-unemployment',
    group: 'real',
    titleZh: '美国失业率',
    titleEn: 'US Unemployment Rate',
    shortZh: '劳动力市场松紧的月度温度计；结合初请失业金人数看变化方向更可靠。',
    shortEn: 'A monthly thermometer of labour-market slack; read its direction alongside initial claims.',
    unitZh: '%',
    unitEn: '%',
    frequency: 'monthly',
    sourceZh: 'FRED UNRATE（原始发布：美国劳工统计局 BLS）',
    sourceEn: 'FRED UNRATE (original publisher: US Bureau of Labor Statistics)',
    sourceUrl: 'https://fred.stlouisfed.org/series/UNRATE',
    licenseZh: '按 FRED 引用条款署名；原始序列为美国联邦政府公开数据（BLS），非商业展示。',
    licenseEn: 'Cited under FRED terms; original series is US federal public data (BLS); non-commercial display.',
    methodZh: '取 FRED 月度 UNRATE 季调失业率，缺失值剔除、不插值；展示最近 10 年。',
    methodEn: 'Monthly seasonally adjusted UNRATE from FRED; missing values dropped, no interpolation; last ten years shown.',
    readZh: [
      '失业率上升通常意味着劳动力市场转松，但失业率是滞后指标，拐点常晚于初请。',
      '失业率下降也可能因为劳动参与率下降，需要同时看就业人数与参与率。',
      '月度波动常被人口与季调因子影响，单月 0.1 个百分点不宜过度解读。'
    ],
    readEn: [
      'A rising unemployment rate usually signals labour-market loosening, but it is lagging and often turns after initial claims.',
      'A falling rate can reflect a shrinking labour force; check payrolls and participation too.',
      'Monthly moves are sensitive to population controls and seasonal factors; do not over-read a 0.1pp change.'
    ],
    limitsZh: [
      '失业率只统计积极寻找工作的人，不反映灰心工人与工时不足。',
      '不同国家口径不可直接比较（如中国调查失业率与美国 U-3 定义不同）。',
      '数据会随年度基准修订而回溯调整。'
    ],
    limitsEn: [
      'The rate counts active job seekers and excludes discouraged workers and underemployment.',
      'Cross-country definitions differ (e.g. China surveyed unemployment vs US U-3).',
      'Annual benchmark revisions can change history.'
    ],
    chartType: 'step-line',
    series: [
      { key: 'unrate', nameZh: '失业率（季调）', nameEn: 'Unemployment rate (SA)', unitZh: '%', unitEn: '%', points: fred.UNRATE }
    ]
  },
  {
    id: 'hang-seng',
    group: 'market',
    titleZh: '恒生指数与 MA20',
    titleEn: 'Hang Seng Index & MA20',
    shortZh: '港股市场情绪与估值温度计；高度受内地政策、美元流动性与科技权重股影响。',
    shortEn: 'A Hong Kong equity sentiment and valuation thermometer, sensitive to mainland policy, dollar liquidity and tech heavyweights.',
    unitZh: '点',
    unitEn: 'index points',
    frequency: 'daily',
    sourceZh: '腾讯财经公开日 K 接口（原始行情：香港交易所及指数编制方）',
    sourceEn: 'Tencent Finance public daily K endpoint (underlying quotes: HKEX and index provider)',
    sourceUrl: 'https://gu.qq.com/hkHSI',
    licenseZh: '公开网页行情接口，仅用于指标展示与评论，不批量再分发；原始行情归交易所与数据提供方。',
    licenseEn: 'Public web quote endpoint used for indicator display only, no bulk redistribution; underlying quotes belong to the exchange and data provider.',
    methodZh: '取腾讯日 K 接口恒生指数日收盘价最近 260 个交易日；MA20 为最近 20 个交易日收盘均值，前 19 日留空。',
    methodEn: 'Last 260 trading-day HSI closes from Tencent’s daily K endpoint; MA20 is the 20-trading-day average of closes, blank for the first 19 days.',
    readZh: [
      '恒指是港股大盘温度计，但科技与金融权重高，指数涨跌不等于多数港股表现。',
      '港股同时受内地基本面、美元利率和全球风险偏好影响，单一因素解释力有限。',
      'MA20 只滤除短期噪声，是状态描述，不是买卖信号。'
    ],
    readEn: [
      'The HSI is a large-cap Hong Kong thermometer with heavy tech and financial weights; the index is not the median stock.',
      'Hong Kong equities are pulled by mainland fundamentals, dollar rates and global risk appetite; one factor rarely explains all.',
      'MA20 only filters short-term noise; it is a state description, not a trading signal.'
    ],
    limitsZh: [
      '腾讯行情为公开网页接口，口径与交易所官方收盘价可能存在细微差异。',
      '不含股息再投资，也不是全收益指数。',
      '交易时段、台风休市与内地假期会造成日期不连续。'
    ],
    limitsEn: [
      'Tencent is a public web endpoint and may differ slightly from official exchange closes.',
      'Price index only, not total return including dividends.',
      'Trading hours, typhoon closures and mainland holidays create date gaps.'
    ],
    chartType: 'line-ma',
    series: [
      { key: 'close', nameZh: '恒生指数', nameEn: 'Hang Seng Index', unitZh: '点', unitEn: 'points', points: hsiCloses },
      { key: 'ma20', nameZh: 'MA20', nameEn: 'MA20', unitZh: '点', unitEn: 'points', points: hsiMa20 }
    ]
  },
  {
    id: 'usd-broad',
    group: 'global',
    titleZh: '美元广义指数',
    titleEn: 'Broad US Dollar Index',
    shortZh: '美元对一篮子主要与新兴贸易伙伴货币的广义强弱；比 DXY 更贴近贸易实际。',
    shortEn: 'The dollar against a broad basket of major and emerging trade partners — closer to trade reality than DXY.',
    unitZh: '指数（2006-01 = 100）',
    unitEn: 'index (Jan 2006 = 100)',
    frequency: 'daily',
    sourceZh: 'FRED DTWEXBGS（原始发布：美联储 H.10）',
    sourceEn: 'FRED DTWEXBGS (original publisher: Federal Reserve H.10)',
    sourceUrl: 'https://fred.stlouisfed.org/series/DTWEXBGS',
    licenseZh: '按 FRED 引用条款署名；原始序列为美联储公开数据，非商业展示。',
    licenseEn: 'Cited under FRED terms; original series is Federal Reserve public data; non-commercial display.',
    methodZh: '取 FRED 日度 DTWEXBGS 名义广义美元指数（2006 年 1 月 = 100），缺失值剔除、不插值；展示最近 5 年。',
    methodEn: 'Daily nominal broad US dollar index (Jan 2006 = 100) from FRED DTWEXBGS; missing values dropped, no interpolation; last five years shown.',
    readZh: [
      '指数上行表示美元相对一篮子系统性走强，通常收紧全球金融条件并压制非美资产估值。',
      '它与 DXY 不同：广义指数纳入更多新兴市场货币，不与欧元/日元权重划等号。',
      '看趋势而非单日波动，并结合美债利率与风险溢价理解。'
    ],
    readEn: [
      'A rising index means a broadly stronger dollar, usually tightening global financial conditions and pressuring non-US valuations.',
      'It differs from DXY: the broad index includes more emerging-market currencies and is not a euro/yen pair in disguise.',
      'Read the trend rather than one day, together with Treasury yields and risk premia.'
    ],
    limitsZh: [
      '指数权重由美联储贸易数据决定，定期更新，不是可交易合约。',
      '名义指数不含通胀差，不能直接当作购买力平价指标。',
      '美元走强对不同行业与国家的传导并不对称。'
    ],
    limitsEn: [
      'Weights are based on Fed trade data and updated periodically; it is not a tradable contract.',
      'Nominal index excludes inflation differentials and is not a PPP measure.',
      'Dollar strength transmits asymmetrically across sectors and countries.'
    ],
    chartType: 'line-area',
    series: [
      { key: 'usd-broad', nameZh: '广义美元指数', nameEn: 'Broad USD index', unitZh: '指数', unitEn: 'index', points: fred.DTWEXBGS }
    ]
  },
  {
    id: 'crude-oil',
    group: 'global',
    titleZh: 'WTI 与布伦特原油现货价',
    titleEn: 'WTI & Brent Crude Spot Prices',
    shortZh: '全球能源成本与通胀压力的源头价格；WTI 与布伦特价差也反映北美与全球供需差异。',
    shortEn: 'A source price for global energy costs and inflation; the WTI–Brent spread also reflects North American versus global supply-demand.',
    unitZh: '美元/桶',
    unitEn: 'USD/barrel',
    frequency: 'daily',
    sourceZh: 'FRED DCOILWTICO / DCOILBRENTEU（原始发布：美国能源信息署 EIA）',
    sourceEn: 'FRED DCOILWTICO / DCOILBRENTEU (original publisher: US Energy Information Administration)',
    sourceUrl: 'https://fred.stlouisfed.org/series/DCOILWTICO',
    licenseZh: '按 FRED 引用条款署名；原始序列为美国联邦政府公开数据（EIA），非商业展示。',
    licenseEn: 'Cited under FRED terms; original series is US federal public data (EIA); non-commercial display.',
    methodZh: '取 FRED 日度 WTI（Cushing）与布伦特现货价，缺失值剔除、不插值；主图展示 WTI，数据表同时提供布伦特对照；展示最近 5 年。',
    methodEn: 'Daily WTI (Cushing) and Brent spot prices from FRED; missing values dropped, no interpolation; WTI is plotted and Brent is in the data table; last five years shown.',
    readZh: [
      '油价同时受供给、需求、库存与地缘风险影响，单日波动往往包含风险溢价。',
      'WTI 与布伦特价差扩大常反映运输瓶颈、出口限制或区域供需错配。',
      '能源价格会传导到整体通胀，但对核心通胀的传导更慢、更间接。'
    ],
    readEn: [
      'Oil is driven by supply, demand, inventories and geopolitics; daily moves often embed a risk premium.',
      'A wider WTI–Brent spread often reflects transport bottlenecks, export constraints or regional mismatch.',
      'Energy feeds headline inflation; pass-through to core is slower and more indirect.'
    ],
    limitsZh: [
      '现货报价并非可交易期货合约，不能直接计算展期收益。',
      'EIA 数据不含所有地区现货等级，极端天气或管道事件会造成跳变。',
      '以美元计价，非美投资者还需考虑汇率变化。'
    ],
    limitsEn: [
      'Spot quotes are not tradable futures and do not reflect roll yield.',
      'EIA spot series do not cover every regional grade; extreme weather or pipeline events cause jumps.',
      'Priced in dollars, so non-US investors also bear FX effects.'
    ],
    chartType: 'line-area',
    series: [
      { key: 'wti', nameZh: 'WTI 现货价', nameEn: 'WTI spot', unitZh: '美元/桶', unitEn: 'USD/barrel', points: fred.DCOILWTICO },
      { key: 'brent', nameZh: '布伦特现货价', nameEn: 'Brent spot', unitZh: '美元/桶', unitEn: 'USD/barrel', points: fred.DCOILBRENTEU }
    ]
  }
];

const snapshot = {
  schemaVersion: base.schemaVersion ?? '1',
  snapshotId: SNAPSHOT_DATE,
  retrievedAt,
  indicators: [...baseIndicators, ...waveB]
};
const outFile = path.join(SNAP_DIR, 'indicators.json');
fs.writeFileSync(outFile, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
console.log('written', outFile, snapshot.indicators.length, 'indicators');