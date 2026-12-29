// Fetch non-economic / everyday-life datasets from the World Bank Indicators API.
// Appends a new snapshot containing the 11 theme indicators; existing snapshots stay untouched.
// Run: node scripts/fetch-wave-themes-wb.mjs [snapshot-date]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SNAPSHOT_DATE = process.argv[2] || process.env.SNAPSHOT_DATE || '2026-12-29';
const RAW_DIR = path.join(ROOT, 'data', 'raw', SNAPSHOT_DATE);
const SNAP_DIR = path.join(ROOT, 'data', 'snapshots', SNAPSHOT_DATE);
fs.mkdirSync(RAW_DIR, { recursive: true });
fs.mkdirSync(SNAP_DIR, { recursive: true });

const UA = '51invest Data Observatory research@51invest.com';
const COUNTRIES = ['WLD', 'CHN', 'IND', 'USA', 'EUU'];
const COUNTRY_META = {
  WLD: { key: 'world', nameZh: '世界', nameEn: 'World' },
  CHN: { key: 'china', nameZh: '中国', nameEn: 'China' },
  IND: { key: 'india', nameZh: '印度', nameEn: 'India' },
  USA: { key: 'usa', nameZh: '美国', nameEn: 'United States' },
  EUU: { key: 'eu', nameZh: '欧盟', nameEn: 'European Union' }
};

const SPECS = [
  {
    id: 'population-total', code: 'SP.POP.TOTL', group: 'society', decimals: 0, countries: ['CHN', 'IND', 'USA', 'EUU'], maxYear: 2025,
    titleZh: '人口规模：中国、印度、美国与欧盟', titleEn: 'Population size: China, India, US and EU',
    shortZh: '四个主要经济体的人口总量对比：人口既是劳动力与消费市场，也是资源与公共服务的分母。',
    shortEn: 'Total population across four major economies: people are workers, consumers and the denominator for resources and public services.',
    unitZh: '人', unitEn: 'people',
    methodZh: '取世界银行 WDI 年度人口总数（SP.POP.TOTL），对比中国、印度、美国与欧盟（EUU 聚合口径）；剔除空值、不插值，展示 1960—最新可得年份。',
    methodEn: 'Annual total population (SP.POP.TOTL) from World Bank WDI for China, India, the United States and the European Union aggregate (EUU); nulls dropped, no interpolation, 1960 to latest available year.',
    readZh: ['中国与印度长期构成全球最大的两个人口市场，美国与欧盟代表成熟高收入经济体。', '总量大不等于增速快：要配合人口增速、年龄结构与出生率一起看。', '欧盟为区域聚合口径，与主权国家口径并不完全对称。'],
    readEn: ['China and India have long been the two largest population markets; the US and EU represent mature high-income economies.', 'A large level does not imply fast growth: pair it with population growth, age structure and fertility.', 'The EU is a regional aggregate and is not perfectly symmetric with sovereign-country data.'],
    limitsZh: ['人口总量无法反映年龄结构、劳动力参与率与购买力差异。', '年度值可能存在修订，且各国普查年份与统计口径不同。', '人口多不等于经济强，需结合人均指标与制度环境分析。'],
    limitsEn: ['Headcount says nothing about age structure, labour participation or purchasing power.', 'Annual values can be revised and census/statistical methods differ by country.', 'More people does not automatically mean a stronger economy; pair with per-capita measures and institutions.']
  },
  {
    id: 'population-growth', code: 'SP.POP.GROW', group: 'society', decimals: 2, countries: COUNTRIES, maxYear: 2025,
    titleZh: '人口增速：世界与主要经济体', titleEn: 'Population growth: world and major economies',
    shortZh: '人口一年增长或收缩多少：比总人口更灵敏地显示人口拐点与未来需求。',
    shortEn: 'Annual population growth or decline — a more sensitive gauge of turning points and future demand than headcount alone.',
    unitZh: '%', unitEn: '% per year',
    methodZh: '取世界银行 WDI 年度人口增长率（SP.POP.GROW，年 %），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    methodEn: 'Annual population growth rate (SP.POP.GROW, % per year) from World Bank WDI for the world, China, India, the US and the EU; nulls dropped, no interpolation.',
    readZh: ['增速转负或接近零意味着人口红利消退，消费、住房与养老金压力随之变化。', '短期波动往往来自出生率、死亡率和跨境迁移，需结合年龄结构看。', '世界整体曲线相对平滑，国家间差异大得多。'],
    readEn: ['A falling or near-zero rate marks the end of the demographic dividend and shifts consumption, housing and pension pressures.', 'Short swings reflect fertility, mortality and migration; check age structure before interpreting.', 'The world aggregate is smoother; cross-country dispersion is much wider.'],
    limitsZh: ['年度增速来自年末人口估算，会受到普查修订与迁移统计影响。', '人口增速不是经济增长率，不能直接推导人均收入变化。', '单年值波动不代表长期趋势。'],
    limitsEn: ['Annual rates use year-end estimates and are sensitive to census revisions and migration data.', 'Population growth is not GDP growth and does not directly determine income per capita.', 'One-year moves are not a long-run trend.']
  },
  {
    id: 'life-expectancy', code: 'SP.DYN.LE00.IN', group: 'society', decimals: 1, countries: COUNTRIES, maxYear: 2024,
    titleZh: '预期寿命：世界与主要经济体', titleEn: 'Life expectancy: world and major economies',
    shortZh: '一个孩子出生时预计能活多少岁：健康、医疗、营养与收入合在一起的综合结果。',
    shortEn: 'How long a newborn is expected to live — a combined outcome of health, medicine, nutrition and income.',
    unitZh: '岁', unitEn: 'years',
    methodZh: '取世界银行 WDI 出生时预期寿命（SP.DYN.LE00.IN），包含世界、中国、印度、美国与欧盟；剔除空值、不插值，展示 1960—最新可得年份。',
    methodEn: 'Life expectancy at birth (SP.DYN.LE00.IN) from World Bank WDI for the world, China, India, the US and the EU; nulls dropped, no interpolation, 1960 to latest available year.',
    readZh: ['寿命提高往往伴随婴儿死亡率下降与公共卫生改善，是发展最直观的成果之一。', '美国与欧盟在高收入阶段增速放缓；中国与印度过去几十年的抬升更陡。', '寿命是存量结果，不能直接预测劳动力供给或医疗支出。'],
    readEn: ['Longer lives usually reflect lower infant mortality and better public health — one of the clearest development outcomes.', 'The US and EU slow at high-income levels, while China and India rose far more steeply in recent decades.', 'Life expectancy is a stock outcome; it does not directly forecast labour supply or health spending.'],
    limitsZh: ['预期寿命是时期指标，会受当年年龄别死亡率与突发危机影响。', '不反映健康寿命（带病生存年数）与生活质量。', '各国出生登记与死亡率统计质量不同。'],
    limitsEn: ['It is a period measure affected by age-specific mortality and sudden crises.', 'It does not capture healthy life years or quality of life.', 'Birth registration and mortality data quality vary across countries.']
  },
  {
    id: 'urbanization', code: 'SP.URB.TOTL.IN.ZS', group: 'society', decimals: 1, countries: COUNTRIES, maxYear: 2025,
    titleZh: '城镇化率：世界与主要经济体', titleEn: 'Urbanisation: world and major economies',
    shortZh: '有多少比例的人住在城镇：基础设施、房地产、服务业与能源需求的长期驱动。',
    shortEn: 'The share of people living in cities — a long-run driver of infrastructure, housing, services and energy demand.',
    unitZh: '% 城镇人口', unitEn: '% urban population',
    methodZh: '取世界银行 WDI 城镇人口占总人口比例（SP.URB.TOTL.IN.ZS），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    methodEn: 'Urban population as % of total (SP.URB.TOTL.IN.ZS) from World Bank WDI for the world, China, India, the US and the EU; nulls dropped, no interpolation.',
    readZh: ['城镇化提升通常伴随基建投资、住房需求与服务业扩张。', '中国过去几十年城镇化斜率显著；印度仍处在较低水平但持续上升。', '美国、欧盟已进入高城镇化成熟阶段，曲线相对平缓。'],
    readEn: ['Rising urbanisation tends to accompany infrastructure investment, housing demand and services expansion.', 'China has climbed steeply for decades; India is lower but still rising.', 'The US and EU are mature, high-urbanisation economies with flatter curves.'],
    limitsZh: ['各国“城镇”定义不同（人口规模或行政边界），横向比较要谨慎。', '半城镇化与流动人口问题不在比例中体现。', '城镇化率不衡量城市拥挤、房价或污染成本。'],
    limitsEn: ['“Urban” definitions differ across countries (population thresholds vs administrative boundaries); compare cautiously.', 'Migrant and semi-urban populations are not captured in the ratio.', 'The ratio says nothing about congestion, housing costs or pollution.']
  },
  {
    id: 'fertility-rate', code: 'SP.DYN.TFRT.IN', group: 'society', decimals: 2, countries: COUNTRIES, maxYear: 2024,
    titleZh: '总和生育率：世界与主要经济体', titleEn: 'Fertility rate: world and major economies',
    shortZh: '一名女性一生平均生育子女数：人口长期变化的源头，也牵动教育、住房与养老。',
    shortEn: 'Average births per woman over her lifetime — the source of long-run demographic change and a driver of education, housing and pensions.',
    unitZh: '每名妇女生育数', unitEn: 'births per woman',
    methodZh: '取世界银行 WDI 总和生育率（SP.DYN.TFRT.IN），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    methodEn: 'Total fertility rate (SP.DYN.TFRT.IN) from World Bank WDI for the world, China, India, the US and the EU; nulls dropped, no interpolation.',
    readZh: ['2.1 左右通常被视为长期替代水平，低于该值人口最终趋于收缩（未计迁移）。', '生育率下降常与教育普及、女性劳动参与和城市化相关。', '短期政策刺激往往难以迅速逆转低生育率。'],
    readEn: ['About 2.1 is often treated as the replacement level; below it, population eventually shrinks absent migration.', 'Fertility declines usually accompany education, female labour participation and urbanisation.', 'Short-term policy incentives rarely reverse low fertility quickly.'],
    limitsZh: ['总和生育率受生育年龄推迟影响，可能低估或滞后反映真实变化。', '跨国比较受登记完整性与统计口径影响。', '不能直接推断未来人口，还要看年龄结构与迁移。'],
    limitsEn: ['TFR can be distorted by delayed childbearing and may lag real change.', 'Cross-country comparisons depend on registration quality and definitions.', 'It cannot forecast population alone; age structure and migration also matter.']
  },
  {
    id: 'co2-per-capita', code: 'EN.GHG.CO2.PC.CE.AR5', group: 'environment', decimals: 2, countries: COUNTRIES, maxYear: 2024,
    titleZh: '人均二氧化碳排放：世界与主要经济体', titleEn: 'CO₂ emissions per capita: world and major economies',
    shortZh: '平均每个人排放多少吨二氧化碳：把经济规模、能源结构与消费水平放在同一个尺子上。',
    shortEn: 'Tonnes of CO₂ emitted per person — putting economic scale, energy mix and consumption on one yardstick.',
    unitZh: '吨 CO₂e/人', unitEn: 't CO₂e per capita',
    methodZh: '取世界银行 WDI 人均二氧化碳排放（EN.GHG.CO2.PC.CE.AR5，不含土地利用变化，t CO₂e/人），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    methodEn: 'CO₂ emissions excluding LULUCF per capita (EN.GHG.CO2.PC.CE.AR5, t CO₂e/capita) from World Bank WDI for the world, China, India, the US and the EU; nulls dropped, no interpolation.',
    readZh: ['人均排放把人口规模剔除，更适合比较生活水平与能源结构。', '美国人均排放长期高于欧盟与中国；印度仍显著低于世界平均。', '排放与经济增长并非固定比例，能源效率与清洁电力会改变斜率。'],
    readEn: ['Per-capita emissions strip out population size and make lifestyle and energy mix more comparable.', 'US per-capita emissions exceed the EU and China; India remains well below the world average.', 'Emissions are not fixed to GDP growth; efficiency and clean power change the slope.'],
    limitsZh: ['不含土地利用与部分温室气体，不等于完整碳足迹。', '消费端排放与生产端排放不同，贸易会转移排放。', '历史累计排放与当年流量是两回事。'],
    limitsEn: ['Excludes LULUCF and some greenhouse gases; not a full carbon footprint.', 'Production-based emissions differ from consumption-based ones because trade shifts emissions.', 'Cumulative historical emissions are not the same as annual flows.']
  },
  {
    id: 'forest-area', code: 'AG.LND.FRST.ZS', group: 'environment', decimals: 2, countries: COUNTRIES, maxYear: 2024,
    titleZh: '森林覆盖率：世界与主要经济体', titleEn: 'Forest area: world and major economies',
    shortZh: '国土中有多少被森林覆盖：生态、碳汇、木材与水循环的慢变量。',
    shortEn: 'The share of land covered by forest — a slow variable for ecosystems, carbon sinks, timber and water cycles.',
    unitZh: '% 国土面积', unitEn: '% of land area',
    methodZh: '取世界银行 WDI 森林面积占土地面积比例（AG.LND.FRST.ZS），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    methodEn: 'Forest area as % of land area (AG.LND.FRST.ZS) from World Bank WDI for the world, China, India, the US and the EU; nulls dropped, no interpolation.',
    readZh: ['森林覆盖率变化很慢，适合观察长期生态与土地政策方向。', '中国过去几十年造林使覆盖率上升；印度、美国与欧盟相对平稳。', '森林是碳汇，但覆盖率不等于碳密度或生物多样性质量。'],
    readEn: ['Forest cover changes slowly and is best read as a long-run signal of ecology and land policy.', 'China’s reforestation lifted its cover over recent decades; India, the US and EU are relatively stable.', 'Forests are carbon sinks, but cover alone says nothing about carbon density or biodiversity quality.'],
    limitsZh: ['“森林”的定义与遥感口径会影响跨国比较。', '覆盖率不区分天然林与人工林，也不反映退化。', '不能直接把森林覆盖率换算为碳汇量。'],
    limitsEn: ['Forest definitions and remote-sensing methods vary across countries.', 'Cover does not separate natural from planted forests or capture degradation.', 'Forest cover cannot be converted directly into carbon sequestration.']
  },
  {
    id: 'renewable-energy', code: 'EG.FEC.RNEW.ZS', group: 'environment', decimals: 1, countries: COUNTRIES, maxYear: 2021,
    titleZh: '可再生能源消费占比：世界与主要经济体', titleEn: 'Renewable energy share: world and major economies',
    shortZh: '最终能源消费中可再生能源占多少：能源转型的进度条，但传统生物质也被计入。',
    shortEn: 'Renewable share of final energy consumption — a progress bar for the energy transition, though traditional biomass is included.',
    unitZh: '% 最终能源消费', unitEn: '% of final energy use',
    methodZh: '取世界银行 WDI 可再生能源占最终能源消费比例（EG.FEC.RNEW.ZS，含水电、生物质等），包含世界、中国、印度、美国与欧盟；剔除空值、不插值；WDI 最新值截至 2021。',
    methodEn: 'Renewable share of final energy consumption (EG.FEC.RNEW.ZS, including hydro and biomass) from World Bank WDI for the world, China, India, the US and the EU; nulls dropped, no interpolation; WDI latest year is 2021.',
    readZh: ['印度与中国的比例较高，部分来自传统生物质与水电，不等于风光发电占比高。', '美国与欧盟的比例较低但仍在上升；欧盟政策目标较高但统计口径不同。', '该指标更适合看长期方向，而不是单年跃升。'],
    readEn: ['India and China show higher shares partly because traditional biomass and hydro are included — not the same as wind/solar share.', 'The US and EU are lower but rising; EU policy targets are higher and use different definitions.', 'Use this for long-run direction, not one-year jumps.'],
    limitsZh: ['包含传统生物质，可能高估现代清洁能源的进展。', '数据更新滞后（最新 2021），不能反映近两年光伏与风电的快速变化。', '不同机构统计口径与年份不一致。'],
    limitsEn: ['Includes traditional biomass, which can overstate modern clean-energy progress.', 'Data lag (latest 2021) misses rapid solar and wind growth in recent years.', 'Definitions and vintages differ across institutions.']
  },
  {
    id: 'electricity-access', code: 'EG.ELC.ACCS.ZS', group: 'daily', decimals: 2, countries: COUNTRIES, maxYear: 2024,
    titleZh: '通电率：世界与主要经济体', titleEn: 'Access to electricity: world and major economies',
    shortZh: '有多少比例的人能用上电：现代社会最基础的生活与生产条件之一。',
    shortEn: 'The share of people with electricity access — one of the most basic conditions for modern life and production.',
    unitZh: '% 人口', unitEn: '% of population',
    methodZh: '取世界银行 WDI 通电人口比例（EG.ELC.ACCS.ZS），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    methodEn: 'Access to electricity (% of population, EG.ELC.ACCS.ZS) from World Bank WDI for the world, China, India, the US and the EU; nulls dropped, no interpolation.',
    readZh: ['中国、美国与欧盟已接近全民通电；印度自 2000 年以来提升显著。', '通电率是基本门槛，不等于供电稳定性或清洁程度。', '世界总体接近高位后，新增覆盖更多来自非洲与南亚。'],
    readEn: ['China, the US and EU are near universal access; India has improved markedly since 2000.', 'Access is a basic threshold, not a measure of reliability or cleanliness.', 'As the world nears full coverage, remaining gaps are concentrated in Africa and South Asia.'],
    limitsZh: ['“能用上电”不衡量停电频率、电压质量或电价负担。', '数据来自各国能源部门与家庭调查，口径可能不同。', '接近 100% 后细小差异意义有限。'],
    limitsEn: ['“Access” does not capture outages, voltage quality or affordability.', 'Data come from energy ministries and household surveys with varying methods.', 'Tiny differences near 100% are not meaningful.']
  },
  {
    id: 'internet-users', code: 'IT.NET.USER.ZS', group: 'daily', decimals: 2, countries: COUNTRIES, maxYear: 2025,
    titleZh: '互联网使用率：世界与主要经济体', titleEn: 'Internet users: world and major economies',
    shortZh: '有多少比例的人在使用互联网：数字消费、信息获取与线上服务的普及度。',
    shortEn: 'The share of people using the internet — the reach of digital consumption, information and online services.',
    unitZh: '% 人口', unitEn: '% of population',
    methodZh: '取世界银行 WDI 互联网使用人口比例（IT.NET.USER.ZS，过去 3 个月内使用过互联网），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    methodEn: 'Individuals using the internet (% of population, IT.NET.USER.ZS, in the last 3 months) from World Bank WDI for the world, China, India, the US and the EU; nulls dropped, no interpolation.',
    readZh: ['互联网使用率提升通常带动电商、在线支付与数字媒体渗透。', '美国与欧盟起步早、比例高；中国已接近高收入水平，印度仍有较大空间。', '使用率不等于宽带质量、数字技能或生产性用途。'],
    readEn: ['Higher internet use usually tracks e-commerce, digital payments and online media adoption.', 'The US and EU started early and remain high; China has nearly converged while India still has room to grow.', 'Usage rate is not broadband quality, digital skills or productive use.'],
    limitsZh: ['调查口径通常只问过去 3 个月是否使用，不区分使用深度。', '部分国家早期数据缺失或年份不连续。', '不能直接代表数字基础设施或网速质量。'],
    limitsEn: ['Surveys usually ask about use in the past 3 months, not depth or intensity.', 'Some countries have missing early years or gaps.', 'It does not directly measure digital infrastructure or connection quality.']
  },
  {
    id: 'clean-water', code: 'SH.H2O.BASW.ZS', group: 'daily', decimals: 2, countries: COUNTRIES, maxYear: 2024,
    titleZh: '基本饮用水服务覆盖率：世界与主要经济体', titleEn: 'Basic drinking water access: world and major economies',
    shortZh: '有多少比例的人能获得基本饮用水服务：公共卫生、时间成本与发展质量的日常指标。',
    shortEn: 'The share of people with at least basic drinking water — a daily indicator of public health, time burden and development quality.',
    unitZh: '% 人口', unitEn: '% of population',
    methodZh: '取世界银行 WDI 至少基本饮用水服务覆盖人口比例（SH.H2O.BASW.ZS），包含世界、中国、印度、美国与欧盟；剔除空值、不插值。',
    methodEn: 'At least basic drinking water services (% of population, SH.H2O.BASW.ZS) from World Bank WDI for the world, China, India, the US and the EU; nulls dropped, no interpolation.',
    readZh: ['基本饮用水覆盖率接近 100% 意味着取水时间与水源卫生风险大幅下降。', '中国、欧盟与美国已处于高位；印度和世界整体仍有提升空间。', '该指标与儿童死亡率、劳动生产率与女性时间分配相关。'],
    readEn: ['Near-universal basic water access sharply reduces collection time and contamination risk.', 'China, the EU and the US are already high; India and the world still have room to improve.', 'The indicator correlates with child mortality, productivity and women’s time use.'],
    limitsZh: ['“基本”服务不等于安全管理的饮用水，也不衡量水质与供水连续性。', '不同国家调查年份与定义有差异。', '城乡差距在国家平均中被掩盖。'],
    limitsEn: ['“Basic” is not the same as safely managed water and does not measure quality or continuity.', 'Survey years and definitions vary across countries.', 'National averages hide urban–rural gaps.']
  }
];

async function fetchIndicator(spec, attempt = 1) {
  const countries = spec.countries.join(';');
  const url = `https://api.worldbank.org/v2/country/${countries}/indicator/${spec.code}?format=json&per_page=1000&date=1960:${spec.maxYear}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(45000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (!Array.isArray(json) || !Array.isArray(json[1])) throw new Error(`unexpected response for ${spec.code}`);
  return { url, json };
}

const results = [];
for (const spec of SPECS) {
  let data;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try { data = await fetchIndicator(spec, attempt); break; }
    catch (err) {
      if (attempt === 3) throw new Error(`${spec.id} (${spec.code}) failed: ${err.message}`);
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
  const rawFile = path.join(RAW_DIR, `worldbank-${spec.id}.json`);
  fs.writeFileSync(rawFile, JSON.stringify(data.json, null, 2) + '\n', 'utf8');
  const byCountry = new Map();
  for (const row of data.json[1]) {
    if (row.value === null || row.value === undefined) continue;
    const iso = row.countryiso3code;
    if (!spec.countries.includes(iso)) continue;
    if (!byCountry.has(iso)) byCountry.set(iso, []);
    byCountry.get(iso).push([String(row.date), Number(row.value)]);
  }
  const series = spec.countries.map((iso) => {
    const meta = COUNTRY_META[iso];
    const points = (byCountry.get(iso) || []).sort((a, b) => a[0].localeCompare(b[0]));
    if (!points.length) throw new Error(`${spec.id}: no data for ${iso}`);
    const rounded = points.map(([d, v]) => [d, spec.decimals === 0 ? Math.round(v) : Math.round(v * 10 ** spec.decimals) / 10 ** spec.decimals]);
    return { key: meta.key, nameZh: meta.nameZh, nameEn: meta.nameEn, unitZh: spec.unitZh, unitEn: spec.unitEn, points: rounded };
  });
  const latest = series.flatMap((s) => s.points.map((p) => p[0])).sort().at(-1);
  const earliest = series.flatMap((s) => s.points.map((p) => p[0])).sort()[0];
  const indicator = {
    id: spec.id,
    group: spec.group,
    titleZh: spec.titleZh,
    titleEn: spec.titleEn,
    shortZh: spec.shortZh,
    shortEn: spec.shortEn,
    unitZh: spec.unitZh,
    unitEn: spec.unitEn,
    frequency: 'annual',
    sourceZh: `World Bank World Development Indicators（WDI，指标 ${spec.code}，API 取数 ${SNAPSHOT_DATE}）`,
    sourceEn: `World Bank World Development Indicators (WDI, series ${spec.code}, API retrieved ${SNAPSHOT_DATE})`,
    sourceUrl: `https://data.worldbank.org/indicator/${spec.code}`,
    licenseZh: 'World Bank Open Data，CC BY 4.0（署名 World Bank；可展示与再分发，须注明是否修改）。',
    licenseEn: 'World Bank Open Data, CC BY 4.0 (attribution to World Bank; display and redistribution permitted with modification notice).',
    methodZh: spec.methodZh,
    methodEn: spec.methodEn,
    readZh: spec.readZh,
    readEn: spec.readEn,
    limitsZh: spec.limitsZh,
    limitsEn: spec.limitsEn,
    chartType: 'line-area',
    series
  };
  results.push(indicator);
  console.log(spec.id, `${spec.code}`, `${earliest}–${latest}`, series.map((s) => `${s.key}:${s.points.length}`).join(' '));
}

const snapshot = {
  schemaVersion: '1',
  snapshotId: SNAPSHOT_DATE,
  retrievedAt: new Date().toISOString(),
  note: '2026-12-29 新增专题快照（人口与社会、环境与能源、日常生活），仅包含 11 项世界银行 WDI 主题指标；与 2026-12-22 的 29 项指标快照合并读取。',
  indicators: results
};
fs.writeFileSync(path.join(SNAP_DIR, 'indicators.json'), JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
console.log(`wrote ${SNAP_DIR}/indicators.json with ${results.length} indicators`);