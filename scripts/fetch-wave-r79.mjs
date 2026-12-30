// R79 / Wave A2 (2026-12-30): FRED GDPNow (Atlanta Fed) + Weekly Economic Index (Lewis-Mertens-Stock, Dallas Fed).
// Fetches two raw FRED graph CSV series, stores raw files under data/raw/2026-12-30/,
// and merges two original indicators into data/snapshots/2026-12-30/indicators.json.
// No derived/synthetic series: points are the raw FRED observations (missing values dropped, no interpolation).
// Run: node scripts/fetch-wave-r79.mjs   (optional HTTPS_PROXY=http://127.0.0.1:7890)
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

async function fetchBuf(url, tries = 2) {
  if (PROXY) {
    return execFileSync(CURL, ['-L', '-s', '--fail', '--retry', '3', '--retry-all-errors', '--max-time', '120', '-A', UA, '-x', PROXY, url], { maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  }
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(90000), redirect: 'follow' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 20) throw new Error('empty response');
      return buf;
    } catch (e) { last = e; await new Promise((res) => setTimeout(res, 1200 * (i + 1))); }
  }
  return execFileSync(CURL, ['-L', '-s', '--fail', '--retry', '2', '--max-time', '120', '-A', UA, url], { maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
}

const parseFredCsv = (buf) => {
  const lines = buf.toString('utf8').trim().split(/\r?\n/);
  const header = lines.shift().split(',');
  const points = [];
  let dropped = 0;
  for (const line of lines) {
    const [date, raw] = line.split(',');
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    if (raw == null || raw === '.' || raw === '') { dropped++; continue; }
    const v = Number(raw);
    if (!Number.isFinite(v)) { dropped++; continue; }
    points.push([date, v]);
  }
  points.sort((a, b) => a[0].localeCompare(b[0]));
  return { header, points, dropped };
};

const fetchSeries = async (fredId, rawName) => {
  const url = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${fredId}`;
  const buf = await fetchBuf(url);
  const parsed = parseFredCsv(buf);
  if (!parsed.points.length) throw new Error(`FRED ${fredId} returned no numeric points`);
  const rawFile = `data/raw/${DATE}/${rawName}`;
  fs.writeFileSync(path.join(RAW, rawName), buf);
  const info = { rawFile, rawSha256: sha256(buf), url, header: parsed.header, count: parsed.points.length, dropped: parsed.dropped, first: parsed.points[0], last: parsed.points.at(-1) };
  console.log('FRED', fredId, 'points', info.count, 'dropped', info.dropped, 'first', info.first, 'last', info.last);
  return { ...info, points: parsed.points };
};

const gdpnow = await fetchSeries('GDPNOW', 'fred-GDPNOW.csv');
const wei = await fetchSeries('WEI', 'fred-WEI.csv');

// Sanity checks: expected coverage of the two official FRED series on 2026-12-30.
if (gdpnow.count < 60) throw new Error(`GDPNOW unexpectedly short: ${gdpnow.count}`);
if (wei.count < 900) throw new Error(`WEI unexpectedly short: ${wei.count}`);

const indicators = [
  {
    id: 'fred-gdpnow', group: 'economy', frequency: 'quarterly', chartType: 'line-area',
    titleZh: 'GDPNow：美国实际 GDP 季环比折年增速即时预测（亚特兰大联储，FRED）',
    titleEn: 'GDPNow: Atlanta Fed real GDP nowcast (QoQ annualized, FRED)',
    shortZh: 'GDPNow 即时预测', shortEn: 'GDPNow nowcast',
    unitZh: '%（季环比折年率）', unitEn: '% (QoQ annualized)',
    sourceZh: 'Federal Reserve Bank of Atlanta — GDPNow（经 FRED 获取，序列 GDPNOW）',
    sourceEn: 'Federal Reserve Bank of Atlanta — GDPNow (via FRED, series GDPNOW)',
    sourceUrl: 'https://fred.stlouisfed.org/series/GDPNOW',
    licenseZh: 'FRED 引用条款；GDPNow 由亚特兰大联储（Federal Reserve Bank of Atlanta）发布，经 FRED 获取并署名 Atlanta Fed / FRED；仅非商业展示，不批量再分发。',
    licenseEn: 'FRED citation terms; GDPNow is published by the Federal Reserve Bank of Atlanta and retrieved via FRED with Atlanta Fed / FRED attribution; non-commercial display only, no bulk redistribution.',
    methodZh: 'FRED 序列 GDPNOW（原始发布：Federal Reserve Bank of Atlanta，GDPNow 模型）：每个季度保留 BEA 首次预估（advance estimate）发布前的最后一次即时预测值（季环比折年率，季调），2011Q3–2026Q4；FRED 以季度首日日期记录，原始值保留，不插值、不做额外换算。',
    methodEn: 'FRED series GDPNOW (original publisher: Federal Reserve Bank of Atlanta, GDPNow model): the final nowcast value for each quarter before the BEA advance estimate (annualized QoQ rate, seasonally adjusted), 2011Q3–2026Q4; FRED dates observations at the first day of the quarter; raw values kept, no interpolation or extra transformation.',
    readZh: [
      'GDPNow 用 13 个 GDP 子成分与月度高频数据，结合桥接方程、因子模型与贝叶斯向量自回归，对当季实际 GDP 季环比折年增速做“即时预测”，可对照官方 GDP 初值、失业率、消费与利率观察预测误差与信息含量。',
      '季度内的读数会随新数据多次更新，季末最终值仍常与 BEA 初值有出入——它是模型预测，不是官方统计。'
    ],
    readEn: [
      'GDPNow combines 13 GDP subcomponents with monthly source data, bridge equations, factor models and Bayesian VARs to nowcast the current quarter’s annualized real GDP growth; compare with the official BEA advance print, unemployment, spending and rates to study forecast errors and information content.',
      'The nowcast is updated several times within a quarter and its final value often differs from the BEA advance estimate — it is a model projection, not official statistics.'
    ],
    limitsZh: [
      '快照只保留每个季度 BEA 初值发布前的“最后一次”即时预测值，不是季度内的全部修订路径；历史值可能随模型或源数据调整被重算；季环比折年率波动大，单季不能线性外推；序列自 2011Q3 开始，2026Q4 为当前季度的最新预测。'
    ],
    limitsEn: [
      'This snapshot keeps only the final nowcast before each BEA advance estimate, not the full intra-quarter revision path; history can be recalculated when models or source data change; annualized QoQ rates are volatile and one quarter does not extrapolate; the series starts in 2011Q3 and 2026Q4 is the latest projection for the current quarter.'
    ],
    series: [{ key: 'us', nameZh: '美国实际 GDP（GDPNow 即时预测）', nameEn: 'US real GDP (GDPNow nowcast)', unitZh: '%（季环比折年率）', unitEn: '% (QoQ annualized)', points: gdpnow.points }],
    sourceId: 'fred', code: 'FRED/GDPNOW', rawFile: gdpnow.rawFile, rawSha256: gdpnow.rawSha256
  },
  {
    id: 'fred-wei', group: 'economy', frequency: 'weekly', chartType: 'line-area',
    titleZh: '每周经济指数 WEI：美国高频经济活动（Lewis–Mertens–Stock，2008–2026）',
    titleEn: 'Weekly Economic Index (WEI): high-frequency US economic activity (Lewis–Mertens–Stock, 2008–2026)',
    shortZh: '每周经济指数 WEI', shortEn: 'Weekly Economic Index (WEI)',
    unitZh: '指数（按 GDP 四季度同比增速标定）', unitEn: 'index (scaled to 4-quarter GDP growth)',
    sourceZh: 'Federal Reserve Bank of Dallas / Lewis, Mertens & Stock — Weekly Economic Index（经 FRED 获取，序列 WEI）',
    sourceEn: 'Federal Reserve Bank of Dallas / Lewis, Mertens & Stock — Weekly Economic Index (via FRED, series WEI)',
    sourceUrl: 'https://fred.stlouisfed.org/series/WEI',
    licenseZh: 'FRED 引用条款；Weekly Economic Index 由 Daniel Lewis（纽约联储）、Karel Mertens（达拉斯联储）、James Stock（哈佛大学）编制，达拉斯联储发布，经 FRED 获取；署名 Lewis–Mertens–Stock / Dallas Fed / FRED；仅非商业展示，不批量再分发。',
    licenseEn: 'FRED citation terms; the Weekly Economic Index is developed by Daniel Lewis (FRB New York), Karel Mertens (FRB Dallas) and James Stock (Harvard), published by the Federal Reserve Bank of Dallas and retrieved via FRED; credit Lewis–Mertens–Stock / Dallas Fed / FRED; non-commercial display only, no bulk redistribution.',
    methodZh: 'FRED 序列 WEI（原始发布：Weekly Economic Index，Lewis–Mertens–Stock；达拉斯联储 dallasfed.org/research/wei）：10 个日度/周度高频序列的第一主成分，按 GDP 四季度同比增速标定，观测日为每周六，2008-01-05–2026-12-19；每周四发布初值并修订前几周；原始值保留，不插值、不做移动平均。',
    methodEn: 'FRED series WEI (original: Weekly Economic Index, Lewis–Mertens–Stock; Dallas Fed dallasfed.org/research/wei): first principal component of 10 daily/weekly high-frequency series, scaled to four-quarter GDP growth, weekly ending Saturday, 2008-01-05–2026-12-19; released each Thursday with revisions to prior weeks; raw values kept, no interpolation or smoothing.',
    readZh: [
      'WEI 把消费、劳动力市场与生产等 10 个高频序列压缩成一条“周度 GDP 同比”式读数：例如读数为 -2 表示若维持整季，GDP 同比可能低约 2%。',
      '常与初请失业金、消费、工业产出、政策利率对照，观察经济拐点与数据修订。'
    ],
    readEn: [
      'WEI distils 10 high-frequency consumer, labour and production series into a weekly read scaled like year-over-year GDP growth: e.g. -2 means GDP that quarter would be about 2% lower than a year earlier if the level persists.',
      'Pair with jobless claims, consumption, industrial production and policy rates to track turning points and revisions.'
    ],
    limitsZh: [
      'WEI 是统计模型（第一主成分）合成指数，不是官方 GDP；会随新周度数据、年度权重重估与输入口径调整（如 2026-12-17 Redbook 与预扣税改为实际口径）而变化；按四季度同比标定，不直接等于单季环比折年增速；非季调。'
    ],
    limitsEn: [
      'WEI is a statistical (first-principal-component) composite, not official GDP; it is revised with new weekly data, annual weight re-estimation and input definition changes (e.g. on 2026-12-17 Redbook and tax withholdings moved to real terms); it is scaled to 4-quarter GDP growth and not directly to QoQ annualized growth; not seasonally adjusted.'
    ],
    series: [{ key: 'us', nameZh: '美国', nameEn: 'United States', unitZh: '指数（按 GDP 四季度同比增速标定）', unitEn: 'index (scaled to 4-quarter GDP growth)', points: wei.points }],
    sourceId: 'fred', code: 'FRED/WEI', rawFile: wei.rawFile, rawSha256: wei.rawSha256
  }
];

const snapPath = path.join(ROOT, 'data', 'snapshots', DATE, 'indicators.json');
const snap = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
const newIds = new Set(indicators.map((x) => x.id));
snap.indicators = [...snap.indicators.filter((x) => !newIds.has(x.id)), ...indicators];
snap.retrievedAt = new Date().toISOString();
if (!/R79 GDPNow\/WEI/.test(snap.source || '')) {
  snap.source = `${snap.source}; R79 FRED GDPNow (Atlanta Fed) + WEI (Lewis-Mertens-Stock, Dallas Fed)`;
}
fs.writeFileSync(snapPath, JSON.stringify(snap, null, 2) + '\n', 'utf8');
console.log(`WROTE ${indicators.length} R79 indicators; snapshot total ${snap.indicators.length}`);