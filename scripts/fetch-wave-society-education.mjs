// Fetch second batch of World Bank WDI indicators (society / health / education / daily-life / environment).
// Appends to the 2026-12-29 theme snapshot; old 2026-12-22 snapshot stays untouched.
// Run: node scripts/fetch-wave-society-education.mjs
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
  S('population-0-14', 'SP.POP.0014.TO.ZS', 'society', '少年儿童人口占比（0—14 岁）', 'Population aged 0–14 (% of total)',
    '14 岁及以下人口占总人口的比例：看一个社会未来劳动力与教育需求的底盘。', 'Share of population aged 0–14: the base for future labour supply and education demand.',
    '% 人口', '% of population', 2,
    ['占比高意味着少年儿童抚养负担较重、未来劳动力供给潜力较大。', '生育率下降通常先压缩儿童占比，再推动 65 岁以上占比上升。', '与老年人口占比一起看，才是完整的人口年龄结构。'],
    ['A high share means heavier child dependency and larger potential future labour supply.', 'Falling fertility first shrinks the child share before lifting the 65+ share.', 'Read alongside the 65+ share for the full age structure.'],
    ['不反映儿童健康、教育质量或实际劳动参与。', '不同国家人口登记与普查质量存在差异。', '人口转型后期该比例下降是正常现象，不等于“人口减少”。'],
    ['Does not measure child health, education quality or future labour participation.', 'Registration and census quality differ across countries.', 'A falling share late in the transition is normal and not the same as population decline.'],
    '世界银行 WDI 年度 0—14 岁人口占总人口比例（SP.POP.0014.TO.ZS），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    'Annual population aged 0–14 as % of total (SP.POP.0014.TO.ZS) from World Bank WDI for the world, China, India, the US and EU; nulls dropped, no interpolation.'),
  S('population-65-plus', 'SP.POP.65UP.TO.ZS', 'society', '老年人口占比（65 岁以上）', 'Population aged 65+ (% of total)',
    '65 岁及以上人口占比：老龄化最直接的刻度，牵动养老金、医疗与消费结构。', 'Share of population aged 65+: the most direct ageing gauge for pensions, health care and consumption.',
    '% 人口', '% of population', 2,
    ['占比上升意味着领取养老金与医疗服务的群体扩大、劳动年龄人口相对收缩。', '中国与欧盟上升较快，印度与美国相对较低但也在上行。', '老龄化不是危机本身，关键看生产率、劳动参与和制度安排。'],
    ['A rising share means more pensioners and health users relative to working-age people.', 'China and the EU are rising faster; India and the US start lower but are also ageing.', 'Ageing is not a crisis by itself; productivity, participation and institutions matter.'],
    ['不反映健康寿命、劳动参与率或退休年龄变化。', '65 岁是统计门槛，现实中“老年”定义随健康与政策变化。', '跨国比较需注意人口估计与移民口径差异。'],
    ['Does not capture healthy life years, participation or retirement age.', 'Age 65 is a statistical threshold, not a biological one.', 'Cross-country comparisons depend on population estimates and migration methods.'],
    '世界银行 WDI 年度 65 岁及以上人口占总人口比例（SP.POP.65UP.TO.ZS），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    'Annual population aged 65+ as % of total (SP.POP.65UP.TO.ZS) from World Bank WDI for the world, China, India, the US and EU; nulls dropped, no interpolation.'),
  S('old-age-dependency', 'SP.POP.DPND.OL', 'society', '老年抚养比', 'Age dependency ratio, old',
    '每 100 名劳动年龄人口需要对应多少名 65 岁以上老人：养老金与医疗负担的简化刻度。', 'People aged 65+ per 100 working-age people: a simple gauge of pension and health burdens.',
    '65+ 人口 / 100 劳动年龄人口', '65+ per 100 working-age people', 1,
    ['比值越高，劳动年龄人口相对要赡养的老年人越多。', '它比老年人口占比更直接地刻画“抚养”关系，但仍不是财政收支本身。', '与少年儿童抚养比合看，可理解总抚养负担的变化。'],
    ['A higher ratio means more older people per working-age person.', 'It describes dependency more directly than the 65+ share, though it is not a fiscal balance.', 'Combine with the child dependency ratio to see total dependency.'],
    ['假设 15—64 岁全部劳动、65 岁以上全部不劳动，现实并非如此。', '不反映实际就业率、退休年龄、储蓄与养老金制度。', '移民与教育会改变实际劳动力供给。'],
    ['Assumes everyone aged 15–64 works and everyone 65+ does not — rarely true.', 'Ignores actual employment, retirement age, savings and pension design.', 'Migration and education change effective labour supply.'],
    '世界银行 WDI 老年抚养比（SP.POP.DPND.OL，65 岁及以上人口 / 15—64 岁人口 × 100），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    'Old-age dependency ratio (SP.POP.DPND.OL, 65+ population per 100 people aged 15–64) from World Bank WDI; nulls dropped, no interpolation.'),
  S('birth-rate', 'SP.DYN.CBRT.IN', 'society', '粗出生率', 'Crude birth rate',
    '每千人一年出生多少婴儿：人口增长的直接来源，但比总和生育率更受年龄结构影响。', 'Live births per 1,000 people per year: the direct source of growth, though age-structure sensitive.',
    '每千人出生数', 'births per 1,000 people', 1,
    ['粗出生率下降通常与生育率下降、女性教育与城镇化同步。', '即使总和生育率不变，年龄结构变化也会改变粗出生率。', '与粗死亡率一起看，可粗略拆解自然增长。'],
    ['Falling crude birth rates usually track fertility decline, education and urbanisation.', 'Even with constant TFR, age structure shifts the crude rate.', 'Pair with the crude death rate to approximate natural increase.'],
    ['受年龄结构影响大，不能单独当作生育意愿指标。', '各国出生登记完整度不同，漏报会低估出生率。', '单年波动可能受疫情、政策或登记修正影响。'],
    ['Highly sensitive to age structure; not a pure measure of fertility preferences.', 'Birth registration completeness varies and undercounts can occur.', 'One-year swings can reflect shocks, policy or registration revisions.'],
    '世界银行 WDI 年度粗出生率（SP.DYN.CBRT.IN，每千人活产数），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    'Annual crude birth rate (SP.DYN.CBRT.IN, live births per 1,000 people) from World Bank WDI; nulls dropped, no interpolation.'),
  S('death-rate', 'SP.DYN.CDRT.IN', 'society', '粗死亡率', 'Crude death rate',
    '每千人一年死亡多少：老龄化会推高粗死亡率，不能简单当成“健康变差”。', 'Deaths per 1,000 people per year: ageing lifts the crude rate, so do not read it as worsening health alone.',
    '每千人死亡数', 'deaths per 1,000 people', 1,
    ['老龄化社会即使医疗改善，粗死亡率也可能上升。', '与粗出生率之差可近似看自然增长率（未计迁移）。', '寿命与年龄别死亡率才是健康变化的更精确指标。'],
    ['An ageing society can see crude deaths rise even as health care improves.', 'Birth rate minus death rate approximates natural growth (ignoring migration).', 'Life expectancy and age-specific mortality are more precise health gauges.'],
    ['受年龄结构影响很大，不能直接作为健康水平指标。', '灾害、疫情或统计修正会造成短期尖峰。', '各国死亡登记完整度不同。'],
    ['Strongly driven by age structure; not a direct health measure.', 'Disasters, pandemics or registration revisions create spikes.', 'Death registration completeness varies.'],
    '世界银行 WDI 年度粗死亡率（SP.DYN.CDRT.IN，每千人死亡数），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    'Annual crude death rate (SP.DYN.CDRT.IN, deaths per 1,000 people) from World Bank WDI; nulls dropped, no interpolation.'),
  S('infant-mortality', 'SP.DYN.IMRT.IN', 'society', '婴儿死亡率', 'Infant mortality rate',
    '每千名活产儿在一岁前死亡的人数：公共卫生、营养与医疗可及性的敏感指标。', 'Deaths before age one per 1,000 live births: a sensitive gauge of public health, nutrition and care access.',
    '每千活产儿死亡数', 'deaths per 1,000 live births', 1,
    ['婴儿死亡率下降通常先于预期寿命提升，是发展最敏感的信号之一。', '世界整体与中国下降显著，印度仍有下降空间，美国与欧盟处于低位。', '与清洁饮水、通电和医疗支出一起看更能解释差异。'],
    ['Infant mortality often falls before life expectancy rises — a highly sensitive development indicator.', 'The world and China improved sharply; India still has room; the US and EU are low.', 'Pair with clean water, electricity and health spending to explain gaps.'],
    ['不反映儿童后续健康、教育或营养质量。', '部分国家依赖模型估计，出生与死亡登记不足会影响精度。', '低水平阶段的细小差别意义有限。'],
    ['Does not capture later childhood health, education or nutrition.', 'Some countries rely on modelled estimates where registration is incomplete.', 'Tiny differences at very low levels are not meaningful.'],
    '世界银行 WDI 婴儿死亡率（SP.DYN.IMRT.IN，每千活产儿一岁前死亡数），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    'Infant mortality rate (SP.DYN.IMRT.IN, deaths before age one per 1,000 live births) from World Bank WDI; nulls dropped, no interpolation.'),
  S('maternal-mortality', 'SH.STA.MMRT', 'society', '孕产妇死亡率', 'Maternal mortality ratio',
    '每十万例活产中孕产妇死亡数：医疗系统与孕产保健质量的核心指标。', 'Maternal deaths per 100,000 live births: a core measure of health systems and maternity care.',
    '每十万活产死亡数', 'deaths per 100,000 live births', 0,
    ['孕产妇死亡率高的国家往往同时存在医疗人员短缺与产科服务可及性问题。', '全球整体在下降，但地区差异巨大。', '与婴儿死亡率、清洁饮水、女性教育一起看是更完整的发展图景。'],
    ['High ratios often coincide with health-worker shortages and poor maternity access.', 'The global trend is downward but regional gaps remain huge.', 'Read with infant mortality, clean water and female education for a fuller development picture.'],
    ['为国家/地区模型估计，不同方法版本会有差异。', '不反映孕产妇 morbidity（并发症）与医疗质量的全部维度。', '高收入国家数值很低时，年度波动不宜过度解读。'],
    ['Country estimates are modelled and vary across methodology vintages.', 'Does not capture maternal morbidity or every dimension of care quality.', 'At very low levels in high-income countries, annual moves are noisy.'],
    '世界银行 WDI 孕产妇死亡率（SH.STA.MMRT，每十万例活产孕产妇死亡数，模型估计），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    'Maternal mortality ratio (SH.STA.MMRT, maternal deaths per 100,000 live births, modelled estimates) from World Bank WDI; nulls dropped, no interpolation.'),
  S('health-expenditure-gdp', 'SH.XPD.CHEX.GD.ZS', 'daily', '医疗卫生支出占 GDP 比例', 'Current health expenditure (% of GDP)',
    '一个国家把多少经济产出花在医疗上：既反映投入水平，也受人口年龄与制度影响。', 'How much economic output a country spends on health: input level shaped by ageing and institutions.',
    '% GDP', '% of GDP', 2,
    ['美国医疗支出占 GDP 显著高于欧盟、中国与印度，但支出高不等于健康结果最好。', '老年人口占比上升通常推高医疗支出占比。', '比较医疗体系需结合公共/私人支出结构与人群健康结果。'],
    ['US health spending is far higher as a share of GDP than the EU, China or India — higher spending does not automatically mean better outcomes.', 'Population ageing tends to raise the health-spending share.', 'Compare financing mix and outcomes alongside the spending ratio.'],
    ['不等于公共医疗支出，也不反映自付比例与公平性。', '价格、保险制度与统计口径不同会影响跨国比较。', '支出占 GDP 比不等于医疗质量或效率。'],
    ['Not the same as public health spending and does not show out-of-pocket burden or equity.', 'Prices, insurance design and accounting differ across countries.', 'A higher share is not a measure of quality or efficiency.'],
    '世界银行 WDI 年度当前医疗卫生支出占 GDP 比例（SH.XPD.CHEX.GD.ZS），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    'Annual current health expenditure as % of GDP (SH.XPD.CHEX.GD.ZS) from World Bank WDI; nulls dropped, no interpolation.'),
  S('improved-sanitation', 'SH.STA.BASS.ZS', 'daily', '基本卫生设施覆盖率', 'Basic sanitation services (% of population)',
    '有多少比例的人能使用基本卫生设施：公共卫生、城市环境与日常生活的底线条件。', 'Share of people using at least basic sanitation: a baseline for public health, urban environment and daily life.',
    '% 人口', '% of population', 2,
    ['基本卫生设施覆盖率提高能降低水源污染与传染病风险。', '世界、中国与欧盟已处于较高水平，印度仍有明显提升空间。', '与清洁饮水、通电、互联网使用率一起构成“日常生活可达性”组。'],
    ['Better sanitation reduces water contamination and infectious disease risk.', 'The world, China and the EU are relatively high; India still has room to improve.', 'Read with clean water, electricity and internet use as everyday access.'],
    ['“基本”不等于安全管理的卫生设施，也不反映污水处理率。', '城乡差距在国家平均中会被掩盖。', '各国定义与调查年份不同。'],
    ['“Basic” is not safely managed sanitation and does not measure wastewater treatment.', 'National averages hide urban–rural gaps.', 'Definitions and survey years vary across countries.'],
    '世界银行 WDI 至少基本卫生设施服务覆盖人口比例（SH.STA.BASS.ZS），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    'At least basic sanitation services (% of population, SH.STA.BASS.ZS) from World Bank WDI; nulls dropped, no interpolation.'),
  S('adult-literacy', 'SE.ADT.LITR.ZS', 'society', '成人识字率', 'Adult literacy rate',
    '15 岁及以上人口中具备基本读写能力的比例：人力资本与信息获取的底层指标。', 'Share of people aged 15+ with basic reading and writing skills: a foundation of human capital and information access.',
    '% 15 岁以上人口', '% of people aged 15+', 2,
    ['识字率提升通常伴随教育普及、人均收入提高与信息可及性改善。', '中国、美国与欧盟处于高位，印度与世界整体持续改善。', '与互联网使用率、女性劳动参与等指标一起看更能理解发展质量。'],
    ['Higher literacy usually accompanies education expansion, income growth and information access.', 'China, the US and the EU are high; India and the world keep improving.', 'Pair with internet use and female participation to understand development quality.'],
    ['只衡量基本读写，不反映计算能力、数字素养或教育质量。', '部分国家数据年份较旧或缺失，不能过度外推。', '不同国家调查定义与年龄下限略有差异。'],
    ['Measures basic reading and writing only, not numeracy, digital skills or school quality.', 'Data can be old or missing in some countries — do not over-extrapolate.', 'Survey definitions and age thresholds differ slightly.'],
    '世界银行 WDI 成人识字率（SE.ADT.LITR.ZS，15 岁及以上具备基本读写能力人口比例），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    'Adult literacy rate (SE.ADT.LITR.ZS, % of people aged 15+ with basic reading and writing skills) from World Bank WDI; nulls dropped, no interpolation.'),
  S('primary-completion', 'SE.PRM.CMPT.ZS', 'society', '小学完成率', 'Primary completion rate',
    '适龄人口完成小学教育的比例：基础教育普及与未来技能形成的先行指标。', 'Share of the relevant age cohort completing primary school: a leading indicator of basic education and future skills.',
    '% 适龄人口', '% of relevant age group', 2,
    ['完成率高于 100% 可能因超龄学生/复读或口径差异，代表净完成情况需另看。', '世界、中国与欧盟处于高位；印度与部分发展中国家仍在追赶。', '与识字率、中学完成率一起看，能判断教育链条是否顺畅。'],
    ['Values above 100% can reflect over-age pupils, repetition or definition differences; read net completion separately.', 'The world, China and the EU are high; India and other developing countries are catching up.', 'Pair with literacy and secondary completion to see the whole education pipeline.'],
    ['不反映教育质量、学习成果或辍学原因。', '“完成”以毕业或达到一定年级为标准，跨国口径不完全一致。', '适龄人口估计误差会影响比率。'],
    ['Does not measure quality, learning outcomes or dropout causes.', 'Completion definitions differ across countries.', 'Errors in the age-cohort estimate affect the ratio.'],
    '世界银行 WDI 小学完成率（SE.PRM.CMPT.ZS，适龄人口完成小学比例），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    'Primary completion rate (SE.PRM.CMPT.ZS, % of relevant age group completing primary school) from World Bank WDI; nulls dropped, no interpolation.'),
  S('tertiary-enrollment', 'SE.TER.ENRR', 'society', '高等教育毛入学率', 'Tertiary school enrolment (gross)',
    '高等教育在校生占适龄人口比例：看高技能人才储备与教育扩张速度。', 'Tertiary enrolment as a share of the age cohort: a gauge of high-skill talent and education expansion.',
    '% 适龄人口（毛入学）', '% gross enrolment', 2,
    ['中国与美国、欧盟的高等教育规模快速扩张；印度近年在追赶。', '毛入学率可能超过 100%，因为包含超龄与成人学生。', '与研发支出、研究人员数量一起看，更能判断创新潜力。'],
    ['China, the US and the EU expanded higher education rapidly; India is catching up.', 'Gross enrolment can exceed 100% because over-age and adult students are included.', 'Pair with R&D spending and researchers to assess innovation capacity.'],
    ['毛入学率会高估青年实际入学比例；净入学率更稀缺。', '不反映教育质量、毕业生就业或技能匹配。', '不同国家对高等教育机构与课程的界定不同。'],
    ['Gross enrolment overstates the share of the young cohort and net rates are scarcer.', 'Does not capture quality, employment or skill matching.', 'Definitions of tertiary institutions and programmes vary.'],
    '世界银行 WDI 高等教育毛入学率（SE.TER.ENRR，高等教育在校生 / 适龄人口），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    'Gross tertiary school enrolment (SE.TER.ENRR, tertiary students as % of the relevant age cohort) from World Bank WDI; nulls dropped, no interpolation.'),
  S('rd-expenditure-gdp', 'GB.XPD.RSDV.GD.ZS', 'society', '研发支出占 GDP 比例', 'Research and development expenditure (% of GDP)',
    '一个国家把多少经济产出投入研发：长期创新与生产率增长的投入面刻度。', 'How much output goes into R&D: an input gauge of long-run innovation and productivity growth.',
    '% GDP', '% of GDP', 2,
    ['研发强度高通常与高收入、教育水平与产业结构升级相关。', '中国近年快速提升，美国、欧盟与印度各有差距。', '投入不等于产出，应与专利、生产率与教育指标一起看。'],
    ['High R&D intensity often accompanies high income, education and industrial upgrading.', 'China has risen quickly; the US, EU and India differ in level.', 'Input is not output — read with patents, productivity and education.'],
    ['不反映研发效率、成果质量或商业化能力。', '部分国家年份较旧或仅覆盖部分部门。', '企业、政府与高校的投入结构差异较大。'],
    ['Does not measure R&D efficiency, quality or commercialisation.', 'Some countries have old or partial data.', 'The mix of business, government and university spending differs.'],
    '世界银行 WDI 研发支出占 GDP 比例（GB.XPD.RSDV.GD.ZS），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    'R&D expenditure as % of GDP (GB.XPD.RSDV.GD.ZS) from World Bank WDI; nulls dropped, no interpolation.'),
  S('researchers-per-million', 'SP.POP.SCIE.RD.P6', 'society', '每百万人研发人员数', 'Researchers in R&D (per million people)',
    '每百万人口中从事研发的科学家与工程师数量：创新人力资本的直接刻度。', 'Scientists and engineers in R&D per million people: a direct gauge of innovation human capital.',
    '人 / 百万人', 'researchers per million people', 0,
    ['研发人员密度与高等教育扩张、产业升级高度相关。', '中国近年增长迅速，美国、欧盟与印度处于不同阶段。', '与研发支出占 GDP、专利数量一起看，能观察投入与产出是否匹配。'],
    ['Researcher density correlates with higher education and industrial upgrading.', 'China has grown fast; the US, EU and India sit at different stages.', 'Pair with R&D spending and patents to compare input and output.'],
    ['不反映研究人员质量、生产率或产业分布。', '跨国统计口径（全职当量 vs 人数）可能不同。', '部分国家数据年份不连续。'],
    ['Does not capture researcher quality, productivity or sector mix.', 'Countries may report headcounts vs full-time equivalents.', 'Data can be discontinuous for some countries.'],
    '世界银行 WDI 每百万人口研发人员数（SP.POP.SCIE.RD.P6），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    'Researchers in R&D per million people (SP.POP.SCIE.RD.P6) from World Bank WDI; nulls dropped, no interpolation.'),
  S('food-production', 'AG.PRD.FOOD.XD', 'daily', '粮食生产指数', 'Food production index',
    '以 2014—2016 年为 100 的粮食生产指数：观察农业产出是否跟得上人口与消费增长。', 'Food production index (2014–2016 = 100): whether agricultural output keeps pace with population and consumption.',
    '指数（2014—2016 = 100）', 'index (2014–2016 = 100)', 1,
    ['指数上升表示粮食产量增加，但可能是面积扩张或单产提升，含义不同。', '世界与中国持续上行，印度也在增长；美国与欧盟较平稳。', '与谷物单产、化肥使用、营养不良率一起看，能判断数量与质量。'],
    ['A higher index means more food output, but it could come from area expansion or yield gains.', 'The world and China rise steadily; India grows too; the US and EU are flatter.', 'Pair with cereal yields, fertiliser use and undernourishment to judge quantity vs quality.'],
    ['是数量指数，不反映营养质量、价格可负担性或分配公平。', '不同国家产量与基期权重不同，不能当“粮食安全”唯一指标。', '受天气与价格周期影响存在年度波动。'],
    ['A quantity index: it does not show nutrition quality, affordability or distribution.', 'Weights and base periods differ; not a stand-alone food-security measure.', 'Weather and price cycles create annual noise.'],
    '世界银行 WDI 粮食生产指数（AG.PRD.FOOD.XD，2014—2016 = 100），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    'Food production index (AG.PRD.FOOD.XD, 2014–2016 = 100) from World Bank WDI; nulls dropped, no interpolation.'),
  S('undernourishment', 'SN.ITK.DEFC.ZS', 'daily', '营养不良发生率', 'Prevalence of undernourishment',
    '长期热量摄入不足人口的比例：食物可及性与分配质量的最直接指标之一。', 'Share of the population with chronic insufficient dietary energy: a direct gauge of food access and distribution.',
    '% 人口', '% of population', 1,
    ['比例下降说明长期热量不足人口减少，但不等于营养均衡（超重与微量营养素缺乏仍可能存在）。', '世界与中国显著改善，印度仍高于世界平均。', '与粮食生产指数、清洁饮水、收入与价格一起看更能理解原因。'],
    ['A lower share means fewer people with chronic energy deficits — not the same as balanced nutrition (overweight and micronutrient gaps persist).', 'The world and China improved markedly; India remains above the world average.', 'Pair with food production, clean water, income and prices to understand drivers.'],
    ['只衡量热量不足，不反映蛋白质、微量营养素或食品安全。', '基于 FAO 模型估计，不同版本会有修订。', '受食物价格与调查方法影响。'],
    ['Measures calorie deficiency only, not protein, micronutrients or food safety.', 'FAO modelled estimates are revised across vintages.', 'Food prices and survey methods affect estimates.'],
    '世界银行 WDI 营养不良发生率（SN.ITK.DEFC.ZS，长期膳食能量不足人口比例，模型估计），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    'Prevalence of undernourishment (SN.ITK.DEFC.ZS, % of population with chronic insufficient dietary energy, modelled) from World Bank WDI; nulls dropped, no interpolation.'),
  S('cereal-yield', 'AG.YLD.CREL.KG', 'environment', '谷物单产', 'Cereal yield',
    '每公顷谷物产量：农业技术、化肥、灌溉与气候条件的综合产出指标。', 'Cereal output per hectare: a combined outcome of technology, fertiliser, irrigation and climate.',
    '公斤 / 公顷', 'kg per hectare', 0,
    ['单产提升能在不扩张耕地的情况下增加粮食供给。', '中国、美国与欧盟单产较高；印度仍有提升空间。', '高单产也可能伴随化肥过量、水资源压力与土壤退化，需看环境成本。'],
    ['Higher yields raise food supply without expanding farmland.', 'China, the US and the EU have high yields; India still has room.', 'High yields can come with over-fertilisation, water stress and soil degradation — check environmental costs.'],
    ['不反映作物质量、营养或耕种可持续性。', '受天气、品种与统计口径影响年际波动。', '高产不等于高利润，价格与成本未计入。'],
    ['Does not measure crop quality, nutrition or sustainability.', 'Weather, varieties and measurement vary year to year.', 'High yield is not the same as farm profitability; prices and costs are excluded.'],
    '世界银行 WDI 谷物单产（AG.YLD.CREL.KG，公斤/公顷），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    'Cereal yield (AG.YLD.CREL.KG, kg per hectare) from World Bank WDI; nulls dropped, no interpolation.'),
  S('air-pollution-pm25', 'EN.ATM.PM25.MC.M3', 'environment', 'PM2.5 年均暴露浓度', 'PM2.5 air pollution, mean annual exposure',
    '人口加权 PM2.5 年均浓度：空气污染与健康风险的直接环境指标。', 'Population-weighted mean annual PM2.5 exposure: a direct environmental gauge of air pollution and health risk.',
    '微克 / 立方米', 'µg/m³', 1,
    ['数值越高，居民长期暴露于细颗粒物的水平越高，与呼吸/心血管疾病风险相关。', '中国与印度显著高于欧美；世界平均主要由高污染人口大国拉动。', '与人均 CO₂、能源结构、城镇化与清洁能源一起看，能区分“排放”与“暴露”。'],
    ['Higher values mean more long-term exposure to fine particulates, linked to respiratory and cardiovascular risk.', 'China and India are far above the US and EU; the world average is pulled up by large polluted populations.', 'Read with CO₂ per capita, energy mix, urbanisation and clean energy to separate emissions from exposure.'],
    ['不反映室内空气污染、臭氧或其他污染物。', '基于卫星与地面监测模型估计，不同版本有差异。', '人口加权平均值不能代表城市内部差异。'],
    ['Ignores indoor pollution, ozone and other pollutants.', 'Satellite and ground-monitor modelled estimates vary by version.', 'A population-weighted average hides within-city variation.'],
    '世界银行 WDI 人口加权 PM2.5 年均暴露浓度（EN.ATM.PM25.MC.M3，微克/立方米，模型估计），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    'Population-weighted mean annual PM2.5 exposure (EN.ATM.PM25.MC.M3, µg/m³, modelled) from World Bank WDI; nulls dropped, no interpolation.'),
  S('energy-use-per-capita', 'EG.USE.PCAP.KG.OE', 'environment', '人均能源使用量', 'Energy use per capita',
    '平均每人消费多少千克油当量能源：生活水平、工业结构与能源效率的综合刻度。', 'Kg of oil equivalent consumed per person: a combined gauge of living standards, industry and efficiency.',
    '千克油当量 / 人', 'kg oil equivalent per person', 0,
    ['美国与欧盟人均能源消费显著高于世界平均，中国接近或超过欧盟，印度较低。', '能源消费增长通常先于或伴随工业化与收入提升。', '与人均 CO₂、可再生能源占比一起看，可判断增长是否与排放脱钩。'],
    ['US and EU per-capita energy use is far above the world average; China is near or above the EU; India is lower.', 'Energy use usually rises with industrialisation and income.', 'Pair with per-capita CO₂ and renewable shares to see whether growth decouples from emissions.'],
    ['不区分能源来源与清洁程度。', 'IEA/WDI 口径与年份可能滞后，部分国家数据缺失。', '人均消费不反映能源利用效率或浪费。'],
    ['Does not distinguish energy sources or cleanliness.', 'IEA/WDI vintages lag and some countries are missing.', 'Per-capita use says nothing about efficiency or waste.'],
    '世界银行 WDI 人均能源使用量（EG.USE.PCAP.KG.OE，千克油当量/人），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    'Energy use per capita (EG.USE.PCAP.KG.OE, kg oil equivalent per person) from World Bank WDI; nulls dropped, no interpolation.'),
  S('mobile-subscriptions', 'IT.CEL.SETS.P2', 'daily', '每百人移动电话订阅数', 'Mobile cellular subscriptions (per 100 people)',
    '每百人拥有多少移动电话订阅：数字连接与通信可及性的日常指标（可超过 100）。', 'Mobile cellular subscriptions per 100 people: an everyday gauge of connectivity (can exceed 100).',
    '订阅 / 百人', 'subscriptions per 100 people', 1,
    ['订阅数可超过 100，因一人多卡或多设备。', '中国、美国、欧盟、印度均快速普及，印度近十年提升尤其明显。', '它测量连接数量，不直接等于互联网使用率或网络质量。'],
    ['Subscriptions can exceed 100 because of multiple SIMs/devices.', 'China, the US, the EU and India all expanded fast; India’s rise in the past decade is notable.', 'It measures connections, not internet usage or network quality.'],
    ['不区分个人与机器、活跃与非活跃订阅。', '不反映宽带质量、流量价格或数字技能。', '跨国统计口径与更新年份不同。'],
    ['Does not separate people from machines or active from inactive SIMs.', 'Does not capture broadband quality, data prices or digital skills.', 'Definitions and update years vary across countries.'],
    '世界银行 WDI 每百人移动电话订阅数（IT.CEL.SETS.P2），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    'Mobile cellular subscriptions per 100 people (IT.CEL.SETS.P2) from World Bank WDI; nulls dropped, no interpolation.')
];

async function fetchSpec(spec, attempt = 1) {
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
    try { json = await fetchSpec(spec, attempt); break; }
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
    chartType: 'line-area',
    series
  });
  console.log(spec.id, spec.code, `${allDates[0]}–${allDates.at(-1)}`, series.map((s) => s.key).join(','));
}
const snapshot = {
  ...base,
  snapshotId: SNAPSHOT_DATE,
  retrievedAt: new Date().toISOString(),
  note: '2026-12-29 专题快照：世界银行 WDI 人口/社会、环境与能源、日常生活主题指标（第一批 11 项 + 第二批 20 项，共 31 项）；与 2026-12-22 的 29 项指标快照合并读取。',
  indicators: [...kept, ...results]
};
fs.writeFileSync(SNAP_FILE, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
console.log(`wrote ${SNAP_FILE} total ${snapshot.indicators.length} indicators in snapshot; new ${results.length}`);