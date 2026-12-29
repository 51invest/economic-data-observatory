// Fetch fourth batch of World Bank WDI indicators: output/external sector, education, health capacity, environment/land.
// Appends to the 2026-12-29 snapshot; run: node scripts/fetch-wave-economy-society-2.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SNAPSHOT_DATE = '2026-12-29';
const RAW_DIR = path.join(ROOT, 'data', 'raw', SNAPSHOT_DATE);
const SNAP_FILE = path.join(ROOT, 'data', 'snapshots', SNAPSHOT_DATE, 'indicators.json');
fs.mkdirSync(RAW_DIR, { recursive: true });
const UA = '51invest Data Observatory research@51invest.com';
const COUNTRIES = ['WLD', 'CHN', 'IND', 'USA', 'EUU'];
const META = { WLD: ['world','世界','World'], CHN: ['china','中国','China'], IND: ['india','印度','India'], USA: ['usa','美国','United States'], EUU: ['eu','欧盟','European Union'] };
// [id, code, group, titleZh, titleEn, unitZh, unitEn, decimals, shortZh, shortEn, readZh, readEn, limitsZh, limitsEn]
const ROWS = [
  ['gdp-ppp-per-capita','NY.GDP.PCAP.PP.CD','economy','人均 GDP（购买力平价）','GDP per capita, PPP (current international $)','国际元 / 人','current international $ per person',0,'按购买力平价调整后的人均产出：剔除物价与汇率差异后的生活水平比较。','PPP-adjusted output per person: living-standard comparison after stripping price and exchange-rate differences.',['中国按 PPP 计算的人均 GDP 明显高于现价美元口径，印度同样；美国与欧盟领先。','适合比较实际购买力，不适合比较国际市场的美元收入或贸易规模。'],['PPP 换算因子依赖国际比较项目（ICP）的价格调查，更新有滞后。','不反映分配、环境成本与家庭外的公共服务质量。'],['World Bank WDI 人均 GDP（PPP，现价国际元，NY.GDP.PCAP.PP.CD），含世界、中国、印度、美国、欧盟；空值不插值。','GDP per capita, PPP (NY.GDP.PCAP.PP.CD) from World Bank WDI for world, China, India, US, EU; nulls dropped.']],
  ['gross-domestic-product','NY.GDP.MKTP.CD','economy','GDP 总量（现价美元）','GDP (current US$)','现价美元','current US$',0,'一个国家/经济体一年生产的最终商品与服务总价值：经济规模的粗刻度。','Total value of final goods and services produced in a year: a rough scale gauge.',['美国与欧盟 GDP 总量最大，中国次之且远超印度；世界总量为全球合计。','总量决定绝对体量（军费、研发、排放），但人均才反映生活水平。'],['现价美元受汇率与通胀影响；跨国比较需与 PPP、人均口径同看。','不衡量分配、非市场活动与环境耗减。'],['World Bank WDI GDP（现价美元，NY.GDP.MKTP.CD），含世界、中国、印度、美国、欧盟；空值不插值。','GDP (current US$, NY.GDP.MKTP.CD) from World Bank WDI for world, China, India, US, EU; nulls dropped.']],
  ['exports-gdp','NE.EXP.GNFS.ZS','economy','出口占 GDP 比例','Exports of goods and services (% of GDP)','% GDP','% of GDP',1,'商品与服务出口占 GDP 比重：外需对经济的拉动与全球分工的参与度。','Exports of goods and services as a share of GDP: external demand and participation in global division of labour.',['欧盟与中国出口占比较高，美国较低；世界平均在 25% 左右。','出口占比高既可能来自制造业竞争力，也可能来自加工组装与转口贸易。'],['不反映出口的国内增加值、利润与技术含量。','转口贸易、加工贸易与大宗商品价格会放大或压低占比。'],['World Bank WDI 商品与服务出口占 GDP 比例（NE.EXP.GNFS.ZS），含世界、中国、印度、美国、欧盟；空值不插值。','Exports of goods and services (% of GDP, NE.EXP.GNFS.ZS) from World Bank WDI; nulls dropped.']],
  ['imports-gdp','NE.IMP.GNFS.ZS','economy','进口占 GDP 比例','Imports of goods and services (% of GDP)','% GDP','% of GDP',1,'商品与服务进口占 GDP 比重：对外部能源、中间品与消费品的依赖。','Imports of goods and services as a share of GDP: reliance on external energy, inputs and consumer goods.',['开放型经济体进口占比高；美国进口占比低于欧盟与世界平均。','与出口占比合看，可理解贸易差额与全球价值链嵌入。'],['不区分最终品、中间品与能源进口。','进口占比高不一定是坏事，可能反映专业化与消费选择。'],['World Bank WDI 商品与服务进口占 GDP 比例（NE.IMP.GNFS.ZS），含世界、中国、印度、美国、欧盟；空值不插值。','Imports of goods and services (% of GDP, NE.IMP.GNFS.ZS) from World Bank WDI; nulls dropped.']],
  ['fdi-inflows-gdp','BX.KLT.DINV.WD.GD.ZS','economy','外商直接投资净流入占 GDP 比例','Foreign direct investment, net inflows (% of GDP)','% GDP','% of GDP',1,'跨国企业在本国新建、并购与再投资形成的净流入：外部资本与技术的载体。','Net FDI inflows through greenfield, M&A and reinvestment: a carrier of foreign capital and technology.',['中国长期保持较高 FDI 流入占比，美国、欧盟与印度波动较大。','FDI 既带来资本与就业，也可能伴随利润汇出、环境压力与技术锁定。'],['不反映存量、资本外逃或通过避税地的中转投资。','净流入可能与并购、资产价格和汇率周期高度相关。'],['World Bank WDI 外商直接投资净流入占 GDP 比例（BX.KLT.DINV.WD.GD.ZS），含世界、中国、印度、美国、欧盟；空值不插值。','FDI net inflows (% of GDP, BX.KLT.DINV.WD.GD.ZS) from World Bank WDI; nulls dropped.']],
  ['remittances-gdp','BX.TRF.PWKR.DT.GD.ZS','economy','个人汇款收入占 GDP 比例','Personal remittances received (% of GDP)','% GDP','% of GDP',1,'海外劳工汇回本国的个人转移收入占 GDP 比重：移民、家庭支持与外部融资。','Personal remittances from abroad as a share of GDP: migration, household support and external financing.',['印度、中国等侨汇大国规模大但占 GDP 比重不一定高；小型经济体占比常更高。','汇款通常较稳定，危机时甚至逆周期增加，是许多家庭的重要收入来源。'],['不反映汇款成本、地下渠道或移民福利。','占比高可能意味着依赖外部劳动力市场，而非本地经济增长。'],['World Bank WDI 个人汇款收入占 GDP 比例（BX.TRF.PWKR.DT.GD.ZS），含世界、中国、印度、美国、欧盟；空值不插值。','Personal remittances received (% of GDP, BX.TRF.PWKR.DT.GD.ZS) from World Bank WDI; nulls dropped.']],
  ['poverty-rate','SI.POV.DDAY','society','极端贫困发生率（$2.15/天）','Poverty headcount ratio at $2.15 a day (2017 PPP, %)','% 人口','% of population',1,'按 2017 年 PPP 每天 2.15 美元国际贫困线衡量的贫困人口比例。','Share of people below the international poverty line of $2.15 a day (2017 PPP).',['世界极端贫困率长期下降，中国大幅下降；印度仍高于世界平均，美国与欧盟按此口径极低。','它与收入增长、粮食、健康、教育等指标共同构成发展图景。'],['国际贫困线是绝对最低标准，不能衡量相对贫困或中高收入国家贫困。','调查年份不一致，最新估计常需数年才更新；PPP 换算也会修订。'],['World Bank WDI 极端贫困发生率（SI.POV.DDAY，2017 PPP 每天 2.15 美元口径，模型估计），含世界、中国、印度、美国、欧盟；空值不插值。','Poverty headcount ratio at $2.15 a day (SI.POV.DDAY, 2017 PPP, modelled) from World Bank WDI; nulls dropped.']],
  ['secondary-enrollment','SE.SEC.ENRR','society','中学毛入学率','Secondary school enrolment (gross)','% 适龄人口（毛入学）','% gross enrolment',1,'中学在校生占适龄人口比例：基础教育向中等教育延伸的普及程度。','Secondary enrolment as a share of the age cohort: how far basic education extends into secondary level.',['中国、美国与欧盟中学毛入学率接近或超过 100%，印度与世界平均较低。','毛入学率包含超龄学生，可能超过 100%。'],['不反映教育质量、毕业率或技能匹配。','毛入学率会高估适龄人口的实际在学比例。'],['World Bank WDI 中学毛入学率（SE.SEC.ENRR），含世界、中国、印度、美国、欧盟；空值不插值。','Secondary school enrolment, gross (SE.SEC.ENRR) from World Bank WDI; nulls dropped.']],
  ['education-spending-gdp','SE.XPD.TOTL.GD.ZS','society','政府教育支出占 GDP 比例','Government expenditure on education (% of GDP)','% GDP','% of GDP',1,'政府教育支出占 GDP 比重：公共人力资本投入的规模刻度。','Government spending on education as a share of GDP: scale of public human-capital investment.',['欧盟、美国与世界平均教育支出占比通常高于印度；中国接近世界中高收入水平。','教育投入需与入学率、学习结果、教师质量一起看。'],['只含政府支出，不含家庭与私人培训投入。','支出占 GDP 高不等于教育质量高或分配公平。'],['World Bank WDI 政府教育支出占 GDP 比例（SE.XPD.TOTL.GD.ZS），含世界、中国、印度、美国、欧盟；空值不插值。','Government expenditure on education (% of GDP, SE.XPD.TOTL.GD.ZS) from World Bank WDI; nulls dropped.']],
  ['hospital-beds','SH.MED.BEDS.ZS','society','每千人口医院床位','Hospital beds per 1,000 people','床位 / 千人','beds per 1,000 people',2,'每千名居民拥有的医院病床数：住院服务与医疗系统容量的直接指标。','Hospital beds per 1,000 residents: a direct gauge of inpatient capacity.',['中国、欧盟与美国每千人口床位高于印度；老龄化会推高长期照护与住院需求。','床位数需与医生数、护士数、平均住院日与基层医疗一起看。'],['不反映床位质量、使用效率或可及性。','各国对“医院床位”的统计口径（急性期/长期照护）不同。'],['World Bank WDI 每千人口医院床位（SH.MED.BEDS.ZS），含世界、中国、印度、美国、欧盟；空值不插值。','Hospital beds per 1,000 people (SH.MED.BEDS.ZS) from World Bank WDI; nulls dropped.']],
  ['immunization-dpt','SH.IMM.MEAS','society','白百破疫苗接种率（12—23 月龄）','Immunization, DPT (% of children ages 12–23 months)','% 儿童','% of children',0,'12—23 月龄儿童完成白喉-破伤风-百日咳疫苗基础免疫的比例：基层公共卫生覆盖的经典指标。','Share of children aged 12–23 months receiving DPT immunization: a classic gauge of primary public-health coverage.',['世界、中国、美国与欧盟接种率接近 90% 以上，印度也大幅提升。','高接种率需要冷链、基层卫生人员与稳定资金。'],['不反映疫苗质量、及时接种或家长信任。','部分国家依赖行政上报，调查校正后可能下调。'],['World Bank WDI / WHO-UNICEF 白百破免疫接种率（SH.IMM.MEAS），含世界、中国、印度、美国、欧盟；空值不插值。','DPT immunization coverage among children 12–23 months (SH.IMM.MEAS, WHO-UNICEF) from World Bank WDI; nulls dropped.']],
  ['child-stunting','SH.STA.STNT.ZS','society','5 岁以下儿童生长迟缓率','Prevalence of stunting, height for age (% under 5)','% 5 岁以下儿童','% of children under 5',1,'5 岁以下儿童身高低于同龄标准 -2 个标准差的比例：长期营养不良与慢性疾病的综合刻度。','Share of children under 5 more than two standard deviations below height-for-age: a combined gauge of chronic undernutrition and disease.',['世界与中国、印度差距明显；印度仍较高，欧美很低。','生长迟缓与认知发展、未来收入与代际传递相关。'],['基于 WHO 生长标准与调查估计，更新年份不一。','不反映超重、微量营养素缺乏或儿童心理发展。'],['World Bank WDI / UNICEF-WHO 5 岁以下儿童生长迟缓率（SH.STA.STNT.ZS），含世界、中国、印度、美国、欧盟；空值不插值。','Prevalence of stunting among children under 5 (SH.STA.STNT.ZS, UNICEF-WHO) from World Bank WDI; nulls dropped.']],
  ['out-of-pocket-health','SH.XPD.OOPC.CH.ZS','society','个人自付医疗支出占比','Out-of-pocket expenditure (% of current health expenditure)','% 经常性医疗支出','% of current health expenditure',1,'居民自付医疗费用占经常性医疗支出比例：医疗保障与家庭财务风险的核心指标。','Out-of-pocket spending as a share of current health expenditure: a core gauge of financial protection.',['印度自付比例较高，中国居中，美国与欧盟相对较低；自付高意味着家庭因病致贫风险更大。','与医疗支出占 GDP、公共支出占比一起看，能判断筹资结构。'],['不反映自付的实际金额、灾难性支出发生率或服务质量。','各国医疗筹资口径与自费项目（牙科、药品、长期照护）不同。'],['World Bank WDI / WHO GHED 个人自付医疗支出占经常性医疗支出比例（SH.XPD.OOPC.CH.ZS），含世界、中国、印度、美国、欧盟；空值不插值。','Out-of-pocket expenditure as % of current health expenditure (SH.XPD.OOPC.CH.ZS, WHO GHED) from World Bank WDI; nulls dropped.']],
  ['renewable-electricity','EG.ELC.RNEW.ZS','environment','可再生能源发电占比','Renewable electricity output (% of total electricity output)','% 总发电量','% of total electricity output',1,'水力、风力、太阳能、生物质等可再生能源发电占总发电比例：电力部门脱碳的直接刻度。','Renewable electricity (hydro, wind, solar, bio) as a share of total generation: direct gauge of power-sector decarbonisation.',['欧盟、中国增长较快，巴西/北欧等高；美国、印度仍在爬坡，世界平均约三成。','与可再生能源消费占比、CO₂ 排放、能源使用量一起看。'],['受水电波动、统计口径与装机结构影响。','不反映电力系统稳定性、储能成本或电网消纳能力。'],['World Bank WDI / IEA 可再生能源发电占比（EG.ELC.RNEW.ZS），含世界、中国、印度、美国、欧盟；空值不插值。','Renewable electricity output as % of total generation (EG.ELC.RNEW.ZS, IEA) from World Bank WDI; nulls dropped.']],
  ['freshwater-withdrawals','ER.H2O.FWTL.ZS','environment','淡水抽取量占可再生淡水资源比例','Annual freshwater withdrawals (% of internal resources)','% 内部可再生资源','% of internal renewable resources',1,'年淡水抽取量占国内可再生淡水资源比例：水资源压力与可持续性的粗指标。','Annual freshwater withdrawals as a share of internal renewable freshwater resources: a rough gauge of water stress.',['印度、中国抽取占比较高，美国、欧盟较低；世界平均约 18%。','高比例意味着农业、工业与城市用水竞争更激烈。'],['不反映实际可用水量、季节分布或水质污染。','各国水资源估算与跨境河流口径不同。'],['World Bank WDI 淡水抽取量占国内可再生淡水资源比例（ER.H2O.FWTL.ZS，FAO AQUASTAT），含世界、中国、印度、美国、欧盟；空值不插值。','Annual freshwater withdrawals as % of internal renewable resources (ER.H2O.FWTL.ZS, FAO AQUASTAT) from World Bank WDI; nulls dropped.']],
  ['protected-areas','ER.PTD.TOTL.ZS','environment','陆地与海洋保护区占比','Terrestrial and marine protected areas (% of total territorial area)','% 领土与海域面积','% of territorial area',1,'受保护陆地与海洋面积占总面积比例：生物多样性保护与生态治理的量化刻度。','Share of terrestrial and marine area under protection: a gauge of biodiversity protection and ecosystem governance.',['美国、欧盟、中国、印度保护区占比不一；全球平均约 17%。','保护区数量不等于管理有效性。'],['面积口径不等于生态代表性或管理质量。','各国对“保护区”的定义与统计（是否含社区保护区、海域）不同。'],['World Bank WDI / UNEP-WCMC 陆地与海洋保护区占比（ER.PTD.TOTL.ZS），含世界、中国、印度、美国、欧盟；空值不插值。','Terrestrial and marine protected areas (% of total territorial area, ER.PTD.TOTL.ZS, UNEP-WCMC) from World Bank WDI; nulls dropped.']],
  ['arable-land','AG.LND.ARBL.ZS','environment','耕地占土地面积比例','Arable land (% of land area)','% 土地面积','% of land area',1,'耕地（播种面积+休耕）占土地面积比例：粮食生产最核心的土地资源。','Cropland (sown + fallow) as a share of land area: the key land resource for food production.',['印度耕地占比高，中国、美国、欧盟较低但绝对面积大；世界平均约 10%。','与农业用地、单产、粮食生产与森林覆盖率一起看。'],['不区分休耕与播种，也不反映土地质量或灌溉。','各国耕地定义与统计年份不同。'],['World Bank WDI 耕地占土地面积比例（AG.LND.ARBL.ZS，FAO），含世界、中国、印度、美国、欧盟；空值不插值。','Arable land (% of land area, AG.LND.ARBL.ZS, FAO) from World Bank WDI; nulls dropped.']],
  ['fertilizer-use','AG.CON.FERT.ZS','environment','化肥使用强度','Fertilizer consumption (kg per hectare of arable land)','公斤 / 公顷耕地','kg per hectare of arable land',1,'每公顷耕地的化肥施用量：农业集约化程度与面源污染压力的双面指标。','Fertilizer use per hectare of arable land: a double-edged gauge of agricultural intensification and nutrient pollution.',['中国、欧盟施肥强度较高，印度与美国较低；过高会造成水体富营养化与土壤退化。','与谷物单产、农业用地、淡水抽取一起看。'],['不区分氮磷钾种类与利用率。','过量施用与科学配方施肥的国家平均值无法区分。'],['World Bank WDI 化肥使用强度（AG.CON.FERT.ZS，公斤/公顷耕地，FAO），含世界、中国、印度、美国、欧盟；空值不插值。','Fertilizer consumption per hectare of arable land (AG.CON.FERT.ZS, FAO) from World Bank WDI; nulls dropped.']],
  ['air-transport','IS.AIR.PSGR','economy','航空旅客运量','Air transport, passengers carried','人次','passengers',0,'航空旅客年度运量：全球连接、旅游业与商务往来的活动指标。','Annual air passengers carried: an activity gauge of global connectivity, tourism and business travel.',['美国与中国航空旅客量最大，欧盟合计与印度也较高；2020 年疫情冲击明显。','与城镇化、收入、旅游业开放度一起看。'],['不反映客运周转量（距离）或航空碳排放效率。','疫情、地缘冲突等突发冲击会造成断崖式下降。'],['World Bank WDI / ICAO 航空旅客运量（IS.AIR.PSGR），含世界、中国、印度、美国、欧盟；空值不插值。','Air transport, passengers carried (IS.AIR.PSGR, ICAO) from World Bank WDI; nulls dropped.']],
  ['tourism-arrivals','ST.INT.ARVL','economy','国际旅游入境人次','International tourism, number of arrivals','人次','arrivals',0,'国际旅游入境人次：服务业出口、外汇收入与旅游基础设施的流量指标。','International tourist arrivals: a flow gauge of service exports, foreign exchange and tourism infrastructure.',['欧盟、中国、美国、印度各有特色；欧盟整体入境规模最大，2020 年疫情后逐步恢复。','与航空旅客、收入、汇率和服务业开放度一起看。'],['不反映旅游收入、停留天数或游客消费结构。','各国入境统计口径（过境、商务、边境工人）不同。'],['World Bank WDI / UNWTO 国际旅游入境人次（ST.INT.ARVL），含世界、中国、印度、美国、欧盟；空值不插值。','International tourism arrivals (ST.INT.ARVL, UNWTO) from World Bank WDI; nulls dropped.']]
];

async function fetchSpec(code) {
  const url = `https://api.worldbank.org/v2/country/${COUNTRIES.join(';')}/indicator/${code}?format=json&per_page=1000&date=1960:2025`;
  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(45000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (!Array.isArray(json) || !Array.isArray(json[1])) throw new Error(`unexpected response for ${code}`);
  return json;
}

const base = JSON.parse(fs.readFileSync(SNAP_FILE, 'utf8'));
const newIds = new Set(ROWS.map((r) => r[0]));
const kept = (base.indicators || []).filter((x) => !newIds.has(x.id));
const results = [];
for (const [id, code, group, titleZh, titleEn, unitZh, unitEn, decimals, shortZh, shortEn, read, limits, method] of ROWS) {
  let json;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try { json = await fetchSpec(code); break; }
    catch (err) { if (attempt === 3) throw new Error(`${id} (${code}) failed: ${err.message}`); await new Promise((r) => setTimeout(r, 1500 * attempt)); }
  }
  fs.writeFileSync(path.join(RAW_DIR, `worldbank-${id}.json`), JSON.stringify(json, null, 2) + '\n', 'utf8');
  const byIso = new Map();
  for (const row of json[1]) {
    if (row.value === null || row.value === undefined) continue;
    if (!byIso.has(row.countryiso3code)) byIso.set(row.countryiso3code, []);
    byIso.get(row.countryiso3code).push([String(row.date), Number(row.value)]);
  }
  const series = [];
  for (const iso of COUNTRIES) {
    const pts = (byIso.get(iso) || []).sort((a, b) => a[0].localeCompare(b[0]));
    if (!pts.length) continue;
    const [key, nameZh, nameEn] = META[iso];
    const rounded = pts.map(([d, v]) => [d, decimals === 0 ? Math.round(v) : Math.round(v * 10 ** decimals) / 10 ** decimals]);
    series.push({ key, nameZh, nameEn, unitZh, unitEn, points: rounded });
  }
  if (series.length < 2) throw new Error(`${id}: fewer than 2 series with data`);
  const allDates = series.flatMap((s) => s.points.map((p) => p[0])).sort();
  results.push({
    id, group, titleZh, titleEn, shortZh, shortEn, unitZh, unitEn, frequency: 'annual',
    sourceZh: `World Bank World Development Indicators（WDI，指标 ${code}，API 取数 ${SNAPSHOT_DATE}）`,
    sourceEn: `World Bank World Development Indicators (WDI, series ${code}, API retrieved ${SNAPSHOT_DATE})`,
    sourceUrl: `https://data.worldbank.org/indicator/${code}`,
    licenseZh: 'World Bank Open Data，CC BY 4.0（署名 World Bank；可展示与再分发，须注明是否修改）。',
    licenseEn: 'World Bank Open Data, CC BY 4.0 (attribution to World Bank; display and redistribution permitted with modification notice).',
    methodZh: method[0], methodEn: method[1], readZh: [read[0]], readEn: [read[1]], limitsZh: [limits[0]], limitsEn: [limits[1]], chartType: 'line-area', series
  });
  console.log(id, code, `${allDates[0]}–${allDates.at(-1)}`, series.map((s) => s.key).join(','));
}
const snapshot = {
  ...base,
  snapshotId: SNAPSHOT_DATE,
  retrievedAt: new Date().toISOString(),
  note: '2026-12-29 专题快照：世界银行 WDI 专题指标（第一批 11 + 第二批 20 + 第三批 20 + 第四批 20 = 71 项）；与 2026-12-22 的 29 项指标快照合并读取，共 100 项。',
  indicators: [...kept, ...results]
};
fs.writeFileSync(SNAP_FILE, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
console.log(`wrote ${SNAP_FILE} total ${snapshot.indicators.length} indicators in snapshot; new ${results.length}`);