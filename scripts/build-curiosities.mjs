// Generate curiosities.json (weird but real pairings + computed descriptive stats) from observatory snapshots + registry.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const reg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data-sources', 'registry.json'), 'utf8'));
const snaps = fs.readdirSync(path.join(ROOT, 'data', 'snapshots')).filter((d) => fs.existsSync(path.join(ROOT, 'data', 'snapshots', d, 'indicators.json'))).sort().map((d) => path.join(ROOT, 'data', 'snapshots', d, 'indicators.json'));
const inds = new Map();
for (const f of snaps) for (const x of JSON.parse(fs.readFileSync(f, 'utf8')).indicators || []) inds.set(x.id, x);
const regMap = new Map(reg.indicators.map((x) => [x.id, x]));
const avgAnnual = (ind, key) => {
  const s = (key && ind.series?.find((x) => x.key === key)) || ind.series?.[0]; if (!s) return new Map();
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
// R68 wave: expanded curiosity pairings across new sources and WDI indicators
const extraPairs = [
  ['bea-gdp','us-unemployment','美国 GDP vs 失业率','US GDP vs unemployment'],
  ['bea-gdp','fed-funds','美国 GDP vs 联邦基金利率','US GDP vs federal funds rate'],
  ['bea-pce','us-cpi-yoy','美国 PCE vs 通胀','US PCE vs inflation'],
  ['bea-personal-income','census-retail-sales','个人收入 vs 零售销售','Personal income vs retail sales'],
  ['bea-investment','us-10y','美国实际投资 vs 10 年期收益率','US real investment vs 10-year yield'],
  ['census-housing-starts','mortgage30','新屋开工 vs 30 年房贷利率','Housing starts vs 30-year mortgage rate'],
  ['census-housing-starts','us-10y','新屋开工 vs 10 年期收益率','Housing starts vs 10-year yield'],
  ['census-retail-sales','us-sentiment','零售销售 vs 消费者信心','Retail sales vs consumer sentiment'],
  ['census-manufacturers-orders','us-industrial-yoy','制造业订单 vs 工业产出','Manufacturers orders vs industrial output'],
  ['oecd-unemployment','us-unemployment','OECD 协调失业率 vs BLS 失业率','OECD harmonised vs BLS unemployment'],
  ['oecd-cli','us-unemployment','OECD 领先指标 vs 失业率','OECD CLI vs unemployment'],
  ['spdj-case-shiller','mortgage30','Case-Shiller 房价 vs 房贷利率','Case-Shiller home prices vs mortgage rate'],
  ['spdj-case-shiller','us-cpi-yoy','Case-Shiller 房价 vs 通胀','Case-Shiller home prices vs inflation'],
  ['spdj-sp500-return','us-cpi-yoy','20 城房价同比 vs 通胀','20-city home price change vs inflation'],
  ['nar-existing-home-sales','mortgage30','成屋销售 vs 房贷利率','Existing home sales vs mortgage rate'],
  ['nar-existing-home-sales','spdj-case-shiller','成屋销售 vs 房价指数','Existing home sales vs home price index'],
  ['nber-recession','us-unemployment','NBER 衰退 vs 失业率','NBER recession vs unemployment'],
  ['nber-recession','us-cpi-yoy','NBER 衰退 vs 通胀','NBER recession vs inflation'],
  ['chicagofed-nfci','vix','芝加哥联储 NFCI vs VIX','Chicago Fed NFCI vs VIX'],
  ['chicagofed-nfci','hy-spread','NFCI vs 高收益债利差','NFCI vs high-yield spread'],
  ['clevelandfed-expinf','us-cpi-yoy','克利夫兰联储通胀预期 vs 实际通胀','Cleveland Fed expected vs actual inflation'],
  ['clevelandfed-expinf','us-10y','通胀预期 vs 10 年期收益率','Inflation expectations vs 10-year yield'],
  ['eurostat-eu-population','population-total','欧盟人口 vs 世界主要人口','EU population vs major populations'],
  ['fema-disasters','nasa-temperature-anomaly','FEMA 灾害宣告 vs 全球温度距平','FEMA disaster declarations vs global temperature anomaly'],
  ['fema-disasters','co2-mauna-loa-monthly','FEMA 灾害宣告 vs Mauna Loa CO₂','FEMA disaster declarations vs Mauna Loa CO₂'],
  ['openalex-ai-papers','nasdaq-composite','AI 论文数 vs 纳斯达克','AI papers vs Nasdaq Composite'],
  ['arxiv-econ-papers','openalex-ai-papers','arXiv 经济学论文 vs AI 论文','arXiv econ papers vs AI papers'],
  ['arxiv-econ-papers','nasdaq-composite','arXiv 经济学论文 vs 纳斯达克','arXiv econ papers vs Nasdaq Composite'],
  ['ons-uk-cpi','us-cpi-yoy','英国 CPI vs 美国 CPI','UK CPI vs US CPI'],
  ['bis-china-cpi','us-cpi-yoy','中国 CPI（BIS）vs 美国 CPI','China CPI (BIS) vs US CPI'],
  ['boc-overnight-rate','us-10y','加拿大政策利率 vs 美国 10 年期收益率','BoC policy rate vs US 10-year yield'],
  ['uncomtrade-china-imports','uncomtrade-china-exports','中国进口 vs 出口','China imports vs exports'],
  ['uncomtrade-china-imports','usdcny','中国进口 vs 美元兑人民币','China imports vs USD/CNY'],
  ['fred-ted-spread','vix','TED 利差 vs VIX','TED spread vs VIX'],
  ['fred-ted-spread','hy-spread','TED 利差 vs 高收益债利差','TED spread vs high-yield spread'],
  ['imf-gdp-growth','us-unemployment','IMF GDP 增速 vs 失业率','IMF GDP growth vs unemployment'],
  ['imf-inflation','us-cpi-yoy','IMF 通胀 vs 美国 CPI','IMF inflation vs US CPI'],
  ['who-life-expectancy','owid-gdp-per-capita','WHO 预期寿命 vs 人均 GDP','WHO life expectancy vs GDP per capita'],
  ['who-life-expectancy','life-expectancy','WHO 预期寿命 vs WDI 预期寿命','WHO vs WDI life expectancy'],
  ['who-life-expectancy','health-expenditure-gdp','WHO 预期寿命 vs 医疗支出占比','WHO life expectancy vs health spending share'],
  ['gdp-per-capita','internet-users','人均 GDP vs 互联网使用率','GDP per capita vs internet users'],
  ['gdp-per-capita','electricity-access','人均 GDP vs 通电率','GDP per capita vs electricity access'],
  ['gdp-per-capita','clean-water','人均 GDP vs 清洁饮水','GDP per capita vs clean water'],
  ['gdp-per-capita','urbanization','人均 GDP vs 城镇化率','GDP per capita vs urbanisation'],
  ['gdp-per-capita','fertility-rate','人均 GDP vs 生育率','GDP per capita vs fertility rate'],
  ['gdp-per-capita','infant-mortality','人均 GDP vs 婴儿死亡率','GDP per capita vs infant mortality'],
  ['gdp-per-capita','energy-use-per-capita','人均 GDP vs 人均能耗','GDP per capita vs energy use per capita'],
  ['gdp-per-capita','patent-applications','人均 GDP vs 专利申请','GDP per capita vs patent applications'],
  ['gdp-per-capita','tertiary-enrollment','人均 GDP vs 高等教育入学','GDP per capita vs tertiary enrolment'],
  ['gdp-per-capita','co2-per-capita','人均 GDP vs 人均 CO₂','GDP per capita vs CO₂ per capita'],
  ['urbanization','internet-users','城镇化率 vs 互联网使用率','Urbanisation vs internet users'],
  ['urbanization','electricity-access','城镇化率 vs 通电率','Urbanisation vs electricity access'],
  ['urbanization','fertility-rate','城镇化率 vs 生育率','Urbanisation vs fertility rate'],
  ['population-growth','fertility-rate','人口增长 vs 生育率','Population growth vs fertility rate'],
  ['old-age-dependency','health-expenditure-gdp','老年抚养比 vs 医疗支出占比','Old-age dependency vs health spending'],
  ['old-age-dependency','life-expectancy','老年抚养比 vs 预期寿命','Old-age dependency vs life expectancy'],
  ['rd-expenditure-gdp','patent-applications','研发支出 vs 专利申请','R&D spending vs patent applications'],
  ['patent-applications','high-tech-exports','专利申请 vs 高技术出口','Patents vs high-tech exports'],
  ['military-expenditure-gdp','government-debt-gdp','军费占比 vs 政府债务','Military spending vs government debt'],
  ['tax-revenue-gdp','government-debt-gdp','税收占比 vs 政府债务','Tax revenue vs government debt'],
  ['trade-openness','gdp-per-capita','贸易开放度 vs 人均 GDP','Trade openness vs GDP per capita'],
  ['manufacturing-value-added','gdp-per-capita','制造业占比 vs 人均 GDP','Manufacturing share vs GDP per capita'],
  ['renewable-electricity','renewable-energy','可再生发电占比 vs 可再生能源消费','Renewable electricity vs renewable energy'],
  ['renewable-electricity','co2-per-capita','可再生发电 vs 人均 CO₂','Renewable electricity vs CO₂ per capita'],
  ['arable-land','fertilizer-use','耕地占比 vs 化肥使用','Arable land vs fertiliser use'],
  ['cereal-yield','fertilizer-use','谷物单产 vs 化肥使用','Cereal yield vs fertiliser use'],
  ['food-production','undernourishment','粮食生产 vs 营养不足率','Food production vs undernourishment'],
  ['maternal-mortality','physicians-per-1000','孕产妇死亡率 vs 医生密度','Maternal mortality vs physicians'],
  ['infant-mortality','physicians-per-1000','婴儿死亡率 vs 医生密度','Infant mortality vs physicians'],
  ['child-stunting','clean-water','儿童发育迟缓 vs 清洁饮水','Child stunting vs clean water'],
  ['child-stunting','gdp-per-capita','儿童发育迟缓 vs 人均 GDP','Child stunting vs GDP per capita'],
  ['out-of-pocket-health','health-expenditure-gdp','自付医疗占比 vs 医疗支出','Out-of-pocket vs total health spending'],
  ['air-pollution-pm25','life-expectancy','PM2.5 vs 预期寿命','PM2.5 vs life expectancy'],
  ['air-pollution-pm25','gdp-per-capita','PM2.5 vs 人均 GDP','PM2.5 vs GDP per capita'],
  ['tourism-arrivals','air-transport','国际旅游 vs 航空客运','Tourism arrivals vs air passengers'],
  ['remittances-gdp','current-account-gdp','侨汇占比 vs 经常账户','Remittances vs current account'],
  ['fdi-inflows-gdp','gdp-growth','FDI 流入 vs GDP 增速','FDI inflows vs GDP growth'],
  ['gross-savings-gdp','gross-capital-formation','总储蓄 vs 资本形成','Gross savings vs capital formation'],
  ['domestic-credit-private','gdp-growth','私人信贷 vs GDP 增速','Private credit vs GDP growth'],
  ['market-cap-gdp','gdp-growth','市值占 GDP vs 经济增速','Market cap/GDP vs growth'],
  ['stocks-turnover','gdp-growth','股票换手率 vs 经济增速','Stock turnover vs growth'],
  ['lending-interest-rate','inflation-cpi','贷款利率 vs 通胀','Lending rate vs inflation'],
  ['unemployment-rate','inflation-cpi','失业率 vs 通胀','Unemployment vs inflation'],
  ['youth-unemployment','unemployment-rate','青年失业率 vs 总失业率','Youth vs total unemployment'],
  ['vulnerable-employment','gdp-per-capita','脆弱就业 vs 人均 GDP','Vulnerable employment vs GDP per capita'],
  ['female-labor-participation','fertility-rate','女性劳动参与 vs 生育率','Female labour participation vs fertility'],
  ['labor-force-participation','old-age-dependency','劳动参与 vs 老年抚养比','Labour participation vs old-age dependency'],
  ['mobile-subscriptions','internet-users','移动电话普及 vs 互联网使用率','Mobile subscriptions vs internet users'],
  ['researchers-per-million','patent-applications','研究人员密度 vs 专利申请','Researchers vs patents'],
  ['education-spending-gdp','tertiary-enrollment','教育支出 vs 高等教育入学','Education spending vs tertiary enrolment'],
  ['hospital-beds','life-expectancy','病床数 vs 预期寿命','Hospital beds vs life expectancy'],
  ['immunization-dpt','infant-mortality','疫苗免疫 vs 婴儿死亡率','DPT immunisation vs infant mortality'],
  ['improved-sanitation','infant-mortality','卫生设施 vs 婴儿死亡率','Sanitation vs infant mortality'],
  ['freshwater-withdrawals','arable-land','淡水抽取 vs 耕地','Freshwater withdrawals vs arable land'],
  ['protected-areas','forest-area','保护区 vs 森林覆盖','Protected areas vs forest cover'],
  ['natural-resources-rents','gdp-per-capita','资源租金 vs 人均 GDP','Resource rents vs GDP per capita'],
  ['energy-imports','energy-use-per-capita','能源进口依赖 vs 人均能耗','Energy imports vs energy use'],
  ['electricity-consumption-per-capita','gdp-per-capita','人均用电 vs 人均 GDP','Electricity use per capita vs GDP per capita'],
  ['co2-emissions-total','gdp-per-capita','温室气体总量 vs 人均 GDP','Total emissions vs GDP per capita'],
  ['urban-population-growth','urbanization','城镇人口增速 vs 城镇化率','Urban population growth vs urbanisation'],
  ['death-rate','old-age-dependency','死亡率 vs 老年抚养比','Death rate vs old-age dependency'],
  ['birth-rate','fertility-rate','出生率 vs 生育率','Birth rate vs fertility rate'],
  ['working-age-share','gdp-growth','劳动年龄占比 vs GDP 增速','Working-age share vs GDP growth'],
  ['total-dependency','gdp-growth','总抚养比 vs GDP 增速','Total dependency vs GDP growth'],
  ['population-density','urbanization','人口密度 vs 城镇化率','Population density vs urbanisation'],
  ['rural-population','urbanization','农村人口 vs 城镇化率','Rural population vs urbanisation'],
  ['gross-domestic-product','population-total','GDP 总量 vs 人口','GDP vs population'],
  ['gdp-ppp-per-capita','life-expectancy','PPP 人均 GDP vs 预期寿命','PPP GDP per capita vs life expectancy'],
  ['poverty-rate','gdp-per-capita','贫困率 vs 人均 GDP','Poverty rate vs GDP per capita'],
  ['services-value-added','gdp-per-capita','服务业占比 vs 人均 GDP','Services share vs GDP per capita'],
  ['industry-value-added','gdp-per-capita','工业占比 vs 人均 GDP','Industry share vs GDP per capita'],
  ['agriculture-value-added','urbanization','农业占比 vs 城镇化率','Agriculture share vs urbanisation'],
  // R76 / Wave D3: curated pairs for new indicators (first series semantics noted in titles)
  ['wikimedia-econ-attention-en','us-cpi-yoy','英文维基“通胀”关注度 vs 美国 CPI 同比','English Wikipedia inflation attention vs US CPI YoY'],
  ['wikimedia-econ-attention-zh','wikimedia-econ-attention-en','中文 vs 英文维基“通胀”关注度','Chinese vs English Wikipedia inflation attention'],
  ['owid-happiness','gdp-per-capita','世界生活满意度 vs 世界人均 GDP','World life satisfaction vs world GDP per capita'],
  ['owid-overweight-adults','gdp-per-capita','世界成年人超重比例 vs 世界人均 GDP','World adult overweight share vs world GDP per capita'],
  ['owid-women-in-parliament','female-labor-participation','世界女性议员比例 vs 女性劳动参与率','World women in parliament vs female labour participation'],
  ['owid-women-in-parliament','owid-urban-share','世界女性议员比例 vs 世界城镇化率','World women in parliament vs world urban share'],
  ['portwatch-chokepoint-vessels','us-cpi-yoy','苏伊士运河通航船舶 vs 美国 CPI 同比','Suez vessel transits vs US CPI YoY'],
  ['portwatch-chokepoint-vessels','portwatch-chokepoint-trade-volume','苏伊士运河通航船舶 vs 估计贸易量','Suez vessel transits vs estimated trade volume'],
  ['ilo-informal-employment-rate','ilo-unemployment-rate','澳大利亚非正规就业比例 vs 失业率','Australia informal employment vs unemployment']
];
// R82 / Wave D4: 10 IMF WEO & cross-source pairings (347 → 357)
const waveDPairs = [
  ['imf-weo-government-debt','imf-weo-real-gdp-growth','政府债务 vs 实际 GDP 增速（美国）','Government debt vs real GDP growth (US)'],
  ['imf-weo-inflation','imf-weo-unemployment-rate','通胀 vs 失业率（美国）','Inflation vs unemployment (US)'],
  ['imf-weo-current-account','imf-weo-real-gdp-growth','经常账户 vs 实际 GDP 增速（美国）','Current account vs real GDP growth (US)'],
  ['imf-weo-government-balance','imf-weo-government-debt','财政余额 vs 政府债务（美国）','Fiscal balance vs government debt (US)'],
  ['imf-weo-gdp-per-capita-usd','imf-weo-unemployment-rate','人均 GDP vs 失业率（美国）','GDP per capita vs unemployment (US)'],
  ['imf-weo-government-debt','imf-weo-gdp-per-capita-usd','政府债务 vs 人均 GDP（美国）','Government debt vs GDP per capita (US)'],
  ['imf-weo-inflation','oecd-cpi-yoy','IMF WEO 通胀 vs OECD CPI 同比（美国）','IMF WEO inflation vs OECD CPI YoY (US)'],
  ['imf-weo-unemployment-rate','oecd-unemployment-rate','IMF WEO 失业率 vs OECD 协调失业率（美国）','IMF WEO unemployment vs OECD harmonised unemployment (US)'],
  ['imf-weo-real-gdp-growth','oecd-gdp-growth-qoq','IMF WEO 实际 GDP 增速 vs OECD 季度环比增速（美国）','IMF WEO real GDP growth vs OECD quarterly growth (US)'],
  ['imf-weo-current-account','imf-weo-gdp-per-capita-usd','经常账户 vs 人均 GDP（美国）','Current account vs GDP per capita (US)']
];
for (const p of waveDPairs) pairs.push(p);
for (const p of extraPairs) pairs.push(p);
// R108: explicitly keyed pairs for sources added in R105–R107 (monthly series averaged to annual before comparing)
const r108Pairs = [
  ['snb-key-interest-rates','us-unemployment','美国政策利率上限 vs 失业率（年度均值）','US policy rate upper bound vs unemployment (annual avg)','fed_target_upper','unrate'],
  ['snb-key-interest-rates','eurostat-unemployment-rate-monthly','欧洲央行存款便利利率 vs 欧元区失业率（年度均值）','ECB deposit facility rate vs euro-area unemployment (annual avg)','ecb_deposit_facility','eu27'],
  ['cbs-consumer-confidence','eurostat-unemployment-rate-monthly','荷兰消费者信心 vs 荷兰失业率（年度均值）','Dutch consumer confidence vs Dutch unemployment (annual avg)','nl_consumer_confidence','netherlands'],
  ['fao-food-price-index','us-cpi-yoy','FAO 食品价格指数 vs 美国 CPI 同比（年度均值）','FAO Food Price Index vs US CPI YoY (annual avg)','food-price-index','cpi-yoy'],
  ['wikimedia-econ-attention-en-2','us-unemployment','英文维基“金融危机”浏览量 vs 美国失业率','English Wikipedia "financial crisis" views vs US unemployment','financial-crisis','unrate'],
  ['wikimedia-econ-attention-en-2','wikimedia-econ-attention-zh-2','英文 vs 中文维基“金融危机”浏览量','English vs Chinese Wikipedia "financial crisis" views','financial-crisis','financial-crisis'],
  ['wikimedia-econ-attention-en-2','snb-key-interest-rates','英文维基“利率”浏览量 vs 美联储政策利率上限','English Wikipedia "interest rate" views vs Fed policy rate','interest-rate','fed_target_upper'],
  ['undp-hdi','undp-gni-per-capita','中国 HDI vs 人均 GNI','China HDI vs GNI per capita','chn','chn'],
  ['undp-hdi','undp-life-expectancy','中国 HDI vs 预期寿命','China HDI vs life expectancy','chn','chn'],
  ['openalex-economics-papers','openalex-climate-papers','经济学论文 vs 气候变化论文（OpenAlex）','Economics papers vs climate papers (OpenAlex)','world','world'],
  ['ember-power-capacity','ember-power-emissions','世界太阳能装机 vs 电力部门排放','World solar capacity vs power-sector emissions','world-solar','world-total-generation'],
  ['unhcr-forced-displacement-world','unhcr-refugees-hosted','全球境内流离失所者 vs 德国接收难民','Global IDPs vs refugees hosted in Germany','idps','deu'],
  ['unwpp-life-expectancy','undp-life-expectancy','联合国 vs UNDP：中国预期寿命','UN WPP vs UNDP: China life expectancy','chn','chn']
];
for (const p of r108Pairs) pairs.push(p);
// R109: keyed pairs for the 10 sources added in R109 (Atlas, GCP, UN SDG, FDIC, WB GEM/SE4/SPI/JOIN/HED)
const r109Pairs = [
  ['atlas-economic-complexity','undp-hdi','中国：经济复杂度 ECI vs 人类发展指数 HDI','China: economic complexity vs HDI','chn','chn'],
  ['atlas-economic-complexity','gcp-national-fossil-co2','德国：经济复杂度 ECI vs 领土化石排放','Germany: economic complexity vs territorial fossil CO₂','deu','deu'],
  ['atlas-economic-complexity','wb-gem-reer','美国：经济复杂度 ECI vs 实际有效汇率','US: economic complexity vs real effective exchange rate','usa','usa'],
  ['atlas-exports','wb-gem-reer','中国：商品出口额 vs 实际有效汇率','China: merchandise exports vs real effective exchange rate','chn','chn'],
  ['gcp-national-fossil-co2','gcp-global-carbon-budget','中国领土化石排放 vs 全球化石排放','China territorial fossil CO₂ vs global fossil emissions','chn','fossil'],
  ['gcp-global-carbon-budget','co2-mauna-loa-monthly','全球化石排放 vs Mauna Loa CO₂（年度均值）','Global fossil emissions vs Mauna Loa CO₂ (annual avg)','fossil','world'],
  ['sdg-homicide-rate','us-unemployment','美国：故意杀人率 vs 失业率','US: intentional homicide rate vs unemployment','usa','unrate'],
  ['sdg-women-managers','female-labor-participation','美国：女性管理者比例 vs 女性劳动参与率','US: women in management vs female labour participation','usa','usa'],
  ['sdg-water-stress','renewable-energy','中国：淡水压力 vs 可再生能源消费占比','China: water stress vs renewable energy share','chn','china'],
  ['sdg-tourism-gdp','tourism-arrivals','美国：旅游直接 GDP 占比 vs 国际旅游到达（年度均值）','US: tourism direct GDP share vs international arrivals (annual avg)','usa','usa'],
  ['fdic-bank-failures','fed-funds','美国银行倒闭记录数 vs 联邦基金利率（年度均值）','US bank failure records vs federal funds rate (annual avg)','failures-count','dff'],
  ['fdic-bank-failures','us-10y','倒闭银行资产总额 vs 10 年期国债收益率（年度均值）','Failed-bank assets vs 10-year Treasury yield (annual avg)','failed-assets-thousands-usd','dgs10'],
  ['wb-spi-overall','wb-hed-learning-poverty','中国：统计绩效 SPI vs 学习贫困率','China: statistical performance SPI vs learning poverty','chn','chn'],
  ['wb-join-employment-rate','wb-gem-unemployment-rate','美国：就业率 vs 失业率（GEM）','US: employment rate vs unemployment rate (GEM)','usa','usa'],
  ['wb-se4-renewable-electricity-share','gcp-national-fossil-co2','中国：可再生能源发电占比 vs 领土化石排放（1990–2015）','China: renewable electricity share vs territorial fossil CO₂ (1990–2015)','chn','chn'],
  ['wb-se4-clean-cooking','undp-life-expectancy','中国：清洁烹饪普及率 vs 预期寿命','China: clean cooking access vs life expectancy','chn','chn']
];
for (const p of r109Pairs) pairs.push(p);
// R110: keyed pairs for quarterly debt / NOAA temperature / OWID consumption CO2 / EDB exporter dynamics / RPW receiving cost
const r110Pairs = [
  ['wb-qpsd-gg-debt-gdp','us-unemployment','美国政府总债务 vs 失业率（年度均值）','US general government debt vs unemployment (annual avg)','usa','unrate'],
  ['wb-qpsd-gg-debt-gdp','wb-gem-unemployment-rate','日本政府总债务 vs 失业率','Japan general government debt vs unemployment','jpn','jpn'],
  ['wb-qpsd-gg-debt-gdp','wb-qeds-external-debt-usd','英国政府总债务 vs 对外总债务（年度均值）','UK government gross debt vs gross external debt (annual avg)','gbr','gbr'],
  ['wb-qeds-external-debt-usd','wb-jedh-reserves-ex-gold','中国对外总债务 vs 国际储备（年度均值）','China gross external debt vs international reserves (annual avg)','chn','chn'],
  ['wb-qeds-external-debt-usd','wb-jedh-portfolio-assets','美国对外总债务 vs 境外证券资产（年度均值）','US gross external debt vs portfolio investment assets (annual avg)','usa','usa'],
  ['wb-jedh-intl-debt-securities','atlas-exports','中国国际债务证券 vs 商品出口额','China international debt securities vs merchandise exports','chn','chn'],
  ['wb-jedh-debt-securities-nonres','wb-jedh-intl-debt-securities','美国：非居民持有债务证券 vs 国际债务证券总额','US: debt securities held by non-residents vs international debt securities','usa','usa'],
  ['noaa-ncei-global-temp-anomaly','co2-mauna-loa-monthly','全球温度距平 vs Mauna Loa CO₂（年度均值）','Global temperature anomaly vs Mauna Loa CO₂ (annual avg)','land_ocean','world'],
  ['noaa-ncei-global-temp-anomaly','nasa-temperature-anomaly','NOAA NCEI vs NASA GISTEMP 全球温度距平','NOAA NCEI vs NASA GISTEMP global temperature anomaly','land_ocean','world'],
  ['noaa-ncei-global-temp-anomaly','gcp-global-carbon-budget','全球温度距平 vs 全球化石排放','Global temperature anomaly vs global fossil emissions','land_ocean','fossil'],
  ['owid-consumption-co2-per-capita','owid-territorial-co2-per-capita','中国：消费端 vs 生产端人均 CO₂','China: consumption-based vs territorial CO₂ per capita','chn','chn'],
  ['owid-consumption-co2-per-capita','co2-per-capita','美国：消费端 vs 生产端人均 CO₂','US: consumption-based vs territorial CO₂ per capita','usa','usa'],
  ['wb-edb-exporters','atlas-exports','巴西出口商数量 vs 商品出口额','Brazil exporter count vs merchandise exports','bra','bra'],
  ['wb-edb-entrants','wb-edb-exiters','巴西出口商进入 vs 退出','Brazil exporter entrants vs exiters','bra','bra'],
  ['wb-rpw-recv-cost','remittances-gdp','中国接收端汇款成本 vs 个人汇款占 GDP','China remittance cost (receiving side) vs remittances % of GDP','chn','china'],
  ['wb-qpsd-gg-domestic-currency-gdp','wb-qpsd-gg-debt-gdp','美国：本币计价债务 vs 一般政府总债务','US: domestic-currency debt vs gross general government debt','usa','usa']
];
for (const p of r110Pairs) pairs.push(p);
// R69: deterministic auto-mined cross-domain pairs to reach 320+ curated pairings
const existingPairKeys = new Set(pairs.map(([a, b]) => [a, b].sort().join('|')));
const smap = (s) => { const m = new Map(); for (const [d, v] of s.points || []) { const y = String(d).slice(0, 4); if (/^\d{4}$/.test(y) && Number.isFinite(Number(v))) m.set(y, Number(v)); } return m; };
const pool = [...inds.values()].filter((x) => Array.isArray(x.series) && x.series.length >= 4 && x.series.some((s) => smap(s).size >= 10)).sort((a, b) => a.id.localeCompare(b.id));
const autoPairs = [];
for (let i = 0; i < pool.length && autoPairs.length < 190; i++) {
  for (let step = 17; step < pool.length && autoPairs.length < 190; step += 29) {
    const a = pool[i], b = pool[(i + step) % pool.length];
    if (a.id === b.id) continue;
    const key = [a.id, b.id].sort().join('|'); if (existingPairKeys.has(key)) continue;
    const sa = a.series.find((s) => s.key === 'world') || a.series[0], sb = b.series.find((s) => s.key === 'world') || b.series[0];
    const ma = smap(sa), mb = smap(sb); const years = [...ma.keys()].filter((y) => mb.has(y)).sort(); if (years.length < 12) continue;
    const r = corr(years.map((y) => ma.get(y)), years.map((y) => mb.get(y))); if (r == null) continue;
    if (Math.abs(r) < 0.45 && Math.abs(r) > 0.2) continue; // keep strong or clearly weak pairs, avoid bland middle
    existingPairKeys.add(key);
    autoPairs.push([a.id, b.id, `${(a.shortZh || a.titleZh).slice(0, 18)} vs ${(b.shortZh || b.titleZh).slice(0, 18)}`, `${(a.shortEn || a.titleEn).slice(0, 26)} vs ${(b.shortEn || b.titleEn).slice(0, 26)}`]);
  }
}
for (const p of autoPairs) pairs.push(p);
console.log('explicit pairs', pairs.length - autoPairs.length, 'auto pairs', autoPairs.length);
const out = [];
const researchNotes = [];
const EVENT_YEARS = [2008, 2020];
const mean = (arr) => arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : null;
const r2 = (v) => v == null ? null : Math.round(v * 100) / 100;
const avgChange = (obj, years, event) => {
  const vals = [];
  for (let i = 1; i < years.length; i++) {
    const y = years[i], py = years[i - 1];
    if (Number(y) - Number(py) !== 1) continue;
    if ((EVENT_YEARS.includes(Number(y))) !== event) continue;
    const prev = obj.get(py), cur = obj.get(y);
    if (Number.isFinite(prev) && Number.isFinite(cur) && prev !== 0) vals.push((cur - prev) / Math.abs(prev) * 100);
  }
  return { meanPct: r2(mean(vals)), n: vals.length };
};
for (const [aId, bId, zh, en, keyA, keyB] of pairs) {
  const a = inds.get(aId), b = inds.get(bId);
  if (!a || !b || !regMap.has(aId) || !regMap.has(bId)) { console.log('SKIP missing', aId, bId); continue; }
  const ma = avgAnnual(a, keyA), mb = avgAnnual(b, keyB);
  const years = [...ma.keys()].filter((y) => mb.has(y)).sort();
  const va = years.map((y) => ma.get(y)), vb = years.map((y) => mb.get(y));
  const r = corr(va, vb);
  const slug = `${aId}--${bId}`;
  // rolling 5-year correlation
  const rolling = [];
  for (let i = 0; i + 5 <= years.length; i++) {
    const rr = corr(va.slice(i, i + 5), vb.slice(i, i + 5));
    if (rr != null) rolling.push({ period: `${years[i]}–${years[i + 4]}`, r: rr });
  }
  // lead-lag correlations: lag k => B(t+k) paired with A(t); k>0 means B shifted later (B leads A by k years)
  const leadLag = [];
  for (let k = -3; k <= 3; k++) {
    const xs = [], ys = [];
    for (const y of years) {
      const yk = String(Number(y) + k);
      if (mb.has(yk)) { xs.push(ma.get(y)); ys.push(mb.get(yk)); }
    }
    const rr = corr(xs, ys);
    if (rr != null) leadLag.push({ lag: k, r: rr, pairs: xs.length });
  }
  const candidates = leadLag.filter((x) => x.lag !== 0 && x.pairs >= 5);
  const best = candidates.sort((x, y) => Math.abs(y.r) - Math.abs(x.r))[0] || null;
  const grade = r == null || years.length < 8 || Math.abs(r) < 0.3 ? 'descriptive' : (best && Math.abs(best.r) >= Math.abs(r) + 0.15 && Math.abs(best.r) >= 0.45 ? 'lead-signal' : 'contemporaneous');
  const gradeZh = grade === 'descriptive' ? '仅描述' : grade === 'contemporaneous' ? '同期相关' : '有领先迹象（探索性）';
  const gradeEn = grade === 'descriptive' ? 'Descriptive only' : grade === 'contemporaneous' ? 'Contemporaneous correlation' : 'Lead signal (exploratory)';
  const sameDir = years.length > 1 ? years.slice(1).map((y, i) => { const da = va[i + 1] - va[i], db = vb[i + 1] - vb[i]; return da === 0 || db === 0 ? null : (da * db > 0 ? 1 : 0); }).filter((x) => x != null) : [];
  const sameDirPct = sameDir.length ? Math.round(sameDir.reduce((s, v) => s + v, 0) / sameDir.length * 100) : null;
  const evA = avgChange(ma, years, true), evAn = avgChange(ma, years, false);
  const evB = avgChange(mb, years, true), evBn = avgChange(mb, years, false);
  const research = {
    hypothesisZh: `可证伪假设：${a.titleZh} 与 ${b.titleZh} 若共享宏观周期、成本或需求机制，则同期或 1–3 年领先/滞后相关应系统性偏离 0；若只是共同趋势或巧合，则分段与反例检验不稳定。`,
    hypothesisEn: `Falsifiable hypothesis: if ${a.titleEn} and ${b.titleEn} share a macro cycle, cost or demand mechanism, contemporaneous or 1–3 year lead/lag correlation should systematically depart from zero; common trends or coincidence should not survive sub-period checks.`,
    alignmentZh: `指标 A=${aId}（${a.unitZh || '—'}，${a.frequency || 'annual'}）；指标 B=${bId}（${b.unitZh || '—'}，${b.frequency || 'annual'}）；分别按年取算术平均后对齐年份；共同年份 ${years.length}（${years.length ? years[0] + '–' + years.at(-1) : '—'}）；缺失年份剔除，不插值。`,
    alignmentEn: `A=${aId} (${a.unitEn || '—'}, ${a.frequency || 'annual'}); B=${bId} (${b.unitEn || '—'}, ${b.frequency || 'annual'}); annual arithmetic means aligned by year; ${years.length} common years (${years.length ? years[0] + '–' + years.at(-1) : '—'}); missing years dropped, no interpolation.`,
    descriptive: { sameDirectionPct: sameDirPct, comparableChanges: sameDir.length, noteZh: '描述层只列同向变化比例与区间，不作预测。', noteEn: 'Descriptive layer reports same-direction share and range only; no forecast.' },
    correlation: { pearson: r, n: years.length },
    rolling: { windowYears: 5, windows: rolling, min: rolling.length ? Math.min(...rolling.map((x) => x.r)) : null, max: rolling.length ? Math.max(...rolling.map((x) => x.r)) : null, latest: rolling.length ? rolling.at(-1) : null },
    leadLag: { conventionZh: 'lag k 表示把 B 平移 k 年与 A 对齐；k>0 为 B 晚于 A（若显著则可探索 A 领先 B）；k<0 为 B 早于 A。', conventionEn: 'lag k shifts B by k years relative to A; k>0 means B later than A (potential A leads B); k<0 means B earlier.', values: leadLag, best: best ? { lag: best.lag, r: best.r, pairs: best.pairs } : null, multipleTestingNoteZh: '最多 6 个非零滞后的探索性比较，存在多重检验与数据挖掘风险。', multipleTestingNoteEn: 'Up to six non-zero lags explored; multiple-testing and data-mining risk.' },
    eventStudy: { eventYears: EVENT_YEARS, aEvent: evA, aNonEvent: evAn, bEvent: evB, bNonEvent: evBn, noteZh: '事件组为 2008 与 2020 年；仅比较相邻年份百分比变化的简单均值，不控制其他冲击。', noteEn: 'Event group = 2008 and 2020; simple mean of adjacent-year % changes, no controls.' },
    grade, gradeZh, gradeEn,
    conclusionZh: grade === 'lead-signal' ? `同期 r=${r}；滞后 ${best.lag} 年相关 r=${best.r} 更突出。仅为探索性领先迹象，需分段、事件与样本外检验，不能作因果或交易依据。` : grade === 'contemporaneous' ? `同期 r=${r}（n=${years.length}），按规则列为“同期相关”；需滚动窗口、领先滞后和事件检验，不能据此预测。` : `同期 r=${r ?? '—'}（n=${years.length}），共同观察不足或相关偏弱，结论降级为“仅描述”，作为反例与边界提醒。`,
    conclusionEn: grade === 'lead-signal' ? `Contemporaneous r=${r}; lag ${best.lag}y correlation r=${best.r} is stronger. Exploratory lead signal only; requires sub-period, event and out-of-sample checks; not causal or trading advice.` : grade === 'contemporaneous' ? `Contemporaneous r=${r} (n=${years.length}), graded 'contemporaneous correlation'; check rolling windows, lead-lag and events; not a forecast.` : `Contemporaneous r=${r ?? '—'} (n=${years.length}); limited overlap or weak correlation, downgraded to 'descriptive' as a reminder of limits.`,
    counterexamplesZh: ['共同趋势、结构变迁、口径修订与异常年份可制造或掩盖相关。', '年度平均会丢失年内拐点；样本长度不足时相关不稳定。', '未做因果识别，不构成投资建议。'],
    counterexamplesEn: ['Common trends, structural breaks, definition revisions and outliers can create or hide correlation.', 'Annual averaging hides intra-year turning points; short samples are unstable.', 'No causal identification; not investment advice.'],
    reproducible: { script: 'content/economic-data-observatory/scripts/build-curiosities.mjs', snapshotDate: '2026-12-30', formula: 'Pearson r on annual means; rolling window = 5 years; lead/lag k = -3..3 years; event years = 2008, 2020', downloads: `data/curiosities.json#${slug}` }
  };
  const item = {
    slug, titleZh: zh, titleEn: en, indicatorA: aId, indicatorB: bId,
    questionZh: `${a.titleZh} 与 ${b.titleZh} 有关系吗？`,
    questionEn: `${a.titleEn} and ${b.titleEn}: do they move together?`,
    period: years.length ? `${years[0]}–${years.at(-1)}` : '—',
    commonYears: years.length,
    correlation: r,
    conclusionZh: research.conclusionZh,
    conclusionEn: research.conclusionEn,
    methodZh: '年度均值对齐后计算 Pearson 相关（探索性、非因果），并给出 5 年滚动窗口、±3 年领先滞后与 2008/2020 事件年的描述性统计；同时展示各自走势与来源。',
    methodEn: 'Pearson correlation on annual averages (exploratory, non-causal), plus 5-year rolling windows, ±3-year lead/lag and descriptive 2008/2020 event-year changes; show both series and sources.',
    limitsZh: research.counterexamplesZh,
    limitsEn: research.counterexamplesEn,
    sourceA: regMap.get(aId).sourceId, sourceB: regMap.get(bId).sourceId,
    licenseZh: `${regMap.get(aId).licenseZh}；${regMap.get(bId).licenseZh}`,
    licenseEn: `${regMap.get(aId).licenseEn}; ${regMap.get(bId).licenseEn}`,
    status: 'exploratory',
    research
  };
  out.push(item);
  researchNotes.push({ slug, titleZh: zh, titleEn: en, indicatorA: aId, indicatorB: bId, sourceA: item.sourceA, sourceB: item.sourceB, period: item.period, commonYears: item.commonYears, grade, gradeZh, gradeEn, questionZh: item.questionZh, questionEn: item.questionEn, licenseZh: item.licenseZh, licenseEn: item.licenseEn, ...research });
}
const generatedAt = new Date().toISOString();
const payload = { schema: 'curiosities/v1', generatedAt, count: out.length, curiosities: out };
const researchPayload = { schema: 'research-notes/v1', generatedAt, count: researchNotes.length, methodNoteZh: '所有研究笔记基于真实公开指标年度均值，给出同期 Pearson、5 年滚动相关、±3 年领先滞后与 2008/2020 事件年描述；探索性、非因果、不构成投资建议。', methodNoteEn: 'All notes use annual means of real public indicators with Pearson, 5-year rolling correlation, ±3-year lead/lag and 2008/2020 event-year description; exploratory, non-causal, not investment advice.', notes: researchNotes };
fs.writeFileSync(path.join(ROOT, 'data', 'curiosities.json'), JSON.stringify(payload, null, 2) + '\n', 'utf8');
fs.writeFileSync(path.join(ROOT, 'data', 'research-notes.json'), JSON.stringify(researchPayload, null, 2) + '\n', 'utf8');
const coreCharts = path.resolve(ROOT, '..', '..', 'core', 'src', 'modules', 'charts');
fs.mkdirSync(coreCharts, { recursive: true });
fs.writeFileSync(path.join(coreCharts, 'curiosities.generated.json'), JSON.stringify(payload, null, 2) + '\n', 'utf8');
fs.writeFileSync(path.join(coreCharts, 'researchNotes.generated.json'), JSON.stringify(researchPayload, null, 2) + '\n', 'utf8');
console.log('wrote curiosities', out.length, 'with correlation', out.filter((x) => x.correlation != null).length, 'research notes', researchNotes.length, 'grades', researchNotes.reduce((o, x) => (o[x.grade] = (o[x.grade] || 0) + 1, o), {}));