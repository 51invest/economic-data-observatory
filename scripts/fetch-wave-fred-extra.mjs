// Add 10 FRED macro/rates indicators to reach the 24-indicator local target.
// Reads the existing 14-indicator snapshot, fetches FRED CSV (no key), writes indicators.json (24).
// Run: node scripts/fetch-wave-fred-extra.mjs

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
const yoy = (points, decimals = 2) => {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    if (i < 12) continue;
    const prev = points[i - 12][1];
    if (!Number.isFinite(prev) || prev === 0) continue;
    out.push([points[i][0], round(((points[i][1] / prev) - 1) * 100, decimals)]);
  }
  return out;
};

const specs = {
  DGS10: { file: 'fred-DGS10.csv', days: 365 * 5 },
  DGS2: { file: 'fred-DGS2.csv', days: 365 * 5 },
  DFF: { file: 'fred-DFF.csv', days: 365 * 5 },
  CPIAUCSL: { file: 'fred-CPIAUCSL.csv', days: 0 },
  CPILFESL: { file: 'fred-CPILFESL.csv', days: 0 },
  INDPRO: { file: 'fred-INDPRO.csv', days: 0 },
  PAYEMS: { file: 'fred-PAYEMS.csv', days: 0 },
  UMCSENT: { file: 'fred-UMCSENT.csv', days: 0 },
  BAMLH0A0HYM2: { file: 'fred-BAMLH0A0HYM2.csv', days: 365 * 5 },
  DEXJPUS: { file: 'fred-DEXJPUS.csv', days: 365 * 5 }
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
const monthly10y = (pts) => {
  const lastDate = new Date(pts.at(-1)[0] + 'T00:00:00Z');
  lastDate.setUTCFullYear(lastDate.getUTCFullYear() - 10);
  const cutoff = lastDate.toISOString().slice(0, 10);
  return pts.filter(([d]) => d >= cutoff);
};
const payrollMoM = (pts) => {
  const out = [];
  for (let i = 1; i < pts.length; i++) out.push([pts[i][0], round(pts[i][1] - pts[i - 1][1], 0)]);
  const lastDate = new Date(out.at(-1)[0] + 'T00:00:00Z');
  lastDate.setUTCFullYear(lastDate.getUTCFullYear() - 5);
  const cutoff = lastDate.toISOString().slice(0, 10);
  return out.filter(([d]) => d >= cutoff);
};
const month10y = (pts) => {
  const lastDate = new Date(pts.at(-1)[0] + 'T00:00:00Z');
  lastDate.setUTCFullYear(lastDate.getUTCFullYear() - 10);
  const cutoff = lastDate.toISOString().slice(0, 10);
  return pts.filter(([d]) => d >= cutoff);
};
const licenseZh = '按 FRED 引用条款署名；原始序列为美国联邦公开数据；非商业展示。';
const licenseEn = 'Cited under FRED terms; original US federal public data; non-commercial display.';

const extras = [
  {
    id: 'us-10y', group: 'global', titleZh: '美国 10 年期国债收益率', titleEn: 'US 10-Year Treasury Yield',
    shortZh: '全球资产定价的锚：长端利率上行会压制高估值资产，也反映增长与通胀预期。',
    shortEn: 'The anchor for global asset pricing: higher long yields pressure long-duration assets and reflect growth/inflation expectations.',
    unitZh: '%', unitEn: '%', frequency: 'daily', chartType: 'line-area',
    sourceZh: 'FRED DGS10（原始发布：美国财政部 H.15）', sourceEn: 'FRED DGS10 (original publisher: US Treasury H.15)',
    sourceUrl: 'https://fred.stlouisfed.org/series/DGS10',
    methodZh: '取 FRED 日度 10 年期国债市场收益率（%），缺失值剔除、不插值；展示最近 5 年。',
    methodEn: 'Daily 10-year Treasury constant maturity yield from FRED; missing values dropped, no interpolation; last five years shown.',
    readZh: ['长端利率是估值分母：其他条件不变时，利率上升压低长久期资产估值。', '收益率曲线形态（10Y 与 2Y 之差）有时比单点水平更有信息量。', '名义收益率包含通胀预期与期限溢价，不能直接当作实际利率。'],
    readEn: ['Long yields are a discount-rate anchor: all else equal, higher yields compress long-duration valuations.', 'Curve shape (10Y minus 2Y) can carry more information than one point.', 'Nominal yields mix inflation expectations and term premium; they are not real rates.'],
    limitsZh: ['单日波动可能受拍卖、假期与流动性影响。', '不同期限/来源的收益率不能混用；FRED 为市场收盘口径。', '收益率曲线倒挂不等于立即衰退。'],
    limitsEn: ['Daily moves can reflect auctions, holidays and liquidity.', 'Do not mix maturities or sources; FRED is market-close convention.', 'An inverted curve is not an immediate recession signal.'],
    series: [{ key: 'dgs10', nameZh: '10 年期收益率', nameEn: '10Y yield', unitZh: '%', unitEn: '%', points: fred.DGS10 }]
  },
  {
    id: 'us-2y', group: 'global', titleZh: '美国 2 年期国债收益率', titleEn: 'US 2-Year Treasury Yield',
    shortZh: '对美联储政策路径最敏感的短端利率：常被视为市场对未来两年政策利率的投票。',
    shortEn: 'The short-end yield most sensitive to the Fed path, often read as a market vote on policy over the next two years.',
    unitZh: '%', unitEn: '%', frequency: 'daily', chartType: 'line-area',
    sourceZh: 'FRED DGS2（原始发布：美国财政部 H.15）', sourceEn: 'FRED DGS2 (original publisher: US Treasury H.15)',
    sourceUrl: 'https://fred.stlouisfed.org/series/DGS2',
    methodZh: '取 FRED 日度 2 年期国债市场收益率（%），缺失值剔除、不插值；展示最近 5 年。',
    methodEn: 'Daily 2-year Treasury constant maturity yield from FRED; missing values dropped, no interpolation; last five years shown.',
    readZh: ['2 年期收益率对政策预期变化最敏感，常领先政策利率调整。', '与 10 年期对照可观察曲线陡峭或倒挂。', '单日变化也可能来自流动性或避险交易，不全是政策预期。'],
    readEn: ['The 2-year yield is most sensitive to policy expectations and often leads policy moves.', 'Compare with 10Y to see curve steepening or inversion.', 'Daily moves can reflect liquidity or safe-haven trades, not only policy expectations.'],
    limitsZh: ['不是政策利率本身；两者之间还有期限溢价与预期误差。', '数据为收盘口径，不对应盘中交易。', '曲线关系会随制度与市场结构变化。'],
    limitsEn: ['Not the policy rate itself; term premium and forecast errors remain.', 'Close-of-day series, not intraday.', 'Curve relationships change with institutions and market structure.'],
    series: [{ key: 'dgs2', nameZh: '2 年期收益率', nameEn: '2Y yield', unitZh: '%', unitEn: '%', points: fred.DGS2 }]
  },
  {
    id: 'fed-funds', group: 'global', titleZh: '联邦基金有效利率', titleEn: 'Effective Federal Funds Rate',
    shortZh: '美国银行间隔夜拆借的实际成交利率，是观察货币政策松紧的最直接短端读数。',
    shortEn: 'The effective overnight interbank rate in the US — the most direct short-end read on policy tightness.',
    unitZh: '%', unitEn: '%', frequency: 'daily', chartType: 'step-line',
    sourceZh: 'FRED DFF（原始发布：纽约联储 / 美联储）', sourceEn: 'FRED DFF (original publisher: Federal Reserve Bank of New York / Federal Reserve)',
    sourceUrl: 'https://fred.stlouisfed.org/series/DFF',
    methodZh: '取 FRED 日度有效联邦基金利率（%），缺失值剔除、不插值；展示最近 5 年。',
    methodEn: 'Daily effective federal funds rate from FRED; missing values dropped, no interpolation; last five years shown.',
    readZh: ['这是实际成交利率，通常贴近美联储目标区间。', '加息/降息周期中呈台阶式变化；观察实际利率与通胀之差更有意义。', '短端政策利率影响全球美元流动性与风险资产折现率。'],
    readEn: ['This is the transacted rate and usually sits inside the Fed target range.', 'It moves in steps across hiking/cutting cycles; compare with inflation for real policy stance.', 'The policy rate feeds global dollar liquidity and discount rates.'],
    limitsZh: ['不是长期利率，也不包含期限溢价。', '政策变化有滞后传导，不能直接预测资产价格。', '实际利率需用通胀预期或已实现通胀另行计算。'],
    limitsEn: ['Not a long-term rate and carries no term premium.', 'Policy transmission lags; do not use it to forecast asset prices.', 'Real policy rate needs an inflation measure calculated separately.'],
    series: [{ key: 'dff', nameZh: '有效联邦基金利率', nameEn: 'Effective fed funds rate', unitZh: '%', unitEn: '%', points: fred.DFF }]
  },
  {
    id: 'us-cpi-yoy', group: 'real', titleZh: '美国 CPI 同比', titleEn: 'US CPI Inflation (YoY)',
    shortZh: '居民消费价格总指数同比：衡量整体通胀压力，也是政策与居民体感的核心变量。',
    shortEn: 'Headline consumer price inflation year over year — the broad inflation gauge watched by policy and households.',
    unitZh: '%', unitEn: '%', frequency: 'monthly', chartType: 'line-area',
    sourceZh: 'FRED CPIAUCSL（原始发布：美国劳工统计局 BLS）', sourceEn: 'FRED CPIAUCSL (original publisher: US Bureau of Labor Statistics)',
    sourceUrl: 'https://fred.stlouisfed.org/series/CPIAUCSL',
    methodZh: '取 FRED 月度 CPI-U 季调指数，按同月去年计算同比变化（%），保留两位小数；缺失月不插值；展示最近 10 年。',
    methodEn: 'Monthly seasonally adjusted CPI-U index from FRED; YoY computed against the same month a year earlier, two decimals; no interpolation; last ten years shown.',
    readZh: ['同比变化受基期影响：去年基数低时同比容易显得高。', '看趋势与分项（能源、食品、房租、服务）比看单月总表更有信息量。', '整体 CPI 包含波动较大的能源与食品，核心 CPI 用于观察更持久的压力。'],
    readEn: ['YoY is base-dependent: a low base a year ago can inflate the print.', 'Trends and components (energy, food, shelter, services) beat one headline number.', 'Headline includes volatile energy/food; core is watched for persistent pressure.'],
    limitsZh: ['CPI 篮子权重与租金口径有滞后，不能代表每个人的体感。', '季调因子会随年度更新并修订历史。', '同比不是通胀预期。'],
    limitsEn: ['Basket weights and shelter definitions lag; not every household’s experience.', 'Seasonal factors are revised annually and history can change.', 'YoY is not an inflation expectation.'],
    series: [{ key: 'cpi-yoy', nameZh: 'CPI 同比', nameEn: 'CPI YoY', unitZh: '%', unitEn: '%', points: month10y(yoy(fred.CPIAUCSL)) }]
  },
  {
    id: 'us-core-cpi-yoy', group: 'real', titleZh: '美国核心 CPI 同比', titleEn: 'US Core CPI Inflation (YoY)',
    shortZh: '剔除食品与能源的 CPI 同比：更接近通胀的持续性成分，但仍含房租滞后。',
    shortEn: 'CPI ex food and energy year over year — closer to persistent inflation, though shelter still lags.',
    unitZh: '%', unitEn: '%', frequency: 'monthly', chartType: 'line-area',
    sourceZh: 'FRED CPILFESL（原始发布：美国劳工统计局 BLS）', sourceEn: 'FRED CPILFESL (original publisher: US Bureau of Labor Statistics)',
    sourceUrl: 'https://fred.stlouisfed.org/series/CPILFESL',
    methodZh: '取 FRED 月度核心 CPI 季调指数，按同月去年计算同比变化（%），保留两位小数；缺失月不插值；展示最近 10 年。',
    methodEn: 'Monthly seasonally adjusted core CPI index from FRED; YoY against same month a year earlier, two decimals; no interpolation; last ten years shown.',
    readZh: ['核心通胀用来区分持久压力与短期能源/食品冲击。', '房租与医疗服务权重高、变化慢，使核心通胀更平滑。', '政策与市场更关注核心通胀的趋势，而非单月跳变。'],
    readEn: ['Core separates persistent pressure from short-lived energy/food shocks.', 'Large, slow-moving shelter and medical weights make core smoother.', 'Policy and markets watch the core trend rather than one monthly jump.'],
    limitsZh: ['剔除能源与食品不等于预测整体通胀方向。', '租金口径滞后于实时租金，可能低估或高估转折速度。', '指数修订会改变历史同比。'],
    limitsEn: ['Excluding energy and food does not forecast headline direction.', 'Shelter definitions lag real-time rents and can delay turning points.', 'Index revisions change historical YoY.'],
    series: [{ key: 'core-cpi-yoy', nameZh: '核心 CPI 同比', nameEn: 'Core CPI YoY', unitZh: '%', unitEn: '%', points: month10y(yoy(fred.CPILFESL)) }]
  },
  {
    id: 'us-industrial-yoy', group: 'real', titleZh: '美国工业产出同比', titleEn: 'US Industrial Production (YoY)',
    shortZh: '制造业、矿业与公用事业的实际产出同比：观察实体生产活动冷热的同步指标。',
    shortEn: 'Real output of manufacturing, mining and utilities year over year — a coincident read on the physical economy.',
    unitZh: '%', unitEn: '%', frequency: 'monthly', chartType: 'line-area',
    sourceZh: 'FRED INDPRO（原始发布：美联储理事会 G.17）', sourceEn: 'FRED INDPRO (original publisher: Federal Reserve Board G.17)',
    sourceUrl: 'https://fred.stlouisfed.org/series/INDPRO',
    methodZh: '取 FRED 月度工业产出指数（2017=100），按同月去年计算同比变化（%）；缺失月不插值；展示最近 10 年。',
    methodEn: 'Monthly industrial production index (2017=100) from FRED; YoY against same month a year earlier; no interpolation; last ten years shown.',
    readZh: ['工业产出更贴近商品生产与库存周期，不代表服务业。', '同比平滑了单月天气与罢工扰动，但仍受基期影响。', '与制造业 PMI、耐用品订单等领先指标搭配观察更有意义。'],
    readEn: ['Industrial production is closer to goods and inventory cycles, not services.', 'YoY smooths weather or strike noise but remains base-dependent.', 'Pair with leading indicators such as manufacturing PMI and durable-goods orders.'],
    limitsZh: ['指数权重与产能变化会定期修订。', '单一国家产出不反映全球供应链与进口竞争。', '同比不是工业利润，价格与成本未计入。'],
    limitsEn: ['Weights and capacity are revised periodically.', 'One country’s output ignores global supply chains and import competition.', 'Output is not profit; prices and costs are excluded.'],
    series: [{ key: 'indpro-yoy', nameZh: '工业产出同比', nameEn: 'Industrial production YoY', unitZh: '%', unitEn: '%', points: month10y(yoy(fred.INDPRO)) }]
  },
  {
    id: 'us-payrolls', group: 'real', titleZh: '美国非农新增就业', titleEn: 'US Nonfarm Payroll Change',
    shortZh: '非农就业人数的月度变化（初值）：劳动力市场动能的高频风向标，但常被大幅修订。',
    shortEn: 'Monthly change in nonfarm payrolls (first print) — a high-frequency labour-market gauge that is often heavily revised.',
    unitZh: '千人', unitEn: 'thousands', frequency: 'monthly', chartType: 'line-area',
    sourceZh: 'FRED PAYEMS（原始发布：美国劳工统计局 BLS）', sourceEn: 'FRED PAYEMS (original publisher: US Bureau of Labor Statistics)',
    sourceUrl: 'https://fred.stlouisfed.org/series/PAYEMS',
    methodZh: '取 FRED 月度非农就业总人数（千人，季调），计算相邻月差值得新增就业；展示最近 5 年；历史修订会同步调整。',
    methodEn: 'Monthly seasonally adjusted total nonfarm payrolls (thousands) from FRED; month-over-month change computed; last five years shown; historical revisions flow through.',
    readZh: ['新增就业与失业率一起看：就业增长放缓但失业率未升，可能是劳动力供给收缩。', '初值常被上修或下修，单月波动不要过度解读。', '三个月均值比单月更稳定。'],
    readEn: ['Read payrolls with unemployment: slower job growth with stable unemployment may signal shrinking labour supply.', 'First prints are often revised; do not over-read one month.', 'A three-month average is steadier than a single month.'],
    limitsZh: ['非农不含农业与自雇，不能代表全部就业。', '企业调查与家庭调查口径不同，可能背离。', '数据会随年度基准修订回溯调整。'],
    limitsEn: ['Nonfarm excludes agriculture and self-employment.', 'Establishment and household surveys can diverge.', 'Annual benchmark revisions change history.'],
    series: [{ key: 'payrolls', nameZh: '非农新增就业', nameEn: 'Payroll change', unitZh: '千人', unitEn: 'thousands', points: payrollMoM(fred.PAYEMS) }]
  },
  {
    id: 'us-sentiment', group: 'real', titleZh: '密歇根大学消费者信心指数', titleEn: 'University of Michigan Consumer Sentiment',
    shortZh: '消费者对经济与财务状况的主观评价：消费意愿的领先温度计之一，但不等同于实际支出。',
    shortEn: 'Consumers’ subjective view of the economy and finances — a leading gauge of spending intent, not spending itself.',
    unitZh: '指数（1966Q1 = 100）', unitEn: 'index (1966Q1 = 100)', frequency: 'monthly', chartType: 'line-area',
    sourceZh: 'FRED UMCSENT（原始发布：密歇根大学消费者调查）', sourceEn: 'FRED UMCSENT (original publisher: University of Michigan Surveys of Consumers)',
    sourceUrl: 'https://fred.stlouisfed.org/series/UMCSENT',
    methodZh: '取 FRED 月度消费者信心指数（1966 年一季度 = 100），缺失月不插值；展示最近 10 年。',
    methodEn: 'Monthly consumer sentiment index (1966Q1 = 100) from FRED; missing months not interpolated; last ten years shown.',
    readZh: ['信心指数反映预期与财务感受，通常领先消费倾向而非精确领先消费额。', '关注分项：当前状况与未来预期、通胀预期与收入预期。', '与零售销售、实际收入一起看，避免把“感觉差”等同于“不消费”。'],
    readEn: ['Sentiment reflects expectations and finances; it leans on spending propensity, not exact outlays.', 'Watch components: current conditions, expectations, inflation and income expectations.', 'Pair with retail sales and real income; bad mood is not the same as no spending.'],
    limitsZh: ['调查样本有限，党派与媒体情绪会影响回答。', '主观指数不能直接换算为 GDP 或消费金额。', '数据可能被修订。'],
    limitsEn: ['Small survey sample; partisanship and media mood affect answers.', 'Subjective index does not map directly into GDP or spending amounts.', 'Values can be revised.'],
    series: [{ key: 'sentiment', nameZh: '消费者信心指数', nameEn: 'Consumer sentiment', unitZh: '指数', unitEn: 'index', points: month10y(fred.UMCSENT) }]
  },
  {
    id: 'hy-spread', group: 'market', titleZh: '美国高收益债利差', titleEn: 'US High-Yield Credit Spread',
    shortZh: '高收益债相对国债的期权调整利差：信用风险定价与风险偏好的实时温度计。',
    shortEn: 'Option-adjusted spread of US high-yield bonds over Treasuries — a real-time gauge of credit risk pricing and risk appetite.',
    unitZh: '百分点', unitEn: 'percentage points', frequency: 'daily', chartType: 'line-area',
    sourceZh: 'FRED BAMLH0A0HYM2（原始发布：ICE BofA）', sourceEn: 'FRED BAMLH0A0HYM2 (original publisher: ICE BofA)',
    sourceUrl: 'https://fred.stlouisfed.org/series/BAMLH0A0HYM2',
    methodZh: '取 FRED 日度 ICE BofA 美国高收益债券期权调整利差（%），缺失值剔除、不插值；展示最近 5 年。',
    methodEn: 'Daily ICE BofA US High Yield option-adjusted spread from FRED; missing values dropped, no interpolation; last five years shown.',
    readZh: ['利差走阔表示市场要求更高补偿，常与风险厌恶、融资收紧同时出现。', '利差极窄时风险溢价低，但不代表马上反转。', '与 VIX、股票波动率对照可辨别压力是信用主导还是股票主导。'],
    readEn: ['Wider spreads mean investors demand more compensation, often alongside risk aversion and tighter financing.', 'Tight spreads mean low risk premium, not an immediate reversal signal.', 'Compare with VIX and equity volatility to see whether stress is credit- or equity-led.'],
    limitsZh: ['指数构成与久期会变化，历史可比性有限。', '期权调整利差依赖模型假设，不是违约概率本身。', '数据为收盘口径，滞后于盘中情绪。'],
    limitsEn: ['Index composition and duration change, limiting history comparability.', 'OAS relies on model assumptions and is not a default probability.', 'Close-of-day series lags intraday sentiment.'],
    series: [{ key: 'hy-spread', nameZh: '高收益债利差', nameEn: 'High-yield OAS', unitZh: '百分点', unitEn: 'pp', points: fred.BAMLH0A0HYM2 }]
  },
  {
    id: 'usdjpy', group: 'global', titleZh: '美元兑日元', titleEn: 'USD/JPY Exchange Rate',
    shortZh: '全球最重要的套息交易货币对之一：反映美日利差、风险偏好与日本政策边界。',
    shortEn: 'One of the world’s key carry-trade pairs, reflecting US–Japan rate differentials, risk appetite and Japanese policy boundaries.',
    unitZh: '日元/美元', unitEn: 'JPY per USD', frequency: 'daily', chartType: 'line-area',
    sourceZh: 'FRED DEXJPUS（原始发布：美联储 H.10）', sourceEn: 'FRED DEXJPUS (original publisher: Federal Reserve H.10)',
    sourceUrl: 'https://fred.stlouisfed.org/series/DEXJPUS',
    methodZh: '取 FRED 日度美元兑日元汇率（日元/美元），缺失值剔除、不插值；展示最近 5 年。',
    methodEn: 'Daily USD/JPY rate (JPY per USD) from FRED; missing values dropped, no interpolation; last five years shown.',
    readZh: ['数值上升表示美元相对日元升值（1 美元换更多日元），通常伴随美日利差扩大。', '日元常被视为低息融资货币，风险偏好变化会通过套息交易影响该货币对。', '单边急动可能触发官方口头或实际干预风险，需要关注政策边界。'],
    readEn: ['A higher value means a stronger dollar (more yen per dollar), often alongside wider US–Japan rate gaps.', 'The yen is often a low-yield funding currency; risk appetite moves it through carry trades.', 'Sharp one-way moves raise intervention risk; watch policy boundaries.'],
    limitsZh: ['汇率是相对价格，不能只看美元因素。', '数据为纽约联储 noon buying rate 口径，与盘中报价略有差异。', '利差不能线性预测汇率。'],
    limitsEn: ['An exchange rate is a relative price; dollar factors alone are insufficient.', 'Series is the New York Fed noon buying rate, slightly different from intraday quotes.', 'Rate differentials do not map linearly into FX.'],
    series: [{ key: 'usdjpy', nameZh: '美元兑日元', nameEn: 'USD/JPY', unitZh: '日元/美元', unitEn: 'JPY/USD', points: fred.DEXJPUS }]
  }
];

const snapFile = path.join(SNAP_DIR, 'indicators.json');
const base = fs.existsSync(snapFile) ? JSON.parse(fs.readFileSync(snapFile, 'utf8')) : { indicators: [] };
const newIds = new Set(extras.map((item) => item.id));
const merged = [...(base.indicators ?? []).filter((item) => !newIds.has(item.id)), ...extras];
fs.writeFileSync(snapFile, JSON.stringify({ schemaVersion: base.schemaVersion ?? '1', snapshotId: SNAPSHOT_DATE, retrievedAt: new Date().toISOString(), indicators: merged }, null, 2) + '\n', 'utf8');
console.log('written', snapFile, merged.length, 'indicators');