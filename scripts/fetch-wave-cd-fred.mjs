// Wave C/D supplement: add 5 public FRED rate/inflation-expectation/equity/commodity indicators
// to reach the 29-indicator ceiling. Reads existing snapshot and merges by id.
// Run: node scripts/fetch-wave-cd-fred.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SNAPSHOT_DATE = '2026-12-22';
const RAW_DIR = path.join(ROOT, 'data', 'raw', SNAPSHOT_DATE);
const SNAP_DIR = path.join(ROOT, 'data', 'snapshots', SNAPSHOT_DATE);
fs.mkdirSync(RAW_DIR, { recursive: true });
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36';

async function fetchText(url, retries = 3) {
  let lastErr;
  for (let i = 1; i <= retries; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (!text || text.length < 20) throw new Error('empty');
      return text;
    } catch (e) {
      lastErr = e;
      if (i < retries) await new Promise((r) => setTimeout(r, 1000 * i));
    }
  }
  throw new Error(`fetch failed ${url}: ${lastErr?.message}`);
}
const parseFred = (csv) => {
  const out = [];
  for (const line of csv.trim().split(/\r?\n/).slice(1)) {
    const [date, raw] = line.split(',');
    if (!date || raw == null) continue;
    const v = Number(raw);
    if (Number.isFinite(v)) out.push([date, v]);
  }
  return out;
};
const tailDays = (points, days) => {
  const last = new Date(points.at(-1)[0] + 'T00:00:00Z').getTime();
  const cutoff = last - days * 86400000;
  return points.filter(([d]) => new Date(d + 'T00:00:00Z').getTime() >= cutoff);
};
const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

const specs = {
  T10Y3M: { file: 'fred-T10Y3M.csv', days: 365 * 5 },
  DGS30: { file: 'fred-DGS30.csv', days: 365 * 5 },
  T5YIE: { file: 'fred-T5YIE.csv', days: 365 * 5 },
  DHHNGSP: { file: 'fred-DHHNGSP.csv', days: 365 * 5 },
  NASDAQCOM: { file: 'fred-NASDAQCOM.csv', days: 365 * 5 }
};
const fred = {};
for (const [id, cfg] of Object.entries(specs)) {
  const csv = await fetchText(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}`);
  fs.writeFileSync(path.join(RAW_DIR, cfg.file), csv);
  const pts = parseFred(csv);
  if (!pts.length) throw new Error(`FRED ${id} empty`);
  fred[id] = cfg.days ? tailDays(pts, cfg.days) : pts;
  console.log('fred', id, pts.length, 'window', fred[id].length, fred[id].at(-1));
}
const licenseZh = '按 FRED 引用条款署名；原始序列为美国联邦公开数据；非商业展示。';
const licenseEn = 'Cited under FRED terms; original US federal public data; non-commercial display.';

const extras = [
  {
    id: 'us-30y', group: 'market', titleZh: '美国 30 年期国债收益率', titleEn: 'US 30-Year Treasury Yield',
    shortZh: '超长期无风险利率：对长期通胀、财政供给与期限溢价最敏感的一端。',
    shortEn: 'The ultra-long risk-free rate — the maturity most sensitive to long-run inflation, Treasury supply and term premium.',
    unitZh: '%', unitEn: '%', frequency: 'daily', chartType: 'line-area',
    sourceZh: 'FRED DGS30（原始发布：美联储 H.15）', sourceEn: 'FRED DGS30 (original publisher: Federal Reserve H.15)',
    sourceUrl: 'https://fred.stlouisfed.org/series/DGS30',
    methodZh: '取 FRED 日度 30 年期美国国债市场收益率（%），缺失交易日剔除、不插值；展示最近 5 年。',
    methodEn: 'Daily 30-year US Treasury constant-maturity yield from FRED; non-trading days dropped, no interpolation; last five years shown.',
    readZh: ['长端收益率同时包含政策利率预期、通胀预期与期限溢价，不能只归因于降息预期。', '与 10 年、2 年收益率一起看曲线形态：长端上行可能是增长预期，也可能是财政/通胀风险溢价。', '对股票估值与长期按揭、企业债定价更相关的是长端实际利率，而非单日名义利率。'],
    readEn: ['Long yields mix policy expectations, inflation expectations and term premium; do not attribute them to rate-cut hopes alone.', 'Read with 10y and 2y to see curve shape: a higher long end may be growth hopes or fiscal/inflation risk premium.', 'Equity valuations and long-term mortgages/corporate debt are more linked to long real yields than one nominal print.'],
    limitsZh: ['收益率不是债券总回报：久期、票息与信用利差都会影响持有收益。', '期限溢价不可直接观测，只能通过模型估计。', '名义利率受通胀补偿影响，不能当作实际增长预测。'],
    limitsEn: ['A yield is not total bond return: duration, coupons and credit spreads matter.', 'Term premium is unobserved and model-estimated.', 'Nominal yields include inflation compensation; they are not a real growth forecast.'],
    series: [{ key: 'dgs30', nameZh: '30 年期收益率', nameEn: '30y yield', unitZh: '%', unitEn: '%', points: fred.DGS30 }]
  },
  {
    id: 'term-spread-10y3m', group: 'market', titleZh: '美国 10 年—3 个月期限利差', titleEn: 'US 10Y–3M Treasury Spread',
    shortZh: '10 年期与 3 个月国债收益率之差：纽约联储衰退模型使用的经典曲线指标。',
    shortEn: '10-year minus 3-month Treasury yield — the classic curve gauge used in the New York Fed recession model.',
    unitZh: '百分点', unitEn: 'percentage points', frequency: 'daily', chartType: 'line-area',
    sourceZh: 'FRED T10Y3M（原始发布：美联储 H.15）', sourceEn: 'FRED T10Y3M (original publisher: Federal Reserve H.15)',
    sourceUrl: 'https://fred.stlouisfed.org/series/T10Y3M',
    methodZh: '取 FRED 日度 10 年期减 3 个月国债收益率差（%），缺失交易日剔除、不插值；展示最近 5 年。',
    methodEn: 'Daily 10-year minus 3-month Treasury yield spread from FRED; non-trading days dropped, no interpolation; last five years shown.',
    readZh: ['倒挂（负值）是历史衰退前兆之一，但领先时间不固定，也可能出现假警报。', '3 个月端更贴近政策利率，10 年端包含增长与通胀预期；两者之差反映市场对政策路径的定价。', '看连续倒挂与倒挂后的重新转正，比看单日是否转负更稳健。'],
    readEn: ['An inversion (negative) is one historical recession precursor, but lead times vary and false alarms occur.', 'The 3-month end tracks policy; the 10-year end embeds growth/inflation views; the gap prices the expected policy path.', 'Sustained inversion and the subsequent re-steepening are steadier reads than one day below zero.'],
    limitsZh: ['倒挂不是机械的卖出/衰退定时器。', '期限溢价与全球避险资金会改变长端，使不同周期的利差不可直接比较。', '数据为收盘口径，且可能因节假日缺失而中断。'],
    limitsEn: ['Inversion is not a mechanical recession timer or sell signal.', 'Term premium and global safe-haven flows move the long end, limiting cross-cycle comparison.', 'Close-of-day series can have holiday gaps.'],
    series: [{ key: 't10y3m', nameZh: '10Y-3M 利差', nameEn: '10Y–3M spread', unitZh: '百分点', unitEn: 'pp', points: fred.T10Y3M }]
  },
  {
    id: 'us-breakeven-5y', group: 'real', titleZh: '美国 5 年盈亏平衡通胀率', titleEn: 'US 5-Year Breakeven Inflation Rate',
    shortZh: '5 年期名义国债与通胀保值债券（TIPS）收益率之差：市场交易出来的中期通胀补偿。',
    shortEn: 'The gap between 5-year nominal Treasuries and TIPS — the market-priced medium-term inflation compensation.',
    unitZh: '%', unitEn: '%', frequency: 'daily', chartType: 'line-area',
    sourceZh: 'FRED T5YIE（原始发布：美联储 H.15 / 美国财政部）', sourceEn: 'FRED T5YIE (original publisher: Federal Reserve H.15 / US Treasury)',
    sourceUrl: 'https://fred.stlouisfed.org/series/T5YIE',
    methodZh: '取 FRED 日度 5 年盈亏平衡通胀率（%），缺失交易日剔除、不插值；展示最近 5 年。',
    methodEn: 'Daily 5-year breakeven inflation rate from FRED; non-trading days dropped, no interpolation; last five years shown.',
    readZh: ['它等于名义收益率减 TIPS 实际收益率，是市场定价而非调查预期。', '其中包含通胀风险补偿与 TIPS 流动性溢价，不是纯粹的“通胀预测”。', '与 5 年 5 年远期通胀、消费者调查和核心 CPI 对照，判断预期是否失锚。'],
    readEn: ['It is nominal yield minus TIPS real yield — a market price, not a survey forecast.', 'It includes inflation risk compensation and TIPS liquidity premium, so it is not a pure inflation forecast.', 'Compare with 5y5y forward, consumer surveys and core CPI to judge whether expectations are anchored.'],
    limitsZh: ['TIPS 市场流动性较薄，压力时期利差会被流动性扭曲。', '能源价格与供给冲击会迅速改变盈亏平衡，但不一定传导至核心通胀。', '不能直接外推为未来实际 CPI 路径。'],
    limitsEn: ['TIPS liquidity is thinner and can distort breakevens in stress.', 'Energy and supply shocks move breakevens quickly without necessarily reaching core inflation.', 'Do not extrapolate it as the realized CPI path.'],
    series: [{ key: 'breakeven-5y', nameZh: '5 年盈亏平衡通胀率', nameEn: '5y breakeven', unitZh: '%', unitEn: '%', points: fred.T5YIE }]
  },
  {
    id: 'us-natural-gas', group: 'global', titleZh: '美国 Henry Hub 天然气现货价', titleEn: 'US Henry Hub Natural Gas Spot Price',
    shortZh: '美国天然气现货基准价：受天气、库存、出口液化能力与页岩供给共同驱动的能源价格。',
    shortEn: 'The US Henry Hub spot benchmark — driven by weather, storage, LNG export capacity and shale supply.',
    unitZh: '美元/百万英热单位', unitEn: 'USD/MMBtu', frequency: 'daily', chartType: 'line-area',
    sourceZh: 'FRED DHHNGSP（原始发布：美国能源信息署 EIA）', sourceEn: 'FRED DHHNGSP (original publisher: US Energy Information Administration EIA)',
    sourceUrl: 'https://fred.stlouisfed.org/series/DHHNGSP',
    methodZh: '取 FRED 日度 Henry Hub 天然气现货价（美元/百万英热单位），缺失交易日剔除、不插值；展示最近 5 年。',
    methodEn: 'Daily Henry Hub natural gas spot price (USD/MMBtu) from FRED; non-trading days dropped, no interpolation; last five years shown.',
    readZh: ['天然气价格对天气与库存极度敏感，季节性波动远高于原油。', '与电价、化肥、工业用气和 LNG 出口利润相关，是能源—通胀链条的一环。', '美国 Henry Hub 与欧洲 TTF、亚洲 JKM 存在区域价差，不能直接混用。'],
    readEn: ['Gas prices are highly sensitive to weather and storage; seasonality is much stronger than in crude oil.', 'They feed electricity, fertilizer, industrial gas and LNG export margins — one link in the energy–inflation chain.', 'Henry Hub differs from Europe TTF and Asia JKM; regional prices are not interchangeable.'],
    limitsZh: ['现货价格波动极大，单日数据不具代表性。', '美国市场相对封闭，不能代表全球天然气价格。', '单位是美元/百万英热单位，不能与原油的美元/桶直接比较。'],
    limitsEn: ['Spot prices are volatile; one day is not representative.', 'The US market is relatively isolated and not a global benchmark.', 'USD/MMBtu cannot be directly compared with USD/barrel crude.'],
    series: [{ key: 'henry-hub', nameZh: 'Henry Hub 现货价', nameEn: 'Henry Hub spot', unitZh: '美元/MMBtu', unitEn: 'USD/MMBtu', points: fred.DHHNGSP }]
  },
  {
    id: 'nasdaq-composite', group: 'market', titleZh: '纳斯达克综合指数', titleEn: 'Nasdaq Composite Index',
    shortZh: '以科技与成长股为主的美国宽基指数：观察全球风险偏好与成长股估值的一扇窗。',
    shortEn: 'A broad US index heavy in technology and growth stocks — a window onto global risk appetite and growth valuations.',
    unitZh: '点', unitEn: 'index points', frequency: 'daily', chartType: 'line-area',
    sourceZh: 'FRED NASDAQCOM（原始发布：纳斯达克 OMX）', sourceEn: 'FRED NASDAQCOM (original publisher: Nasdaq OMX)',
    sourceUrl: 'https://fred.stlouisfed.org/series/NASDAQCOM',
    methodZh: '取 FRED 日度纳斯达克综合指数收盘点位，缺失交易日剔除、不插值；展示最近 5 年。',
    methodEn: 'Daily Nasdaq Composite close from FRED; non-trading days dropped, no interpolation; last five years shown.',
    readZh: ['指数由权重股主导，少数大型科技股可以显著影响整体涨跌。', '与标普 500、罗素 2000 对照，可观察大盘成长与小盘价值之间的相对表现。', '高估值成长股对实际利率变化更敏感，适合与 10 年期实际收益率一起看。'],
    readEn: ['The index is weight-driven; a few mega-cap tech names can dominate moves.', 'Compare with S&P 500 and Russell 2000 to see large-growth versus small-value leadership.', 'High-multiple growth stocks are more sensitive to real rates; pair with the 10-year real yield.'],
    limitsZh: ['价格指数不含股息，不能代表总回报。', '成分与权重会调整，历史点位不完全可比。', '单一点位不反映估值、盈利或市场集中度。'],
    limitsEn: ['A price index excludes dividends and is not total return.', 'Constituents and weights change, limiting historical comparability.', 'A level says nothing about valuation, earnings or concentration.'],
    series: [{ key: 'nasdaq', nameZh: '纳斯达克综合指数', nameEn: 'Nasdaq Composite', unitZh: '点', unitEn: 'points', points: fred.NASDAQCOM }]
  }
];

const snapFile = path.join(SNAP_DIR, 'indicators.json');
const base = fs.existsSync(snapFile) ? JSON.parse(fs.readFileSync(snapFile, 'utf8')) : { indicators: [] };
const newIds = new Set(extras.map((item) => item.id));
const merged = [...(base.indicators ?? []).filter((item) => !newIds.has(item.id)), ...extras];
fs.writeFileSync(snapFile, JSON.stringify({ schemaVersion: base.schemaVersion ?? '1', snapshotId: SNAPSHOT_DATE, retrievedAt: new Date().toISOString(), indicators: merged }, null, 2) + '\n', 'utf8');
console.log('written', snapFile, merged.length, 'indicators');