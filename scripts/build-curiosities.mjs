// Generate curiosities.json (weird but real pairings + computed descriptive stats) from observatory snapshots + registry.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const reg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data-sources', 'registry.json'), 'utf8'));
const snaps = ['2026-12-22', '2026-12-29'].map((d) => path.join(ROOT, 'data', 'snapshots', d, 'indicators.json')).filter((p) => fs.existsSync(p));
const inds = new Map();
for (const f of snaps) for (const x of JSON.parse(fs.readFileSync(f, 'utf8')).indicators || []) inds.set(x.id, x);
const regMap = new Map(reg.indicators.map((x) => [x.id, x]));
const avgAnnual = (ind, exact) => {
  const s = ind.series?.[0]; if (!s) return new Map();
  const m = new Map();
  for (const [d, v] of s.points || []) {
    if (v == null || !Number.isFinite(Number(v))) continue;
    const key = /^\d{4}$/.test(String(d)) ? String(d) : String(d).slice(0, 4);
    if (!m.has(key)) m.set(key, []);
    m.get(key).push(Number(v));
  }
  const out = new Map();
  for (const [y, arr] of m) out.set(y, arr.reduce((a, b) => a + b, 0) / arr.length);
  return out;
};
const corr = (a, b) => {
  const n = a.length; if (n < 5) return null;
  const ma = a.reduce((s, v) => s + v, 0) / n, mb = b.reduce((s, v) => s + v, 0) / n;
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < n; i++) { const x = a[i] - ma, y = b[i] - mb; num += x * y; da += x * x; db += y * y; }
  return da > 0 && db > 0 ? Math.round((num / Math.sqrt(da * db)) * 100) / 100 : null;
};
const pairs = [
  ['work-minutes-eggs','us-cpi-yoy','鸡蛋工时 vs 通胀','Egg work-minutes vs inflation'],
  ['work-minutes-coffee','us-cpi-yoy','咖啡工时 vs 通胀','Coffee work-minutes vs inflation'],
  ['work-minutes-milk','us-cpi-yoy','牛奶工时 vs 通胀','Milk work-minutes vs inflation'],
  ['work-minutes-gasoline','crude-oil','汽油工时 vs 原油','Gasoline work-minutes vs crude oil'],
  ['work-minutes-gasoline','us-cpi-yoy','汽油工时 vs 通胀','Gasoline work-minutes vs inflation'],
  ['work-minutes-bread','us-cpi-yoy','面包工时 vs 通胀','Bread work-minutes vs inflation'],
  ['price-eggs','wage-ahe','鸡蛋价格 vs 平均时薪','Egg prices vs average hourly earnings'],
  ['price-coffee','wage-ahe','咖啡价格 vs 平均时薪','Coffee prices vs average hourly earnings'],
  ['price-milk','wage-ahe','牛奶价格 vs 平均时薪','Milk prices vs average hourly earnings'],
  ['price-gasoline','wage-ahe','汽油价格 vs 平均时薪','Gasoline prices vs average hourly earnings'],
  ['price-gasoline','crude-oil','汽油零售价 vs 原油价格','Retail gasoline vs crude oil'],
  ['price-bread','wage-ahe','面包价格 vs 平均时薪','Bread prices vs average hourly earnings'],
  ['price-bananas','wage-ahe','香蕉价格 vs 平均时薪','Banana prices vs average hourly earnings'],
  ['wage-ahe','us-cpi-yoy','平均时薪 vs 通胀','Average hourly earnings vs inflation'],
  ['us-cpi-yoy','fed-funds','通胀 vs 联邦基金利率','Inflation vs federal funds rate'],
  ['us-cpi-yoy','us-10y','通胀 vs 10 年期国债收益率','Inflation vs 10-year Treasury yield'],
  ['us-cpi-yoy','t10y2y','通胀 vs 10Y–2Y 利差','Inflation vs 10Y–2Y spread'],
  ['us-unemployment','us-cpi-yoy','失业率 vs 通胀','Unemployment vs inflation'],
  ['vix','us-unemployment','VIX 恐慌指数 vs 失业率','VIX vs unemployment'],
  ['vix','hy-spread','VIX vs 高收益债利差','VIX vs high-yield spread'],
  ['nasdaq-composite','fed-funds','纳斯达克 vs 联邦基金利率','Nasdaq vs federal funds rate'],
  ['nasdaq-composite','vix','纳斯达克 vs VIX','Nasdaq vs VIX'],
  ['copper-oil','us-10y','铜油比 vs 10 年期收益率','Copper/oil ratio vs 10-year yield'],
  ['gold-silver','us-cpi-yoy','金银比 vs 通胀','Gold/silver ratio vs inflation'],
  ['usdcny','us-10y','美元兑人民币 vs 10 年期收益率','USD/CNY vs 10-year yield'],
  ['usdjpy','us-10y','美元兑日元 vs 10 年期收益率','USD/JPY vs 10-year yield'],
  ['us-sentiment','us-unemployment','消费者信心 vs 失业率','Consumer sentiment vs unemployment'],
  ['us-gasoline','crude-oil','美国汽油零售价 vs 原油','US retail gasoline vs crude oil'],
  ['us-gasoline','us-cpi-yoy','美国汽油零售价 vs 通胀','US retail gasoline vs inflation'],
  ['co2-mauna-loa-monthly','nasa-temperature-anomaly','Mauna Loa CO₂ vs 全球温度距平','Mauna Loa CO₂ vs global temperature anomaly'],
  ['owid-co2-per-capita','owid-gdp-per-capita','人均 CO₂ vs 人均 GDP','CO₂ per capita vs GDP per capita'],
  ['owid-life-expectancy','owid-gdp-per-capita','预期寿命 vs 人均 GDP','Life expectancy vs GDP per capita'],
  ['owid-urban-share','owid-life-expectancy','城镇化率 vs 预期寿命','Urban share vs life expectancy'],
  ['owid-literacy-rate','owid-gdp-per-capita','识字率 vs 人均 GDP','Literacy rate vs GDP per capita'],
  ['owid-internet-users','owid-gdp-per-capita','互联网用户 vs 人均 GDP','Internet users vs GDP per capita'],
  ['electricity-access','life-expectancy','通电率 vs 预期寿命','Electricity access vs life expectancy'],
  ['renewable-energy','co2-per-capita','可再生能源消费 vs 人均 CO₂','Renewable energy vs CO₂ per capita'],
  ['forest-area','co2-per-capita','森林覆盖率 vs 人均 CO₂','Forest cover vs CO₂ per capita'],
  ['population-total','gdp-per-capita','人口规模 vs 人均 GDP','Population vs GDP per capita'],
  ['internet-users','life-expectancy','互联网使用率 vs 预期寿命','Internet use vs life expectancy'],
  ['food-production','population-total','粮食生产 vs 人口','Food production vs population'],
  ['energy-use-per-capita','life-expectancy','人均能耗 vs 预期寿命','Energy use vs life expectancy'],
  ['co2-per-capita','life-expectancy','人均 CO₂ vs 预期寿命','CO₂ per capita vs life expectancy'],
  ['ecb-eurusd','us-10y','欧元兑美元 vs 10 年期收益率','EUR/USD vs 10-year Treasury yield'],
  ['nyfed-sofr','us-10y','SOFR vs 10 年期收益率','SOFR vs 10-year Treasury yield']
];
const out = [];
for (const [aId, bId, zh, en] of pairs) {
  const a = inds.get(aId), b = inds.get(bId);
  if (!a || !b || !regMap.has(aId) || !regMap.has(bId)) { console.log('SKIP missing', aId, bId); continue; }
  const ma = avgAnnual(a), mb = avgAnnual(b);
  const years = [...ma.keys()].filter((y) => mb.has(y)).sort();
  const va = years.map((y) => ma.get(y)), vb = years.map((y) => mb.get(y));
  const r = corr(va, vb);
  // normalized (first common year = 100) latest values
  const baseA = va[0], baseB = vb[0];
  const slug = `${aId}--${bId}`;
  out.push({
    slug, titleZh: zh, titleEn: en, indicatorA: aId, indicatorB: bId,
    questionZh: `${a.titleZh} 与 ${b.titleZh} 有关系吗？`,
    questionEn: `${a.titleEn} and ${b.titleEn}: do they move together?`,
    period: years.length ? `${years[0]}–${years.at(-1)}` : '—',
    commonYears: years.length,
    correlation: r,
    conclusionZh: r == null ? '共同年度观察不足，仅作并列展示，不能判断规律。' : Math.abs(r) >= 0.7 ? '同期相关较强；需结合趋势、样本与混杂因素，相关不等于因果。' : Math.abs(r) >= 0.3 ? '存在中等同期相关；需分段与事件检验，不能据此预测。' : '同期相关较弱；并列展示更接近反例提醒，不能据此下结论。',
    conclusionEn: r == null ? 'Too few common years for a meaningful comparison; display only.' : Math.abs(r) >= 0.7 ? 'Strong contemporaneous correlation; check trends, sample and confounders; correlation is not causation.' : Math.abs(r) >= 0.3 ? 'Moderate contemporaneous correlation; test sub-periods and events; not a forecast.' : 'Weak contemporaneous correlation; a useful reminder against loose storytelling.',
    methodZh: '年度均值对齐后计算 Pearson 相关（探索性、非因果）；同时展示各自走势与来源。',
    methodEn: 'Pearson correlation on annual averages (exploratory, non-causal); show both series and sources.',
    limitsZh: ['共同趋势、领先滞后、机制混杂与多重比较都可能放大相关性；不是投资建议。'],
    limitsEn: ['Common trends, lead-lag, confounders and multiple testing can inflate correlation; not investment advice.'],
    sourceA: regMap.get(aId).sourceId, sourceB: regMap.get(bId).sourceId,
    licenseZh: `${regMap.get(aId).licenseZh}；${regMap.get(bId).licenseZh}`,
    licenseEn: `${regMap.get(aId).licenseEn}; ${regMap.get(bId).licenseEn}`,
    status: 'exploratory'
  });
}
const payload = { schema: 'curiosities/v1', generatedAt: new Date().toISOString(), count: out.length, curiosities: out };
fs.writeFileSync(path.join(ROOT, 'data', 'curiosities.json'), JSON.stringify(payload, null, 2) + '\n', 'utf8');
console.log('wrote curiosities', out.length, 'with correlation', out.filter((x) => x.correlation != null).length);