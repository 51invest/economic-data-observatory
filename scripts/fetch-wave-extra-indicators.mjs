// Additional FRED macro series and Eurostat country populations into temp JSON.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2026-12-29';
const RAW = path.join(ROOT, 'data', 'raw', DATE); fs.mkdirSync(RAW, { recursive: true });
const added = []; const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
const UA = { 'User-Agent': '51invest Data Observatory research@51invest.com' };
const get = async (url, timeout = 25000) => { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(timeout) }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.text(); };
const SERIES = [
  ['CPIAUCSL', 'bls', '消费者价格指数总指数（季调）', 'CPI all items (SA)', 'index', 'monthly', 'real'],
  ['CPILFESL', 'bls', '核心 CPI（剔除食品能源）', 'Core CPI (ex food & energy)', 'index', 'monthly', 'real'],
  ['PCEPI', 'bea', 'PCE 价格指数', 'PCE price index', 'index', 'monthly', 'real'],
  ['PCEPILFE', 'bea', '核心 PCE 价格指数', 'Core PCE price index', 'index', 'monthly', 'real'],
  ['GDPC1', 'bea', '实际 GDP（季调年化）', 'Real GDP (SAAR)', 'USD bn', 'quarterly', 'economy'],
  ['INDPRO', 'fed', '工业产出指数', 'Industrial production index', 'index', 'monthly', 'economy'],
  ['PAYEMS', 'bls', '非农就业人数', 'Total nonfarm payrolls', 'thousand', 'monthly', 'economy'],
  ['UNRATE', 'bls', '失业率（季调）', 'Unemployment rate (SA)', '%', 'monthly', 'economy'],
  ['UMCSENT', 'umich', '密歇根大学消费者信心指数', 'UMich consumer sentiment', 'index', 'monthly', 'economy'],
  ['M2SL', 'fed', 'M2 货币供应量', 'M2 money stock', 'USD bn', 'monthly', 'global'],
  ['WALCL', 'fed', '美联储总资产', 'Fed total assets', 'USD mn', 'weekly', 'global'],
  ['DFF', 'fed', '联邦基金有效利率', 'Effective federal funds rate', '%', 'monthly', 'global'],
  ['DGS2', 'treasury', '美国 2 年期国债收益率', 'US 2-year Treasury yield', '%', 'monthly', 'global'],
  ['DGS30', 'treasury', '美国 30 年期国债收益率', 'US 30-year Treasury yield', '%', 'monthly', 'global'],
  ['T10Y3M', 'treasury', '10 年-3 个月美债利差', '10Y-3M Treasury spread', 'pp', 'monthly', 'global'],
  ['T5YIE', 'treasury', '5 年期盈亏平衡通胀率', '5-year breakeven inflation', '%', 'monthly', 'real'],
  ['T10YIE', 'treasury', '10 年期盈亏平衡通胀率', '10-year breakeven inflation', '%', 'monthly', 'real'],
  ['BAMLC0A0CM', 'ice-bofa', 'ICE BofA 投资级企业债利差', 'ICE BofA US corporate OAS', '%', 'monthly', 'global'],
  ['MORTGAGE15US', 'freddie', '15 年期固定房贷利率', '15-year fixed mortgage rate', '%', 'monthly', 'real'],
  ['EXPINF5YR', 'clevelandfed', '克利夫兰联储 5 年通胀预期', 'Cleveland Fed 5-year expected inflation', '%', 'monthly', 'real'],
  ['ANFCI', 'chicagofed', '芝加哥联储调整后金融条件指数', 'Chicago Fed adjusted NFCI', 'index', 'monthly', 'global'],
  ['CFNAI', 'chicagofed', '芝加哥联储全国活动指数', 'Chicago Fed National Activity Index', 'index', 'monthly', 'economy'],
  ['ICSA', 'dol', '初请失业金人数', 'Initial unemployment claims', 'persons', 'weekly', 'economy'],
  ['JTSJOL', 'bls', '职位空缺与劳动力流动调查职位空缺', 'JOLTS job openings', 'thousand', 'monthly', 'economy'],
  ['CSUSHPINSA', 'spdj', 'Case-Shiller 全美房价指数', 'Case-Shiller US home price index', 'index', 'monthly', 'real'],
  ['SPCS20RSA', 'spdj', 'Case-Shiller 20 城房价指数', 'Case-Shiller 20-city home price index', 'index', 'monthly', 'real'],
  ['EXHOSLUSM495S', 'nar', '成屋销售年化', 'Existing home sales (SAAR)', 'million', 'monthly', 'real'],
  ['PCOPPUSDM', 'imf', '铜价（月度）', 'Copper price (monthly)', 'USD/ton', 'monthly', 'daily'],
  ['PALLFNFINDEXQ', 'imf', '全球初级商品价格指数', 'IMF all commodities price index', 'index', 'quarterly', 'real'],
  ['DCOILBRENTEU', 'eia', '布伦特原油现货价', 'Brent crude spot price', 'USD/barrel', 'monthly', 'daily'],
  ['DHHNGSP', 'eia', '亨利港天然气现货价', 'Henry Hub natural gas spot', 'USD/MMBtu', 'monthly', 'daily'],
  ['GASREGW', 'eia', '美国普通汽油零售价', 'US regular gasoline retail price', 'USD/gallon', 'weekly', 'daily'],
  ['DTWEXBGS', 'fed', '美元广义贸易加权指数', 'Broad US dollar index', 'index', 'monthly', 'global'],
  ['DEXCHUS', 'fed', '美元兑人民币汇率', 'USD/CNY exchange rate', 'CNY per USD', 'monthly', 'global'],
  ['DEXJPUS', 'fed', '美元兑日元汇率', 'USD/JPY exchange rate', 'JPY per USD', 'monthly', 'global'],
  ['DEXUSEU', 'fed', '美元兑欧元汇率', 'USD/EUR exchange rate', 'USD per EUR', 'monthly', 'global'],
  ['GOLDAMGBD228NLBM', 'fred', '黄金伦敦定盘价', 'Gold London fix price', 'USD/troy oz', 'monthly', 'daily'],
  ['VIXCLS', 'cboe', 'VIX 波动率指数', 'CBOE VIX', 'index', 'monthly', 'global'],
  ['NASDAQCOM', 'nasdaq', '纳斯达克综合指数', 'Nasdaq Composite', 'index', 'monthly', 'global'],
  ['DJIA', 'spdj', '道琼斯工业平均指数', 'Dow Jones Industrial Average', 'index', 'monthly', 'global'],
  ['SP500', 'spdj', '标普 500 指数', 'S&P 500', 'index', 'monthly', 'global']
];
for (const [code, sid, zh, en, unit, freq, grp] of SERIES) {
  try {
    const text = await get(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${code}`);
    const lines = text.trim().split(/\r?\n/); const rawPts = [];
    for (let i = 1; i < lines.length; i++) { const p = lines[i].split(','); const d = p[0], v = Number(p[1]); if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '') || !Number.isFinite(v)) continue; rawPts.push([d, v]); }
    let outPts = [];
    if (freq === 'quarterly') { const qm = new Map(); for (const [d, v] of rawPts) { const q = `${d.slice(0, 4)}-Q${Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1}`; qm.set(q, v); } outPts = [...qm.entries()].map(([k, v]) => [k, Math.round(v * 1000) / 1000]).sort((a, b) => a[0].localeCompare(b[0])); }
    else if (freq === 'weekly' || freq === 'daily') { const mm = new Map(); for (const [d, v] of rawPts) { const k = d.slice(0, 7); if (!mm.has(k)) mm.set(k, []); mm.get(k).push(v); } outPts = [...mm.entries()].map(([k, vals]) => [k, Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 1000) / 1000]).sort((a, b) => a[0].localeCompare(b[0])); }
    else { const mm = new Map(); for (const [d, v] of rawPts) mm.set(d.slice(0, 7), Math.round(v * 1000) / 1000); outPts = [...mm.entries()].sort((a, b) => a[0].localeCompare(b[0])); }
    if (outPts.length < 8) continue;
    const id = `fredx-${code.toLowerCase()}`; const rawName = `fredx-${code.toLowerCase()}.csv`; fs.writeFileSync(path.join(RAW, rawName), text, 'utf8');
    added.push({ id, group: grp, frequency: freq === 'quarterly' ? 'quarterly' : 'monthly', chartType: 'line-area', titleZh: `FRED 补充：${zh}`, titleEn: `FRED extra: ${en}`, shortZh: zh, shortEn: en, unitZh: unit, unitEn: unit, sourceZh: `FRED 序列 ${code}（原发布方经 FRED 引用，取数 ${DATE}）`, sourceEn: `FRED series ${code} (original publisher via FRED, retrieved ${DATE})`, sourceUrl: `https://fred.stlouisfed.org/series/${code}`, licenseZh: 'FRED 引用条款；原始序列版权归各自发布方，非商业展示并署名。', licenseEn: 'FRED citation terms; original series belong to their publishers; noncommercial display with attribution.', methodZh: `FRED ${code} 原始观测按选择频率取均值（周/日→月均，季度保留季度值）；空值不插值。`, methodEn: `FRED ${code} raw observations averaged to selected frequency (weekly/daily to monthly; quarterly kept); nulls dropped.`, readZh: [zh], readEn: [en], limitsZh: ['宏观序列可能被修订；周/日数据月均化会改变短期波动。'], limitsEn: ['Macro series are revised; monthly averaging of weekly/daily hides short-term moves.'], series: [{ key: 'usa', nameZh: '美国', nameEn: 'United States', unitZh: unit, unitEn: unit, points: outPts }], sourceId: sid, code, rawFile: `data/raw/${DATE}/${rawName}`, rawSha256: sha(text) });
  } catch (e) { console.log('FREDX skip', code, e.message); }
}
console.log('FREDX added', added.length);
// Eurostat more countries
try {
  const countries = [['AT', 'austria', '奥地利', 'Austria'], ['PT', 'portugal', '葡萄牙', 'Portugal'], ['GR', 'greece', '希腊', 'Greece'], ['CZ', 'czechia', '捷克', 'Czechia'], ['HU', 'hungary', '匈牙利', 'Hungary'], ['RO', 'romania', '罗马尼亚', 'Romania'], ['FI', 'finland', '芬兰', 'Finland'], ['DK', 'denmark', '丹麦', 'Denmark'], ['IE', 'ireland', '爱尔兰', 'Ireland'], ['NO', 'norway', '挪威', 'Norway']];
  for (const [iso, key, zh, en] of countries) {
    try {
      const url = `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/demo_pjan?format=JSON&lang=EN&geo=${iso}&sex=T&age=TOTAL`;
      const text = await get(url); const j = JSON.parse(text); const dims = j.id, sizes = j.size; const codes = {};
      for (const d of dims) { const cat = j.dimension[d].category; if (cat?.index) codes[d] = Object.entries(cat.index).reduce((o, [k, v]) => (o[v] = k, o), {}); }
      const pts = [];
      for (const [k, v] of Object.entries(j.value || {})) { let rem = Number(k); const coords = []; for (let i = dims.length - 1; i >= 0; i--) { coords[i] = rem % sizes[i]; rem = Math.floor(rem / sizes[i]); } const rec = {}; dims.forEach((d, i) => rec[d] = codes[d]?.[coords[i]] ?? String(coords[i])); if (/^\d{4}$/.test(rec.time || '') && Number.isFinite(Number(v))) pts.push([rec.time, Number(v)]); }
      pts.sort((a, b) => a[0].localeCompare(b[0])); if (pts.length < 10) continue;
      const rawName = `eurostat-demo-${iso}.json`; fs.writeFileSync(path.join(RAW, rawName), text, 'utf8');
      added.push({ id: `eurostat-pop-${key}`, group: 'society', frequency: 'annual', chartType: 'line-area', titleZh: `${zh}人口（Eurostat）`, titleEn: `${en} population (Eurostat)`, shortZh: `${zh}人口`, shortEn: `${en} population`, unitZh: '人', unitEn: 'people', sourceZh: `Eurostat（demo_pjan，geo=${iso}，取数 ${DATE}）`, sourceEn: `Eurostat (demo_pjan, geo=${iso}, retrieved ${DATE})`, sourceUrl: 'https://ec.europa.eu/eurostat/databrowser/view/demo_pjan/default/table?lang=en', licenseZh: 'Eurostat 数据，CC BY 4.0（署名 Eurostat）', licenseEn: 'Eurostat data, CC BY 4.0 (attribution Eurostat)', methodZh: 'demo_pjan 1 月 1 日人口，性别 T、年龄 TOTAL；空值不插值。', methodEn: 'demo_pjan population on 1 January, sex T, age TOTAL; nulls dropped.', readZh: [`${zh}人口`], readEn: [`${en} population`], limitsZh: ['人口估计随统计修订；Eurostat 口径可能调整。'], limitsEn: ['Population estimates are revised; Eurostat methodology may change.'], series: [{ key, nameZh: zh, nameEn: en, unitZh: '人', unitEn: 'people', points: pts }], sourceId: 'eurostat', code: `demo_pjan:${iso}`, rawFile: `data/raw/${DATE}/${rawName}`, rawSha256: sha(text) });
    } catch (e) { console.log('EUROSTAT', iso, 'skip'); }
  }
  console.log('EUROSTAT added', added.filter((x) => x.sourceId === 'eurostat').length);
} catch (e) { console.log('EUROSTAT FAIL', e.message); }
const tmp = path.join(ROOT, 'data', 'tmp-extra-indicators.json'); fs.writeFileSync(tmp, JSON.stringify(added, null, 2) + '\n', 'utf8');
console.log('EXTRA total added', added.length);