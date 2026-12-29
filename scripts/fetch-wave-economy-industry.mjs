// Fetch third batch of World Bank WDI indicators: demographic structure, labour, output, prices, fiscal, trade, industry, land and health capacity.
// Appends to the 2026-12-29 snapshot; run: node scripts/fetch-wave-economy-industry.mjs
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
const META = {
  WLD: { key: 'world', nameZh: '世界', nameEn: 'World' },
  CHN: { key: 'china', nameZh: '中国', nameEn: 'China' },
  IND: { key: 'india', nameZh: '印度', nameEn: 'India' },
  USA: { key: 'usa', nameZh: '美国', nameEn: 'United States' },
  EUU: { key: 'eu', nameZh: '欧盟', nameEn: 'European Union' }
};
const S = (id, code, group, titleZh, titleEn, shortZh, shortEn, unitZh, unitEn, decimals, readZh, readEn, limitsZh, limitsEn, methodZh, methodEn) => ({
  id, code, group, titleZh, titleEn, shortZh, shortEn, unitZh, unitEn, decimals, readZh, readEn, limitsZh, limitsEn, methodZh, methodEn
});
const SPECS = [
  S('working-age-share', 'SP.POP.1564.TO.ZS', 'society', '劳动年龄人口占比（15—64 岁）', 'Working-age population (% of total)', '15—64 岁人口占总人口比例：人口红利的直接刻度，也是增长潜力的来源之一。', 'Share of people aged 15–64: a direct gauge of the demographic dividend and one input to growth potential.', '% 人口', '% of population', 2,
    ['占比高意味着劳动年龄人口相对充裕，但需与劳动参与率、就业一起看。', '中国占比已过峰值并回落，印度仍处高位，欧美相对稳定。', '与少年儿童、老年占比合看，才能理解抚养负担的转移。'],
    ['A high share means a larger working-age population, but participation and employment also matter.', 'China’s share has passed its peak; India remains high; the US and EU are steadier.', 'Read with child and old-age shares to see how dependency shifts.'],
    ['不反映实际劳动参与、就业或生产率。', '年龄界限把 15 岁与 64 岁两端人群一刀切。', '受人口普查与移民估计影响。'],
    ['Does not show participation, employment or productivity.', 'The 15–64 cut-off is arbitrary at both ends.', 'Census and migration estimates affect the share.'],
    '世界银行 WDI 年度 15—64 岁人口占总人口比例（SP.POP.1564.TO.ZS），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。', 'Annual population aged 15–64 as % of total (SP.POP.1564.TO.ZS) from World Bank WDI; nulls dropped, no interpolation.'),
  S('youth-dependency', 'SP.POP.DPND.YG', 'society', '少年儿童抚养比', 'Age dependency ratio, young', '每 100 名劳动年龄人口对应多少名 0—14 岁儿童：教育、照护与家庭负担的简化刻度。', 'Children aged 0–14 per 100 working-age people: a simple gauge of schooling, care and household burdens.', '0—14 岁人口 / 100 劳动年龄人口', 'children 0–14 per 100 working-age people', 1,
    ['比值下降通常伴随生育率下降与教育扩张。', '印度与世界的少年儿童抚养比高于中国、美国与欧盟。', '与老年抚养比合看即总抚养比。'],
    ['Falling ratios usually accompany lower fertility and education expansion.', 'India and the world have higher youth dependency than China, the US and the EU.', 'Add old-age dependency for the total ratio.'],
    ['假设 15—64 岁全部就业，现实并非如此。', '不反映儿童实际在校、照护成本或质量。', '年龄结构变化比政策变化慢，短期读数不宜过度解读。'],
    ['Assumes everyone aged 15–64 works, which is rarely true.', 'Ignores actual schooling, care costs and quality.', 'Age structure moves slowly; short-run readings deserve caution.'],
    '世界银行 WDI 少年儿童抚养比（SP.POP.DPND.YG，0—14 岁人口/15—64 岁人口×100），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。', 'Young-age dependency ratio (SP.POP.DPND.YG, people 0–14 per 100 people aged 15–64) from World Bank WDI; nulls dropped, no interpolation.'),
  S('total-dependency', 'SP.POP.DPND', 'society', '总抚养比', 'Age dependency ratio, total', '每 100 名劳动年龄人口需要抚养多少儿童与老人：把两端负担加总。', 'Children and older people per 100 working-age people: the combined dependency burden.', '受抚养人口 / 100 劳动年龄人口', 'dependants per 100 working-age people', 1,
    ['总抚养比先降后升是人口转变的典型路径：少年儿童负担先降，老年负担后升。', '当前世界整体与印度低于欧美，部分反映年龄结构差异。', '它描述人口结构，不等于财政或家庭实际转移规模。'],
    ['A U-shaped path is typical: child dependency falls first, old-age dependency rises later.', 'The world and India currently have lower ratios than the US and EU, reflecting age structure.', 'It describes age structure, not actual fiscal or household transfers.'],
    ['不反映就业率、退休年龄、储蓄与制度安排。', '年龄门槛把青少年、老年人之外的人群全部视为劳动者。', '跨国比较需注意人口估计差异。'],
    ['Ignores employment, retirement age, savings and institutions.', 'Treats everyone outside the age brackets as working.', 'Cross-country population estimates differ.'],
    '世界银行 WDI 总抚养比（SP.POP.DPND，（0—14 岁 + 65 岁以上）/15—64 岁人口×100），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。', 'Total age dependency ratio (SP.POP.DPND, people 0–14 and 65+ per 100 people aged 15–64) from World Bank WDI; nulls dropped, no interpolation.'),
  S('population-density', 'EN.POP.DNST', 'society', '人口密度', 'Population density', '每平方公里土地承载多少人口：城市化、土地与基础设施压力的基础空间指标。', 'People per square kilometre of land area: a basic spatial gauge of land, infrastructure and settlement pressure.', '人 / 平方公里', 'people per sq. km', 1,
    ['密度高并不自动意味着拥挤或低生活质量，取决于城市形态、基础设施与土地制度。', '印度、中国显著高于美国与欧盟平均，世界整体居中。', '与城镇化率、耕地占比一起看，能理解土地与粮食约束。'],
    ['High density does not automatically mean crowding or poor living standards — urban form and infrastructure matter.', 'India and China are far denser than the US and the EU average; the world sits in between.', 'Read with urbanisation and arable land share to understand land constraints.'],
    ['不反映人口分布是否集中在大城市。', '土地面积口径（不含水域）与人口估计差异会影响数值。', '国家平均值掩盖巨大区域内部差异。'],
    ['Does not show whether people are concentrated in large cities.', 'Land-area definitions and population estimates affect values.', 'National averages hide large regional differences.'],
    '世界银行 WDI 人口密度（EN.POP.DNST，每平方公里土地面积人口数），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。', 'Population density (EN.POP.DNST, people per sq. km of land area) from World Bank WDI; nulls dropped, no interpolation.'),
  S('urban-population', 'SP.URB.TOTL', 'society', '城镇人口', 'Urban population', '居住在城市与城镇的人口规模：消费、住房、交通与公共服务需求的空间基础。', 'Number of people living in urban areas: the spatial base for consumption, housing, transport and public services.', '人', 'people', 0,
    ['中国城镇人口已超过欧盟与美国总人口规模，印度城镇人口也在快速上升。', '城镇人口增长既来自自然增长，也来自乡城迁移与区划调整。', '与城镇化率、人均收入、能源消费一起看，能理解需求结构变化。'],
    ['China’s urban population exceeds the combined US and EU; India’s is rising rapidly.', 'Urban population grows through natural increase, rural–urban migration and reclassification.', 'Pair with urbanisation rate, income and energy use to understand demand shifts.'],
    ['各国“城镇”定义不同，区划调整会造成口径跳变。', '不反映城市内部贫富、非正规就业或基础设施质量。', '规模大不等于城市化水平高，需与城镇化率同看。'],
    ['National definitions of “urban” differ; reclassification can cause jumps.', 'Ignores intra-city inequality, informal work and infrastructure quality.', 'Scale is not the same as urbanisation level; read with the share.'],
    '世界银行 WDI 城镇人口（SP.URB.TOTL，按各国城镇定义），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。', 'Urban population (SP.URB.TOTL, using national urban definitions) from World Bank WDI; nulls dropped, no interpolation.'),
  S('rural-population', 'SP.RUR.TOTL', 'society', '农村人口', 'Rural population', '居住在农村地区的人口规模：农业、土地、基础设施与脱贫政策的目标人群。', 'Number of people living in rural areas: the constituency for agriculture, land, infrastructure and poverty policy.', '人', 'people', 0,
    ['印度农村人口仍占全球较大比重，中国农村人口持续下降。', '农村人口减少通常与城镇化、非农就业与人口转变同步。', '与农业用地、粮食产量、基础设施可达性一起看。'],
    ['India still accounts for a large share of the world’s rural population; China’s rural population keeps falling.', 'Rural population decline usually tracks urbanisation and non-farm employment.', 'Read with agricultural land, food output and access to services.'],
    ['各国城乡划分标准不同，城市扩张会被重新归类为城镇。', '不反映农村内部收入、土地权利与公共服务差异。', '人口规模不等于农业劳动力规模。'],
    ['Urban–rural classification differs; city expansion is reclassified as urban.', 'Does not show rural income, land rights or service gaps.', 'Rural population is not the same as agricultural labour.'],
    '世界银行 WDI 农村人口（SP.RUR.TOTL，按各国农村定义），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。', 'Rural population (SP.RUR.TOTL, using national rural definitions) from World Bank WDI; nulls dropped, no interpolation.'),
  S('labor-force-participation', 'SL.TLF.CACT.ZS', 'economy', '劳动年龄人口劳动参与率', 'Labor force participation rate (15+)', '劳动年龄人口中正在工作或积极找工作的人所占比例：增长潜力能否转化为实际劳动供给。', 'Share of the working-age population working or actively looking for work: whether potential labour becomes actual supply.', '% 15 岁以上人口（ILO 估计）', '% of population aged 15+ (ILO modelled)', 1,
    ['劳动参与率高说明更多人进入或寻找工作，但可能因为收入压力或退休年龄较晚。', '中国与美国较高，欧盟与印度相对较低，印度女性参与率尤其偏低。', '与劳动力占比、失业率、劳动生产率一起看，判断增长来源。'],
    ['High participation means more people working or seeking work, though it can reflect income pressure or later retirement.', 'China and the US are higher; the EU and especially India are lower, with Indian female participation notably low.', 'Combine with working-age share, unemployment and productivity to trace growth sources.'],
    ['ILO  modelled estimates for many countries; cross-country survey definitions differ.', '不区分正规与非正规就业、工时不足或过度劳动。', '参与率不反映工作质量、工资或技能匹配。'],
    ['ILO modelled estimates; survey definitions differ across countries.', 'Does not distinguish formal/informal work, underemployment or overwork.', 'Participation says nothing about job quality, wages or skill matching.'],
    '世界银行 WDI / ILO 估计的 15 岁以上人口劳动参与率（SL.TLF.CACT.ZS），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。', 'Labour force participation rate, 15+ (SL.TLF.CACT.ZS, ILO modelled estimates) from World Bank WDI; nulls dropped, no interpolation.'),
  S('female-labor-participation', 'SL.TLF.CACT.FE.ZS', 'economy', '女性劳动参与率', 'Female labor force participation rate (15+)', '15 岁以上女性中工作或积极求职的比例：性别差距、家庭照护与增长潜力的关键指标。', 'Share of women aged 15+ working or seeking work: a key gauge of gender gaps, care burdens and growth potential.', '% 15 岁以上女性（ILO 估计）', '% of women aged 15+ (ILO modelled)', 1,
    ['中国女性劳动参与率高于世界平均，印度显著偏低，美国与欧盟居中。', '女性参与率与教育、托育、产假政策、城镇化及非农就业机会相关。', '与总体劳动参与率、高等教育入学率、生育率一起看，能理解家庭与就业的权衡。'],
    ['China’s female participation is above the world average; India is notably low; the US and EU are in between.', 'Female participation correlates with education, childcare, leave policy, urbanisation and non-farm jobs.', 'Read with overall participation, tertiary enrolment and fertility to understand work–family trade-offs.'],
    ['不反映女性就业的行业、工时、工资或非正规性。', 'ILO  modelled estimates and national definitions vary.', '高参与率不等于性别平等或工作质量。'],
    ['Does not show sector, hours, pay or informality.', 'ILO modelled estimates and national definitions vary.', 'High participation is not the same as gender equality or job quality.'],
    '世界银行 WDI / ILO 估计的 15 岁以上女性劳动参与率（SL.TLF.CACT.FE.ZS），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。', 'Female labour force participation rate, 15+ (SL.TLF.CACT.FE.ZS, ILO modelled) from World Bank WDI; nulls dropped, no interpolation.'),
  S('gdp-per-capita', 'NY.GDP.PCAP.CD', 'economy', '人均 GDP（现价美元）', 'GDP per capita (current US$)', '按现价美元计算的人均产出：跨国比较经济规模的起点，但受汇率与物价影响。', 'Output per person in current US dollars: a starting point for cross-country comparison, sensitive to exchange rates and prices.', '现价美元 / 人', 'current US$ per person', 0,
    ['美国与欧盟人均 GDP 显著高于中国、印度与世界平均。', '中国自加入 WTO 后快速追赶，印度起点较低但增速较快。', '与 GDP 增速、人均 GDP（PPP）、通胀一起看，避免单一汇率偏差。'],
    ['US and EU GDP per capita are far above China, India and the world average.', 'China has caught up fast since WTO accession; India starts lower but grows quickly.', 'Read with growth, PPP per capita and inflation to avoid exchange-rate illusions.'],
    ['现价美元受汇率波动影响，不反映购买力。', 'GDP 不扣除污染、资源耗减、家务与非正规活动。', '人均平均数掩盖收入分配差异。'],
    ['Current dollar values move with exchange rates, not purchasing power.', 'GDP ignores pollution, resource depletion, unpaid care and informal activity.', 'Per-capita averages hide income distribution.'],
    '世界银行 WDI 人均 GDP（现价美元，NY.GDP.PCAP.CD），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。', 'GDP per capita (current US$, NY.GDP.PCAP.CD) from World Bank WDI; nulls dropped, no interpolation.'),
  S('gdp-growth', 'NY.GDP.MKTP.KD.ZG', 'economy', 'GDP 年增长率（不变价）', 'GDP growth (annual %)', '按不变价计算的年经济增长率：剔除通胀后的实际产出变化。', 'Annual real GDP growth in constant prices: output growth after stripping out inflation.', '% 年增长', '% annual growth', 1,
    ['中国过去数十年增速长期高于美国、欧盟与世界平均；印度近年增速靠前。', '增长率的年度波动很大，应看多年度平均或趋势。', '与人口增速、人均 GDP 增速、制造业占比一起看，判断增长的质量与来源。'],
    ['China grew far faster than the US, EU and world for decades; India has been among the fastest recently.', 'Annual growth is volatile; use multi-year averages or trends.', 'Pair with population growth, per-capita growth and manufacturing share for quality and sources.'],
    ['不反映增长分配、环境代价或债务可持续性。', '基数效应使高增长在低收入阶段更容易出现。', '各国统计方法与修订会影响年度增速。'],
    ['Does not show distribution, environmental cost or debt sustainability.', 'Base effects make high growth easier at low income levels.', 'Statistical methods and revisions affect annual rates.'],
    '世界银行 WDI 实际 GDP 年增长率（NY.GDP.MKTP.KD.ZG，不变价），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。', 'Annual real GDP growth (NY.GDP.MKTP.KD.ZG, constant prices) from World Bank WDI; nulls dropped, no interpolation.'),
  S('inflation-cpi', 'FP.CPI.TOTL.ZG', 'economy', '消费价格通胀率（CPI）', 'Inflation, consumer prices (annual %)', '消费者价格指数年涨幅：货币购买力、利率环境与居民生活成本的核心刻度。', 'Annual change in consumer prices: a core gauge of purchasing power, interest rates and household costs.', '% 年涨幅', '% annual change', 1,
    ['高通胀通常伴随货币扩张、供给冲击或汇率贬值；通缩则可能反映需求不足。', '美国 2022 年前后通胀显著上升后回落；中国近年通胀较低。', '与政策利率、GDP 增速、汇率一起看，能理解宏观政策空间。'],
    ['High inflation often follows monetary expansion, supply shocks or currency depreciation; deflation can signal weak demand.', 'US inflation surged around 2022 and then eased; China’s inflation has been low in recent years.', 'Read with policy rates, growth and exchange rates to assess policy space.'],
    ['CPI 篮子与权重各国不同，不能直接比较生活成本水平。', '不反映资产价格（房价、股票）通胀。', '年度平均值可能掩盖年内波动。'],
    ['CPI baskets and weights differ; it is not a cost-of-living level comparison.', 'Does not capture asset-price inflation (housing, equities).', 'Annual averages hide within-year swings.'],
    '世界银行 WDI 消费价格通胀（FP.CPI.TOTL.ZG，年度 CPI 涨幅），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。', 'Consumer price inflation (FP.CPI.TOTL.ZG, annual CPI change) from World Bank WDI; nulls dropped, no interpolation.'),
  S('government-debt-gdp', 'GC.DOD.TOTL.GD.ZS', 'economy', '中央政府债务占 GDP 比例', 'Central government debt (% of GDP)', '中央政府未偿债务占 GDP 比重：财政空间、利息负担与代际转移的简化刻度。', 'Central government debt as a share of GDP: a simple gauge of fiscal space, interest burdens and intergenerational transfers.', '% GDP', '% of GDP', 1,
    ['美国、欧盟与印度中央政府债务占比高于世界平均；中国中央政府债务口径相对较低（不含地方融资平台等）。', '债务占比上升可能来自危机救助、减税或人口老龄化支出。', '与 GDP 增速、利率、税收占比一起看，判断债务可持续性。'],
    ['US, EU and Indian central government debt ratios exceed the world average; China’s central government measure is lower (excludes local financing vehicles).', 'Rising ratios can reflect crisis rescue, tax cuts or ageing-related spending.', 'Read with growth, interest rates and tax share to judge sustainability.'],
    ['只含中央政府，不含地方政府、国企或隐性债务。', '债务是存量，需与 GDP 流量、利率和币种结构同看。', '跨国口径（面值 vs 市值、本币 vs 外币）不同。'],
    ['Central government only; excludes local government, SOEs and contingent liabilities.', 'Debt is a stock; compare with GDP flows, interest rates and currency mix.', 'Valuation and currency definitions differ across countries.'],
    '世界银行 WDI 中央政府债务占 GDP 比例（GC.DOD.TOTL.GD.ZS），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。', 'Central government debt as % of GDP (GC.DOD.TOTL.GD.ZS) from World Bank WDI; nulls dropped, no interpolation.'),
  S('tax-revenue-gdp', 'GC.TAX.TOTL.GD.ZS', 'economy', '税收收入占 GDP 比例', 'Tax revenue (% of GDP)', '中央政府税收收入占 GDP 比重：国家动员公共资源、提供公共服务与再分配的能力。', 'Central government tax revenue as a share of GDP: the state’s capacity to fund services and redistribution.', '% GDP', '% of GDP', 1,
    ['欧盟税收占比显著高于美国、中国与印度，与其福利国家模式相关。', '税收占比高不等于税负一定重，需看税制结构（所得税、增值税、社保缴款）。', '与政府债务、医疗支出、教育支出一起看，能理解财政结构。'],
    ['The EU raises far more tax relative to GDP than the US, China or India, reflecting its welfare-state model.', 'A higher share is not automatically a heavier burden; tax mix matters (income, VAT, social contributions).', 'Read with debt, health and education spending to understand fiscal structure.'],
    ['不包括非税收入、社保缴款或地方税，口径可能低估。', '高税收可支持公共服务，也可能抑制激励，取决于制度设计。', '发展中国家非正规经济导致实际税基难统计。'],
    ['Excludes non-tax revenue, social contributions or local taxes; may understate.', 'High taxes can fund services or distort incentives depending on design.', 'Large informal sectors make effective tax bases hard to measure in developing countries.'],
    '世界银行 WDI 中央政府税收收入占 GDP 比例（GC.TAX.TOTL.GD.ZS），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。', 'Central government tax revenue as % of GDP (GC.TAX.TOTL.GD.ZS) from World Bank WDI; nulls dropped, no interpolation.'),
  S('military-expenditure-gdp', 'MS.MIL.XPND.GD.ZS', 'economy', '军费支出占 GDP 比例', 'Military expenditure (% of GDP)', '国防与军事支出占 GDP 比重：安全投入、财政权衡与地缘政治环境的量化切面。', 'Defence and military spending as a share of GDP: a quantitative slice of security spending, fiscal trade-offs and geopolitics.', '% GDP', '% of GDP', 2,
    ['美国、印度与中国的军费占比各不相同，世界平均约在 2% 上下（SIPRI 口径）。', '军费占比高意味着财政资源从其他公共或私人用途转移。', '与 GDP 增速、政府债务、研发支出一起看，判断国家安全与发展的权衡。'],
    ['US, Indian and Chinese shares differ; the world average has hovered near 2% (SIPRI definition).', 'A higher share diverts fiscal resources from other public or private uses.', 'Read with growth, debt and R&D to assess security–development trade-offs.'],
    ['不反映军费效率、人员与装备结构或非官方支出。', 'SIPRI 估计与各国官方口径可能不一致。', '占比低不等于绝对军费低，需结合 GDP 规模。'],
    ['Does not show efficiency, personnel/equipment mix or unofficial spending.', 'SIPRI estimates can differ from official national figures.', 'A low share does not mean low absolute spending; consider GDP size.'],
    '世界银行 WDI / SIPRI 军费支出占 GDP 比例（MS.MIL.XPND.GD.ZS），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。', 'Military expenditure as % of GDP (MS.MIL.XPND.GD.ZS, SIPRI) from World Bank WDI; nulls dropped, no interpolation.'),
  S('patent-applications', 'IP.PAT.RESD', 'economy', '专利申请量（居民）', 'Patent applications, residents', '居民向本国或地区知识产权机构提交的专利申请数：创新活动的产出指标之一。', 'Resident patent applications filed at national or regional IP offices: one output measure of innovation.', '件', 'applications', 0,
    ['中国居民专利申请量远超美国、欧盟、印度与世界其他地区，反映研发规模与知识产权激励。', '数量高不等于质量高或商业化成功，需结合研发支出、引用与生产率。', '与研发支出、研究人员数量、高技术出口一起看创新链条。'],
    ['China’s resident patent filings dwarf the US, EU, India and the rest of the world, reflecting R&D scale and IP incentives.', 'Quantity is not quality or commercial success; pair with R&D spending, citations and productivity.', 'Read with R&D, researchers and high-tech exports for the innovation chain.'],
    ['不反映专利质量、价值、引用或转化率。', '各国补贴、税收优惠与审查制度会改变申请动机。', '居民与非居民申请要区分，后者反映跨国布局。'],
    ['Does not capture patent quality, value, citations or commercialisation.', 'Subsidies, tax incentives and examination rules shape filing motives.', 'Separate resident from non-resident filings, which reflect cross-border strategy.'],
    '世界银行 WDI 居民专利申请量（IP.PAT.RESD），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。', 'Resident patent applications (IP.PAT.RESD) from World Bank WDI; nulls dropped, no interpolation.'),
  S('high-tech-exports', 'TX.VAL.TECH.MF.ZS', 'economy', '高技术产品出口占制成品出口比例', 'High-technology exports (% of manufactured exports)', '高技术产品（航空航天、计算机、电子、医药等）在制成品出口中的占比：产业升级与全球价值链位置。', 'Share of high-tech goods (aerospace, computers, electronics, pharma) in manufactured exports: industrial upgrading and value-chain position.', '% 制成品出口', '% of manufactured exports', 1,
    ['中国高技术出口占比高，反映其在全球电子与设备制造链中的规模；美国、欧盟也较高。', '占比高可能是组装环节发达，不等于高附加值或核心技术自主。', '与专利申请、研发支出、制造业占比一起看，评估升级质量。'],
    ['China’s high-tech export share is high, reflecting its scale in global electronics and equipment chains; the US and EU are also high.', 'A high share can reflect assembly rather than high value added or core technology.', 'Read with patents, R&D and manufacturing share to judge upgrading quality.'],
    ['不反映出口的国内增加值、利润率或技术来源。', '加工贸易与跨国企业转移会抬高高技术占比。', '分类标准（OECD 等）随技术演进调整。'],
    ['Does not show domestic value added, margins or technology origin.', 'Processing trade and multinational relocation inflate the share.', 'Classification standards change with technology.'],
    '世界银行 WDI 高技术产品出口占制成品出口比例（TX.VAL.TECH.MF.ZS），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。', 'High-technology exports as % of manufactured exports (TX.VAL.TECH.MF.ZS) from World Bank WDI; nulls dropped, no interpolation.'),
  S('trade-openness', 'NE.TRD.GNFS.ZS', 'economy', '贸易开放度（进出口占 GDP）', 'Trade (% of GDP)', '商品与服务进出口总额占 GDP 比重：衡量一个经济体与全球市场联系程度的粗指标。', 'Exports plus imports of goods and services as a share of GDP: a rough gauge of integration with world markets.', '% GDP', '% of GDP', 1,
    ['欧盟、中国与世界平均贸易开放度较高，美国相对较低（大国经济内部市场占比大）。', '高开放度意味着更多专业化与规模收益，也意味着更大外部冲击暴露。', '与全球贸易格局、关税、汇率、外商直接投资一起看。'],
    ['The EU, China and the world average are relatively open; the US is lower because its large domestic market matters more.', 'High openness brings specialisation and scale gains but also greater exposure to external shocks.', 'Read with trade policy, tariffs, exchange rates and FDI.'],
    ['转口贸易与加工贸易会放大贸易额但未必增加国内附加值。', '大国与小国的“合理”开放度不同。', '服务贸易统计常比货物贸易更不完整。'],
    ['Re-exports and processing trade inflate gross trade without adding domestic value.', 'The “normal” openness differs between large and small economies.', 'Services trade statistics are often less complete than goods trade.'],
    '世界银行 WDI 商品与服务进出口占 GDP 比例（NE.TRD.GNFS.ZS），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。', 'Trade (exports plus imports of goods and services) as % of GDP (NE.TRD.GNFS.ZS) from World Bank WDI; nulls dropped, no interpolation.'),
  S('manufacturing-value-added', 'NV.IND.MANF.ZS', 'economy', '制造业增加值占 GDP 比例', 'Manufacturing value added (% of GDP)', '制造业增加值占 GDP 比重：工业化程度、就业与产业链位置的经典结构指标。', 'Manufacturing value added as a share of GDP: a classic structural gauge of industrialisation, jobs and supply-chain position.', '% GDP', '% of GDP', 1,
    ['中国制造业占 GDP 比例显著高于美国、欧盟与印度，体现“世界工厂”地位。', '高占比可能伴随资本密集、自动化与高能耗；低占比可能是服务化或去工业化。', '与高技术出口、研发、能源消费与就业一起看。'],
    ['China’s manufacturing share is far above the US, EU and India, reflecting its factory-of-the-world role.', 'A high share can come with capital intensity, automation and energy use; a low share may reflect services or deindustrialisation.', 'Read with high-tech exports, R&D, energy use and employment.'],
    ['不反映制造业竞争力、利润率或全球价值链地位。', '制造业占 GDP 比下降不等于制造业衰退（可能是服务业更快增长）。', '各国行业分类与价格结构不同。'],
    ['Does not show competitiveness, profitability or value-chain position.', 'A falling share is not necessarily manufacturing decline if services grow faster.', 'Industry classifications and price structures differ.'],
    '世界银行 WDI 制造业增加值占 GDP 比例（NV.IND.MANF.ZS），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。', 'Manufacturing value added as % of GDP (NV.IND.MANF.ZS) from World Bank WDI; nulls dropped, no interpolation.'),
  S('agricultural-land', 'AG.LND.AGRI.ZS', 'environment', '农业用地占比', 'Agricultural land (% of land area)', '农业用地（耕地、永久作物、牧场）占土地面积比重：粮食安全、生态与土地竞争的空间基础。', 'Share of land area used for agriculture (cropland, permanent crops, pasture): the spatial base for food security, ecology and land competition.', '% 土地面积', '% of land area', 1,
    ['世界与印度农业用地占比高；欧盟、美国、中国相对较低但绝对面积大。', '农业扩张可能挤占森林与草地，带来排放与生物多样性压力。', '与耕地占比、谷物单产、森林覆盖率、粮食生产指数一起看。'],
    ['The world and India have high agricultural land shares; the EU, US and China are lower but large in absolute area.', 'Agricultural expansion can encroach on forests and grasslands, adding emissions and biodiversity pressure.', 'Read with arable land, cereal yields, forest cover and food production.'],
    ['包含牧场与永久作物，不等于耕地面积。', '不反映土地质量、灌溉率或单产。', '各国土地分类与数据年份有差异。'],
    ['Includes pasture and permanent crops; not the same as arable land.', 'Does not show land quality, irrigation or yields.', 'Land classification and data years differ across countries.'],
    '世界银行 WDI 农业用地占土地面积比例（AG.LND.AGRI.ZS），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。', 'Agricultural land as % of land area (AG.LND.AGRI.ZS) from World Bank WDI; nulls dropped, no interpolation.'),
  S('physicians-per-1000', 'SH.MED.PHYS.ZS', 'society', '每千人口医生数', 'Physicians per 1,000 people', '每千名居民对应多少名医生：医疗人力供给的直接指标，影响可及性与质量。', 'Physicians per 1,000 residents: a direct gauge of health workforce supply, affecting access and quality.', '医生 / 千人', 'physicians per 1,000 people', 2,
    ['欧盟与美国每千人口医生数较高，中国居中，印度偏低。', '医生数量需与护士、床位、医疗支出与人口老龄化一起看。', '医生分布常在城乡之间高度不均，国家平均会掩盖缺口。'],
    ['The EU and US have more physicians per 1,000; China is in the middle; India is lower.', 'Read physician supply with nurses, hospital beds, health spending and ageing.', 'Doctors are often unevenly distributed between cities and rural areas — national averages hide gaps.'],
    ['不反映医生质量、专业结构（全科 vs 专科）或工作时间。', '各国对“执业医生”的定义与注册口径不同。', '医生数量不等于医疗可及性或健康结果。'],
    ['Does not show quality, specialty mix (GPs vs specialists) or working hours.', 'Definitions of practising physicians differ across countries.', 'Physician counts are not access or health outcomes.'],
    '世界银行 WDI 每千人口医生数（SH.MED.PHYS.ZS），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。', 'Physicians per 1,000 people (SH.MED.PHYS.ZS) from World Bank WDI; nulls dropped, no interpolation.')
];

async function fetchSpec(spec) {
  const url = `https://api.worldbank.org/v2/country/${COUNTRIES.join(';')}/indicator/${spec.code}?format=json&per_page=1000&date=1960:2025`;
  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(45000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (!Array.isArray(json) || !Array.isArray(json[1])) throw new Error(`unexpected response for ${spec.code}`);
  return json;
}

const base = JSON.parse(fs.readFileSync(SNAP_FILE, 'utf8'));
const newIds = new Set(SPECS.map((s) => s.id));
const kept = (base.indicators || []).filter((x) => !newIds.has(x.id));
const results = [];
for (const spec of SPECS) {
  let json;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try { json = await fetchSpec(spec); break; }
    catch (err) {
      if (attempt === 3) throw new Error(`${spec.id} (${spec.code}) failed: ${err.message}`);
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
  fs.writeFileSync(path.join(RAW_DIR, `worldbank-${spec.id}.json`), JSON.stringify(json, null, 2) + '\n', 'utf8');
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
    const meta = META[iso];
    const rounded = pts.map(([d, v]) => [d, spec.decimals === 0 ? Math.round(v) : Math.round(v * 10 ** spec.decimals) / 10 ** spec.decimals]);
    series.push({ key: meta.key, nameZh: meta.nameZh, nameEn: meta.nameEn, unitZh: spec.unitZh, unitEn: spec.unitEn, points: rounded });
  }
  if (series.length < 2) throw new Error(`${spec.id}: fewer than 2 series with data`);
  const allDates = series.flatMap((s) => s.points.map((p) => p[0])).sort();
  results.push({
    id: spec.id, group: spec.group, titleZh: spec.titleZh, titleEn: spec.titleEn, shortZh: spec.shortZh, shortEn: spec.shortEn,
    unitZh: spec.unitZh, unitEn: spec.unitEn, frequency: 'annual',
    sourceZh: `World Bank World Development Indicators（WDI，指标 ${spec.code}，API 取数 ${SNAPSHOT_DATE}）`,
    sourceEn: `World Bank World Development Indicators (WDI, series ${spec.code}, API retrieved ${SNAPSHOT_DATE})`,
    sourceUrl: `https://data.worldbank.org/indicator/${spec.code}`,
    licenseZh: 'World Bank Open Data，CC BY 4.0（署名 World Bank；可展示与再分发，须注明是否修改）。',
    licenseEn: 'World Bank Open Data, CC BY 4.0 (attribution to World Bank; display and redistribution permitted with modification notice).',
    methodZh: spec.methodZh, methodEn: spec.methodEn, readZh: spec.readZh, readEn: spec.readEn, limitsZh: spec.limitsZh, limitsEn: spec.limitsEn,
    chartType: 'line-area', series
  });
  console.log(spec.id, spec.code, `${allDates[0]}–${allDates.at(-1)}`, series.map((s) => s.key).join(','));
}
const snapshot = {
  ...base,
  snapshotId: SNAPSHOT_DATE,
  retrievedAt: new Date().toISOString(),
  note: '2026-12-29 专题快照：世界银行 WDI 人口/社会、环境与能源、日常生活、健康、教育、农业、经济与产业指标（第一批 11 + 第二批 20 + 第三批 20 = 51 项）；与 2026-12-22 的 29 项指标快照合并读取，共 80 项。',
  indicators: [...kept, ...results]
};
fs.writeFileSync(SNAP_FILE, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
console.log(`wrote ${SNAP_FILE} total ${snapshot.indicators.length} indicators in snapshot; new ${results.length}`);