// Wave R109 (2027-01-01): add every accessible, licence-compatible source found in the R109 open-data sweep.
// New sources (10):
//   - 6 World Bank thematic databases already registered in the source ledger but previously without indicators:
//     GEM (source 15, 2 indicators), SE4 (35, 3), SPI (83, 2), JOIN (86, 2), HED/Education Policy (84/2, 1), GSP/ASPIRE (29, 2)
//   - Harvard Growth Lab Atlas of Economic Complexity (GraphQL API, 3 indicators)
//   - Global Carbon Project / Global Carbon Budget 2025 (official CSV data package via ICOS/openclimatedata, 2 indicators)
//   - United Nations Statistics Division SDG API (5 indicators)
//   - FDIC BankFind failures & assistance records (1 derived annual indicator with 2 series)
// All network calls go through the local proxy when HTTPS_PROXY is set; official public APIs only, no scraping or access-control bypass.
// Run: $env:HTTPS_PROXY='http://127.0.0.1:7890'; node scripts/fetch-wave-r109.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2027-01-01';
const RAW = path.join(ROOT, 'data', 'raw', DATE);
fs.mkdirSync(RAW, { recursive: true });
const UA = '51invest Data Observatory (research@51invest.com)';
const PROXY = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '';
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchText(url, { method = 'GET', body = null, headers = {}, timeout = 45 } = {}) {
  let last;
  for (let i = 1; i <= 3; i++) {
    try {
      const args = ['-sS', '-L', '--fail', '--compressed', '--max-time', String(timeout), '-A', UA];
      if (PROXY) args.push('-x', PROXY);
      for (const [k, v] of Object.entries(headers)) args.push('-H', `${k}: ${v}`);
      if (method === 'POST') { args.push('-X', 'POST'); if (body != null) args.push('--data-binary', body); }
      args.push(url);
      return execFileSync('curl.exe', args, { maxBuffer: 64 * 1024 * 1024, encoding: 'utf8' });
    } catch (e) { last = e; if (i < 3) await sleep(800 * i); }
  }
  throw new Error(`${url}: ${String(last?.stderr || last?.message || last).slice(0, 240)}`);
}
async function fetchJson(url, opts) { return JSON.parse(await fetchText(url, opts)); }

const C16 = [
  ['CHN', 'chn', 156, '中国', 'China'], ['USA', 'usa', 840, '美国', 'United States'], ['IND', 'ind', 356, '印度', 'India'],
  ['JPN', 'jpn', 392, '日本', 'Japan'], ['DEU', 'deu', 276, '德国', 'Germany'], ['GBR', 'gbr', 826, '英国', 'United Kingdom'],
  ['FRA', 'fra', 250, '法国', 'France'], ['ITA', 'ita', 380, '意大利', 'Italy'], ['BRA', 'bra', 76, '巴西', 'Brazil'],
  ['CAN', 'can', 124, '加拿大', 'Canada'], ['KOR', 'kor', 410, '韩国', 'Korea'], ['AUS', 'aus', 36, '澳大利亚', 'Australia'],
  ['ESP', 'esp', 724, '西班牙', 'Spain'], ['MEX', 'mex', 484, '墨西哥', 'Mexico'], ['IDN', 'idn', 360, '印度尼西亚', 'Indonesia'],
  ['NLD', 'nld', 528, '荷兰', 'Netherlands']
];
const C = Object.fromEntries(C16.map(([a, b, c, d, e]) => [a, { iso3: a, key: b, m49: c, zh: d, en: e }]));
const WB_COUNTRY = C16.map((x) => x[0]).join(';');

function sortPoints(points) {
  const m = new Map();
  for (const [d, v] of points) { const n = Number(v); if (d != null && Number.isFinite(n)) m.set(String(d), n); }
  return [...m.entries()].sort((a, b) => String(a[0]).localeCompare(String(b[0])));
}
function writeRaw(name, content) {
  const buf = Buffer.isBuffer(content) ? content : Buffer.from(content);
  fs.writeFileSync(path.join(RAW, name), buf);
  return { rawFile: `data/raw/${DATE}/${name}`, rawSha256: sha256(buf) };
}
function validSeries(series) { return series.filter((s) => Array.isArray(s.points) && s.points.length >= 2); }

const indicators = [];

// ---------- 1. World Bank thematic databases (already registered in SOURCES as worldbank-<code>) ----------
const WB_ALIAS = { CN: 'CHN', US: 'USA', IN: 'IND', JP: 'JPN', DE: 'DEU', GB: 'GBR', FR: 'FRA', IT: 'ITA', BR: 'BRA', CA: 'CAN', KR: 'KOR', AU: 'AUS', ES: 'ESP', MX: 'MEX', ID: 'IDN', NL: 'NLD' };
async function fetchWbIndicator(id, sourceId) {
  let page = 1, rows = [], meta = null;
  while (page <= 6) {
    const url = `https://api.worldbank.org/v2/country/${WB_COUNTRY}/indicator/${encodeURIComponent(id)}?format=json&per_page=500&page=${page}${sourceId ? `&source=${sourceId}` : ''}`;
    const j = await fetchJson(url);
    if (!Array.isArray(j) || !j[1]) throw new Error(`WB ${id}: unexpected response`);
    meta = j[0]; rows.push(...j[1]);
    if (page >= Number(meta?.pages || 1)) break; page++;
  }
  const byKey = new Map();
  for (const r of rows) {
    const iso = WB_ALIAS[r.country?.id] || r.country?.id; if (!C[iso] || r.value == null) continue;
    const v = Number(r.value); if (!Number.isFinite(v)) continue;
    if (!byKey.has(C[iso].key)) byKey.set(C[iso].key, { key: C[iso].key, nameZh: C[iso].zh, nameEn: C[iso].en, points: [] });
    byKey.get(C[iso].key).points.push([String(r.date), v]);
  }
  const series = validSeries([...byKey.values()].map((s) => ({ ...s, points: sortPoints(s.points) })));
  return { series, meta, rows: rows.filter((r) => C[WB_ALIAS[r.country?.id] || r.country?.id] && r.value != null).map((r) => ({ iso: WB_ALIAS[r.country?.id] || r.country?.id, date: r.date, value: Number(r.value) })) };
}

async function wbGroup(rawName, sourceId, dataset, datasetEn, specs, opts = {}) {
  const archive = { sourceId, source: opts.source, fetchedAt: new Date().toISOString(), indicators: {} };
  const temp = [];
  for (const spec of specs) {
    await sleep(180);
    const res = await fetchWbIndicator(spec.code, opts.source);
    if (!res.series.length) { console.log('WB SKIP no data', spec.id); continue; }
    const dmin = res.series.flatMap((s) => s.points.map((p) => p[0])).sort()[0];
    const dmax = res.series.flatMap((s) => s.points.map((p) => p[0])).sort().at(-1);
    archive.indicators[spec.code] = { totalPagesMeta: res.meta, rows: res.rows };
    temp.push({ spec, res, dmin, dmax });
  }
  if (!temp.length) return;
  const info = writeRaw(rawName, JSON.stringify(archive, null, 2) + '\n');
  for (const { spec, res, dmin, dmax } of temp) {
    indicators.push({
      id: spec.id, group: spec.group, frequency: spec.frequency || 'annual', chartType: spec.chartType || 'line',
      titleZh: spec.titleZh, titleEn: spec.titleEn, shortZh: spec.shortZh, shortEn: spec.shortEn,
      unitZh: spec.unitZh, unitEn: spec.unitEn,
      sourceZh: `World Bank ${dataset}（指标 ${spec.code}，经 World Bank API 取数 2027-01-01）`,
      sourceEn: `World Bank ${datasetEn} (indicator ${spec.code}, retrieved via World Bank API 2027-01-01)`,
      sourceUrl: `https://data.worldbank.org/indicator/${spec.code}`,
      licenseZh: 'World Bank Open Data，CC BY 4.0（署名 World Bank；注明是否修改）',
      licenseEn: 'World Bank Open Data, CC BY 4.0 (attribution World Bank; indicate changes)',
      methodZh: `World Bank ${dataset} 指标 ${spec.code} 原始观察值；覆盖 16 个经济体（无数据国家剔除，空值不插值）；数据范围 ${dmin}–${dmax}；原始 API 响应归档并记 sha256。${spec.extraMethodZh || ''}`,
      methodEn: `Raw observations for World Bank ${datasetEn} indicator ${spec.code}; 16 economies with available data (nulls dropped, no interpolation); coverage ${dmin}–${dmax}; raw API response archived with sha256. ${spec.extraMethodEn || ''}`,
      readZh: spec.readZh, readEn: spec.readEn,
      limitsZh: [...spec.limitsZh, 'World Bank 数据集口径、年份覆盖与修订以数据集页面为准；跨国可比性有限。'],
      limitsEn: [...spec.limitsEn, 'Definitions, coverage and revisions per World Bank dataset page; cross-country comparability is limited.'],
      series: res.series, sourceId, code: spec.code, rawFile: info.rawFile, rawSha256: info.rawSha256
    });
    console.log('WB ok', spec.id, res.series.length, 'series', res.series.reduce((n, s) => n + s.points.length, 0), 'points', dmin, '..', dmax);
  }
}

await wbGroup('wb-gem-2027-01-01.json', 'worldbank-gem', 'Global Economic Monitor (GEM)', 'Global Economic Monitor (GEM)', [
  {
    id: 'wb-gem-reer', code: 'REER', group: 'economy', frequency: 'annual',
    titleZh: '实际有效汇率指数（GEM，16 国，年度）', titleEn: 'Real effective exchange rate index (GEM, 16 economies, annual)',
    shortZh: '实际有效汇率指数（GEM）', shortEn: 'Real effective exchange rate (GEM)', unitZh: '指数（基期见来源）', unitEn: 'index (base per source)',
    readZh: ['实际有效汇率同时考虑名义汇率与相对物价，常用于观察一国贸易竞争力的变动；指数上升表示实际汇率升值（竞争力相对减弱）。'],
    readEn: ['The real effective exchange rate combines nominal exchange rates and relative prices; a rise indicates real appreciation and a relative loss of competitiveness.'],
    limitsZh: ['基期与权重篮子随来源版本变化，指数水平不能跨国直接比较；不能单独用于判断汇率是否“高估”或贸易收支方向。'],
    limitsEn: ['Base years and trading-partner weights vary by release; index levels are not directly comparable across countries; not sufficient to judge overvaluation or trade effects.']
  },
  {
    id: 'wb-gem-unemployment-rate', code: 'UNEMPSA_', group: 'economy', frequency: 'annual',
    titleZh: '失业率（GEM，15 国，年度，%）', titleEn: 'Unemployment rate (GEM, 15 economies, annual, %)',
    shortZh: '失业率（GEM）', shortEn: 'Unemployment rate (GEM)', unitZh: '%', unitEn: '%',
    readZh: ['GEM 数据库整理的年度失业率（占劳动力比例），可与各国官方月度失业率互相校验，但统计口径可能不同。'],
    readEn: ['Annual unemployment rate (% of labour force) compiled in the GEM database; useful for cross-checking national monthly rates, though definitions may differ.'],
    limitsZh: ['与中国等部分经济体官方城镇调查失业率口径不同；本快照覆盖 15 国（印尼无数据，中国序列仅 2000–2021）；年度值可能为年均值。'],
    limitsEn: ['May differ from national definitions (e.g., China surveyed urban unemployment); this snapshot covers 15 economies (no Indonesia; China only 2000–2021); annual values may be period averages.']
  }
], { source: 15 });

await wbGroup('wb-se4-2027-01-01.json', 'worldbank-se4', 'Sustainable Energy for All (SE4ALL)', 'Sustainable Energy for All (SE4ALL)', [
  {
    id: 'wb-se4-clean-cooking', code: '2.1_ACCESS.CFT.TOT', group: 'environment', frequency: 'annual',
    titleZh: '使用清洁烹饪燃料与技术的人口比例（SE4ALL，16 国，%）', titleEn: 'Access to clean fuels and technologies for cooking (% of population, SE4ALL, 16 economies)',
    shortZh: '清洁烹饪技术普及率（SE4ALL）', shortEn: 'Clean cooking access (SE4ALL)', unitZh: '% 人口', unitEn: '% of population',
    readZh: ['使用清洁烹饪燃料与技术的人口占比，是室内空气污染、健康与能源转型的常用指标。'],
    readEn: ['Share of the population with access to clean fuels and technologies for cooking, a common indicator for indoor air pollution, health and energy transition.'],
    limitsZh: ['World Bank API 中本指标最新年份为 2016（历史 SE4ALL 数据库，后续不再更新）；当前清洁烹饪数据需查世行 WDI 或其他最新来源。'],
    limitsEn: ['The World Bank API series ends in 2016 (legacy SE4ALL database, no longer updated); for current clean-cooking data consult WDI or other newer sources.']
  },
  {
    id: 'wb-se4-renewable-energy-share', code: '2.1_SHARE.TOTAL.RE.IN.TFEC', group: 'environment', frequency: 'annual',
    titleZh: '可再生能源占终端能源消费比例（SE4ALL，16 国，%）', titleEn: 'Renewable energy share of total final energy consumption (SE4ALL, 16 economies, %)',
    shortZh: '可再生能源占终端能源比例（SE4ALL）', shortEn: 'Renewable share of TFEC (SE4ALL)', unitZh: '%', unitEn: '%',
    readZh: ['可再生能源（含传统生物质与现代可再生能源）在终端能源消费中的占比，用于观察能源结构转型。'],
    readEn: ['Renewable energy share of total final energy consumption, including traditional biomass and modern renewables; useful for tracking energy transition.'],
    limitsZh: ['World Bank API 中本指标最新年份为 2015（历史 SE4ALL 数据库，后续不再更新）；传统生物质计入可再生能源，可能高估低收入经济体现代可再生能源比例。'],
    limitsEn: ['The World Bank API series ends in 2015 (legacy SE4ALL database, no longer updated); traditional biomass counts as renewable, which may overstate modern renewables in low-income economies.']
  },
  {
    id: 'wb-se4-renewable-electricity-share', code: '4.1_SHARE.RE.IN.ELECTRICITY', group: 'environment', frequency: 'annual',
    titleZh: '可再生能源发电量占比（SE4ALL，16 国，%）', titleEn: 'Renewable electricity output share (SE4ALL, 16 economies, %)',
    shortZh: '可再生能源发电占比（SE4ALL）', shortEn: 'Renewable electricity share (SE4ALL)', unitZh: '%', unitEn: '%',
    readZh: ['可再生能源（水电、风电、太阳能、生物质等）占发电总量的比例，适合与 Ember 最新年度电力数据配合看长期变化。'],
    readEn: ['Renewable electricity (hydro, wind, solar, biomass etc.) as a share of total output; read alongside Ember yearly electricity data for long-run change.'],
    limitsZh: ['World Bank API 中本指标最新年份为 2015（历史 SE4ALL 数据库，后续不再更新）；水电占比受降水年际波动影响。'],
    limitsEn: ['The World Bank API series ends in 2015 (legacy SE4ALL database, no longer updated); hydropower shares swing with annual precipitation.']
  }
], { source: 35 });

await wbGroup('wb-spi-2027-01-01.json', 'worldbank-spi', 'Statistical Performance Indicators (SPI)', 'Statistical Performance Indicators (SPI)', [
  {
    id: 'wb-spi-overall', code: 'SPI.INDEX', group: 'global', frequency: 'annual',
    titleZh: '统计绩效指数 SPI 总分（16 国，0–100，2016–2023）', titleEn: 'Statistical Performance Indicators overall score (16 economies, 0–100, 2016–2023)',
    shortZh: 'SPI 统计绩效总分', shortEn: 'SPI overall score', unitZh: '分（0–100）', unitEn: 'score (0–100)',
    readZh: ['SPI 综合评估一国官方统计的数据使用、数据服务、数据产品、数据来源与数据基础设施五个支柱；分数越高表示统计系统能力越强。'],
    readEn: ['The SPI scores national statistical systems across data use, data services, data products, data sources and data infrastructure; higher means stronger statistical capacity.'],
    limitsZh: ['SPI 是自我评估与专家核验相结合的指数，年度修订较大；分数高不保证具体统计数字准确，不能替代对单项数据质量的核查。'],
    limitsEn: ['SPI combines self-assessment and expert verification with material annual revisions; a high score does not guarantee every statistic is accurate and cannot replace series-level quality checks.']
  },
  {
    id: 'wb-spi-data-sources', code: 'SPI.INDEX.PIL4', group: 'global', frequency: 'annual',
    titleZh: 'SPI 支柱 4：数据来源得分（16 国，0–100）', titleEn: 'SPI Pillar 4: Data Sources score (16 economies, 0–100)',
    shortZh: 'SPI 数据来源得分', shortEn: 'SPI Data Sources pillar', unitZh: '分（0–100）', unitEn: 'score (0–100)',
    readZh: ['数据来源支柱评估人口普查、农业普查、企业调查、家庭调查、行政数据与地理空间数据等基础来源的覆盖。'],
    readEn: ['The Data Sources pillar assesses censuses, agricultural and business surveys, household surveys, administrative records and geospatial data.'],
    limitsZh: ['只反映统计来源与制度安排，不代表数据开放或可下载；与统计绩效总分同步修订。'],
    limitsEn: ['Reflects statistical sources and institutional arrangements, not openness or downloadability; revised together with the overall SPI.']
  }
], { source: 83 });

await wbGroup('wb-join-2027-01-01.json', 'worldbank-join', 'Global Jobs Indicators Database (JOIN)', 'Global Jobs Indicators Database (JOIN)', [
  {
    id: 'wb-join-employment-rate', code: 'JI.EMP.1564.ZS', group: 'society', frequency: 'annual',
    titleZh: '就业率：15–64 岁（JOIN，15 国，%）', titleEn: 'Employment rate, ages 15–64 (JOIN, 15 economies, %)',
    shortZh: '就业率 15–64 岁（JOIN）', shortEn: 'Employment rate 15–64 (JOIN)', unitZh: '% 劳动力', unitEn: '% of labour force',
    readZh: ['15–64 岁就业人口占同年龄组劳动力的比例；与失业率互为补充，但不反映非劳动力人口（学生、照护者、丧失信心求职者）。'],
    readEn: ['Employed persons aged 15–64 as a share of the age-group labour force; complements unemployment but excludes those outside the labour force.'],
    limitsZh: ['JOIN 汇总各国劳动力调查，年份不连续且不同国家调查年份不同；本快照覆盖 15 国，最新观测年份 2021（多数国家最新完整年份早于 2021）。'],
    limitsEn: ['JOIN harmonises national labour-force surveys; years are irregular and country-specific; this snapshot covers 15 economies, with latest observations around 2021 (most countries earlier).']
  },
  {
    id: 'wb-join-youth-employment-rate', code: 'JI.EMP.1524.ZS', group: 'society', frequency: 'annual',
    titleZh: '青年就业率：15–24 岁（JOIN，15 国，%）', titleEn: 'Youth employment rate, ages 15–24 (JOIN, 15 economies, %)',
    shortZh: '青年就业率 15–24 岁（JOIN）', shortEn: 'Youth employment rate 15–24 (JOIN)', unitZh: '% 青年劳动力', unitEn: '% of youth labour force',
    readZh: ['15–24 岁青年就业人口占青年劳动力比例，可与青年失业率、NEET 等指标并读。'],
    readEn: ['Employed youth aged 15–24 as a share of the youth labour force; read with youth unemployment and NEET indicators.'],
    limitsZh: ['青年劳动参与率差异大（就学率高的国家就业率可能较低）；JOIN 年份不连续，本快照覆盖 15 国，最新观测年份 2021。'],
    limitsEn: ['Youth participation varies widely (high enrolment can lower employment rates); JOIN years are irregular; 15 economies covered, latest observation 2021.']
  }
], { source: 86 });

await wbGroup('wb-hed-2027-01-01.json', 'worldbank-hed', 'Education Policy (Learning Poverty)', 'Education Policy (Learning Poverty)', [
  {
    id: 'wb-hed-learning-poverty', code: 'SE.LPV.PRIM', group: 'society', frequency: 'annual',
    titleZh: '学习贫困率：小学毕业年龄儿童未达最低阅读水平比例（13 国，%）', titleEn: 'Learning poverty: share of children at end-of-primary age below minimum reading proficiency (13 economies, %)',
    shortZh: '学习贫困率（世行）', shortEn: 'Learning poverty (World Bank)', unitZh: '%', unitEn: '%',
    readZh: ['学习贫困率调整了失学儿童，衡量小学毕业年龄儿童中未达到最低阅读水平的比例；与受教育年限互补，反映“上了学是否学会”。'],
    readEn: ['Learning poverty adjusts for out-of-school children and measures the share at end-of-primary age below minimum reading proficiency; complements years of schooling.'],
    limitsZh: ['依赖各国学习评估数据，评估工具与年份不同；本快照 13 个有数据经济体（53 点）覆盖 2001–2021，部分国家只有早期年份或估计值。'],
    limitsEn: ['Depends on national learning assessments with differing tools and years; this snapshot covers 13 economies with data (53 points) over 2001–2021, with some countries only early or estimated values.']
  }
], { source: undefined });

await wbGroup('wb-gsp-2027-01-01.json', 'worldbank-gsp', 'Atlas of Social Protection (ASPIRE)', 'Atlas of Social Protection (ASPIRE)', [
  {
    id: 'wb-gsp-social-protection-coverage', code: 'per_allsp.cov_pop_tot', group: 'society', frequency: 'annual',
    titleZh: '社会保护与劳动项目覆盖率（ASPIRE，4 国，%）', titleEn: 'Coverage of social protection and labour programmes (ASPIRE, 4 economies, %)',
    shortZh: '社会保护覆盖率（ASPIRE）', shortEn: 'Social protection coverage (ASPIRE)', unitZh: '% 人口', unitEn: '% of population',
    readZh: ['至少参加一项社会保护与劳动项目的人口比例；用于观察福利覆盖广度，但不能说明待遇水平。'],
    readEn: ['Share of the population participating in at least one social protection or labour programme; measures breadth, not benefit adequacy.'],
    limitsZh: ['本快照 16 国中仅 4 国在 API 返回非空值（2004–2022，共 35 点）；口径为项目参与率而非有效覆盖，非缴费型项目覆盖可能另计。'],
    limitsEn: ['Only 4 of 16 economies return non-null API values (2004–2022, 35 points); measures programme participation rather than effective coverage, and non-contributory schemes may be counted separately.']
  },
  {
    id: 'wb-gsp-social-protection-adequacy', code: 'per_allsp.adq_pop_tot', group: 'society', frequency: 'annual',
    titleZh: '社会保护待遇充足率（ASPIRE，3 国，%）', titleEn: 'Adequacy of social protection benefits (ASPIRE, 3 economies, %)',
    shortZh: '社会保护待遇充足率（ASPIRE）', shortEn: 'Social protection adequacy (ASPIRE)', unitZh: '% 受益家庭福利', unitEn: '% of beneficiary welfare',
    readZh: ['社会保护与劳动项目转移支付占受益家庭总福利的比例，用于观察待遇水平是否足以减贫。'],
    readEn: ['Share of total welfare of beneficiary households accounted for by social protection and labour transfers; indicates whether benefits are large enough to reduce poverty.'],
    limitsZh: ['本快照 16 国中仅 3 国在 API 返回非空值（2006–2022，共 28 点）；不同项目与家庭调查口径差异较大。'],
    limitsEn: ['Only 3 of 16 economies return non-null API values (2006–2022, 28 points); definitions vary across schemes and household surveys.']
  }
], { source: 29 });

// ---------- 2. Harvard Growth Lab Atlas of Economic Complexity (GraphQL, public, no auth) ----------
{
  const locQuery = `{ locationCountry { countryId iso3Code nameEn } }`;
  const locRes = await fetchJson('https://atlas.hks.harvard.edu/api/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: locQuery }) });
  const locs = locRes?.data?.locationCountry || [];
  if (!locs.length) throw new Error('Atlas country list empty');
  const idByIso = new Map(locs.map((x) => [String(x.iso3Code).toUpperCase(), Number(String(x.countryId).replace(/^country-/, ''))]));
  const parts = C16.map(([iso3], i) => { const cid = idByIso.get(iso3); if (!cid) throw new Error(`Atlas missing country ${iso3}`); return `c${i}: countryYear(countryId: ${cid}, yearMin: 1980, yearMax: 2024) { year eci exportValue importValue gdp gdppc population }`; });
  const dataQuery = `{ ${parts.join(' ')} }`;
  const atlasRes = await fetchJson('https://atlas.hks.harvard.edu/api/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: dataQuery }) });
  if (atlasRes?.errors?.length) throw new Error('Atlas GraphQL errors: ' + JSON.stringify(atlasRes.errors).slice(0, 200));
  const rawInfo = writeRaw('harvard-atlas-2027-01-01.json', JSON.stringify({ fetchedAt: new Date().toISOString(), api: 'https://atlas.hks.harvard.edu/api/graphql', locationQuery: locQuery, dataQuery, locationCountry: locs, data: atlasRes.data }, null, 2) + '\n');
  const mkSeries = (field, transform = (v) => v) => {
    const out = [];
    C16.forEach(([iso3, key, , zh, en], i) => {
      const rows = atlasRes.data?.[`c${i}`] || [];
      const pts = sortPoints(rows.filter((r) => r && r[field] != null && Number.isFinite(Number(r[field]))).map((r) => [String(r.year), transform(Number(r[field]))]));
      if (pts.length >= 2) out.push({ key, nameZh: zh, nameEn: en, points: pts });
    });
    return out;
  };
  const atlasMeta = (id, fields) => ({
    id, sourceId: 'harvard-atlas', rawFile: rawInfo.rawFile, rawSha256: rawInfo.rawSha256, group: 'global', frequency: 'annual', chartType: 'line', ...fields,
    sourceZh: 'Harvard Growth Lab — The Atlas of Economic Complexity（GraphQL API，取数 2027-01-01）',
    sourceEn: 'Harvard Growth Lab — The Atlas of Economic Complexity (GraphQL API, retrieved 2027-01-01)',
    sourceUrl: 'https://atlas.hks.harvard.edu/data-downloads',
    licenseZh: 'Harvard Growth Lab Atlas 官方 FAQ：数据与工具为免费公共资源，鼓励复用与改编，须引用 Atlas 及底层数据来源；未发现明确 CC 许可标识，按署名复用/待核再分发处理（非商业免费站展示，来源归档并记 sha256）。',
    licenseEn: 'Harvard Growth Lab Atlas official FAQ: freely available public resource; reuse and adaptation encouraged provided the Atlas and underlying data sources are cited. No explicit CC licence found; treated as attribution reuse with redistribution under review (non-commercial site, raw responses archived with sha256).',
    limitsZh: ['ECI 与贸易值基于 UN Comtrade 清洗与增长率/复杂度算法，每年修订，历史值会随版本改变；API 为公共 courtesy 接口，可能调整字段或限流（120 次/分钟）；不能单独作为产业政策或增长预测依据。', '数据下载页说明各数据集有具体引用要求；如用于商业再分发须先核对官方指南。'],
    limitsEn: ['ECI and trade values rely on cleaned UN Comtrade data and complexity algorithms, revised annually so history changes across releases; the public courtesy API may change fields or rate limits (120 req/min); not a stand-alone basis for industrial policy or growth forecasts.', 'The data-download page notes dataset-specific citation requirements; verify official guidelines before commercial redistribution.']
  });
  const eci = mkSeries('eci'); const exp = mkSeries('exportValue'); const imp = mkSeries('importValue');
  if (eci.length) indicators.push({
    ...atlasMeta('atlas-economic-complexity', {
      titleZh: '经济复杂度指数 ECI（Atlas，16 国，1980–2024）', titleEn: 'Economic Complexity Index ECI (Atlas, 16 economies, 1980–2024)',
      shortZh: '经济复杂度指数 ECI', shortEn: 'Economic Complexity Index', unitZh: '指数（标准化值）', unitEn: 'index (standardised)',
      readZh: ['经济复杂度指数衡量一国出口产品的多样性与稀有性（产品所嵌入的能力集合）；ECI 较高通常意味着更复杂的生产结构。', '可与人均 GDP、出口值并读，观察“收入—复杂度”是否匹配。'],
      readEn: ['ECI measures the diversity and ubiquity of a country’s exports, capturing the capabilities embedded in its production structure; higher ECI indicates more complex production.', 'Read with GDP per capita and exports to see whether income and complexity are aligned.'],
      methodZh: 'Harvard Growth Lab Atlas GraphQL countryYear 字段 eci 原始值（1980–2024；空值剔除，不插值）；16 个经济体；每国年度点；原始响应归档并记 sha256。',
      methodEn: 'Raw eci values from Harvard Growth Lab Atlas GraphQL countryYear (1980–2024; nulls dropped, no interpolation); 16 economies; annual points; raw response archived with sha256.',
      series: eci, code: 'Atlas GraphQL countryYear.eci'
    })
  });
  if (exp.length) indicators.push({
    ...atlasMeta('atlas-exports', {
      titleZh: '商品出口额（Atlas，16 国，1980–2024，美元）', titleEn: 'Merchandise exports value (Atlas, 16 economies, 1980–2024, USD)',
      shortZh: '商品出口额（Atlas）', shortEn: 'Exports value (Atlas)', unitZh: '当前美元', unitEn: 'current USD',
      readZh: ['按当期美元计的商品出口总额，用于观察贸易规模与复杂度（ECI）的差别：出口大不等于产品复杂。'],
      readEn: ['Merchandise export value in current USD; contrast export size with ECI — large exports do not necessarily mean complex products.'],
      methodZh: 'Harvard Growth Lab Atlas GraphQL countryYear 字段 exportValue 原始值（1980–2024，当期美元；空值剔除，不插值）；16 个经济体；原始响应归档并记 sha256。',
      methodEn: 'Raw exportValue values from Harvard Growth Lab Atlas GraphQL countryYear (1980–2024, current USD; nulls dropped, no interpolation); 16 economies; raw response archived with sha256.',
      series: exp, code: 'Atlas GraphQL countryYear.exportValue'
    })
  });
  if (imp.length) indicators.push({
    ...atlasMeta('atlas-imports', {
      titleZh: '商品进口额（Atlas，16 国，1980–2024，美元）', titleEn: 'Merchandise imports value (Atlas, 16 economies, 1980–2024, USD)',
      shortZh: '商品进口额（Atlas）', shortEn: 'Imports value (Atlas)', unitZh: '当前美元', unitEn: 'current USD',
      readZh: ['按当期美元计的商品进口总额，可与出口额并读观察贸易差额与产业结构。'],
      readEn: ['Merchandise import value in current USD; read with exports to see trade balance and production structure.'],
      methodZh: 'Harvard Growth Lab Atlas GraphQL countryYear 字段 importValue 原始值（1980–2024，当期美元；空值剔除，不插值）；16 个经济体；原始响应归档并记 sha256。',
      methodEn: 'Raw importValue values from Harvard Growth Lab Atlas GraphQL countryYear (1980–2024, current USD; nulls dropped, no interpolation); 16 economies; raw response archived with sha256.',
      series: imp, code: 'Atlas GraphQL countryYear.importValue'
    })
  });
  console.log('Atlas ok', indicators.filter((x) => x.sourceId === 'harvard-atlas').map((x) => `${x.id}:${x.series.length}/${x.series.reduce((n, s) => n + s.points.length, 0)}`).join(', '));
}

// ---------- 3. Global Carbon Project — Global Carbon Budget 2025 (CSV package via ICOS / openclimatedata) ----------
function parseCsvLine(line) { const out = []; let cur = '', q = false; for (let i = 0; i < line.length; i++) { const ch = line[i]; if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; } else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; }
{
  const gUrl = 'https://raw.githubusercontent.com/openclimatedata/global-carbon-budget/main/data/global-carbon-budget-2025-global-carbon-budget.csv';
  const nUrl = 'https://raw.githubusercontent.com/openclimatedata/global-carbon-budget/main/data/global-carbon-budget-2025-national-fossil-territorial-emissions.csv';
  const gText = await fetchText(gUrl); const nText = await fetchText(nUrl);
  const gRaw = writeRaw('gcp-global-carbon-budget-2025.csv', gText); const nRaw = writeRaw('gcp-national-fossil-territorial-2025.csv', nText);
  const gLines = gText.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#')); const gHead = parseCsvLine(gLines[0]).map((s) => s.replace(/^\uFEFF/, ''));
  const gRows = gLines.slice(1).map(parseCsvLine);
  const gCols = [
    ['fossil', 'fossil emissions excluding carbonation', '化石燃料排放（不含水泥碳化）', 'Fossil emissions excl. carbonation'],
    ['land-use', 'land-use change emissions', '土地利用变化排放', 'Land-use change emissions'],
    ['atmospheric-growth', 'atmospheric growth', '大气增长', 'Atmospheric growth'],
    ['ocean-sink', 'ocean sink', '海洋汇', 'Ocean sink'],
    ['land-sink', 'land sink', '陆地汇', 'Land sink'],
    ['cement-carbonation', 'cement carbonation sink', '水泥碳化汇', 'Cement carbonation sink']
  ];
  const gSeries = gCols.map(([key, col, zh, en]) => { const idx = gHead.indexOf(col); if (idx < 0) throw new Error('GCP column not found: ' + col); return { key, nameZh: zh, nameEn: en, points: sortPoints(gRows.map((r) => [String(r[0]), r[idx]])) }; }).filter((s) => s.points.length >= 2);
  indicators.push({
    id: 'gcp-global-carbon-budget', sourceId: 'gcp-carbon-budget', rawFile: gRaw.rawFile, rawSha256: gRaw.rawSha256, group: 'environment', frequency: 'annual', chartType: 'line-area',
    titleZh: '全球碳预算：排放源与碳汇（1959–2024，GtC/年）', titleEn: 'Global Carbon Budget: sources and sinks (1959–2024, GtC/yr)',
    shortZh: '全球碳预算源与汇', shortEn: 'Global Carbon Budget sources & sinks', unitZh: '十亿吨碳/年（GtC/年）', unitEn: 'GtC/yr',
    sourceZh: 'Global Carbon Project — Global Carbon Budget 2025（Friedlingstein et al. 2026, ESSD；数据包经 ICOS / openclimatedata GitHub 获取，取数 2027-01-01）',
    sourceEn: 'Global Carbon Project — Global Carbon Budget 2025 (Friedlingstein et al. 2026, ESSD; CSV data package via ICOS / openclimatedata GitHub, retrieved 2027-01-01)',
    sourceUrl: 'https://globalcarbonbudget.org/',
    licenseZh: 'ICOS 数据仓库文件以 CC-BY 许可发布（署名 Global Carbon Project / Friedlingstein et al.；需引用原始数据来源）；开放数据包制作者 openclimatedata 将原始 Excel 转为 CSV。',
    licenseEn: 'Files at the ICOS data repository are released under a CC-BY licence (attribute Global Carbon Project / Friedlingstein et al.; cite original sources); the openclimatedata data package converts the original Excel files to CSV.',
    methodZh: 'Global Carbon Budget 2025 全球碳预算 CSV 原始值（GtC/年）；字段：化石排放（不含碳化）、土地利用变化、大气增长、海洋汇、陆地汇、水泥碳化汇；保留 1959–2024 各年原始值，单位换算（×3.664 得 GtCO2）留给读者；不插值、不合成。',
    methodEn: 'Raw values from the Global Carbon Budget 2025 global budget CSV (GtC/yr): fossil emissions excluding carbonation, land-use change, atmospheric growth, ocean sink, land sink and cement carbonation sink; 1959–2024 kept as published (multiply by 3.664 for GtCO2); no interpolation or synthesis.',
    readZh: ['化石排放与土地利用变化是主要人为排放源，大气增长、海洋汇与陆地汇吸收约一半排放，剩余为预算不平衡项。', '观察 1959 年以来化石排放的长期上升、2008–2009 与 2020 年危机回落，以及海洋/陆地汇的年际波动。'],
    readEn: ['Fossil and land-use change emissions are the main anthropogenic sources; atmospheric growth, ocean and land sinks absorb roughly half, with the rest as budget imbalance.', 'Track the long rise in fossil emissions since 1959, crisis dips in 2008–09 and 2020, and year-to-year sink variability.'],
    limitsZh: ['全球预算是估算值，各分量有 ±1σ 不确定性；土地利用变化与碳汇估算模型差异大；不能把年度波动直接解读为趋势逆转；预算不平衡项未纳入本指标。'],
    limitsEn: ['The global budget is an estimate with ±1σ uncertainties; land-use change and sink estimates vary across models; annual swings are not trend reversals; the budget imbalance term is excluded here.'],
    series: gSeries, code: 'GCB2025 global carbon budget CSV'
  });
  const nLines = nText.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#')); const nHead = parseCsvLine(nLines[0]).map((s) => s.replace(/^\uFEFF/, '')); const nRows = nLines.slice(1).map(parseCsvLine);
  const gcpCols = { CHN: 'China', USA: 'USA', IND: 'India', JPN: 'Japan', DEU: 'Germany', GBR: 'United Kingdom', FRA: 'France', ITA: 'Italy', BRA: 'Brazil', CAN: 'Canada', KOR: 'South Korea', AUS: 'Australia', ESP: 'Spain', MEX: 'Mexico', IDN: 'Indonesia', NLD: 'Netherlands' };
  const nSeries = C16.map(([iso3, key, , zh, en]) => { const col = gcpCols[iso3]; const idx = nHead.indexOf(col); if (idx < 0) throw new Error('GCP country column not found: ' + col); return { key, nameZh: zh, nameEn: en, points: sortPoints(nRows.map((r) => [String(r[0]), r[idx]])) }; }).filter((s) => s.points.length >= 2);
  indicators.push({
    id: 'gcp-national-fossil-co2', sourceId: 'gcp-carbon-budget', rawFile: nRaw.rawFile, rawSha256: nRaw.rawSha256, group: 'environment', frequency: 'annual', chartType: 'line',
    titleZh: '国别化石 CO₂ 排放：领土口径（16 国，1850–2024，MtC/年）', titleEn: 'National fossil CO₂ emissions, territorial (16 economies, 1850–2024, MtC/yr)',
    shortZh: '国别化石 CO₂ 排放（领土口径）', shortEn: 'National fossil CO₂ emissions (territorial)', unitZh: '百万吨碳/年（MtC/年）', unitEn: 'MtC/yr',
    sourceZh: 'Global Carbon Project — Global Carbon Budget 2025, National Fossil Carbon Emissions (Territorial)（经 ICOS / openclimatedata GitHub 获取，取数 2027-01-01）',
    sourceEn: 'Global Carbon Project — Global Carbon Budget 2025, National Fossil Carbon Emissions (Territorial) (via ICOS / openclimatedata GitHub, retrieved 2027-01-01)',
    sourceUrl: 'https://globalcarbonbudget.org/',
    licenseZh: 'ICOS 数据仓库文件以 CC-BY 许可发布（署名 Global Carbon Project / Friedlingstein et al.；引用原始数据来源）；openclimatedata 开放数据包转为 CSV。',
    licenseEn: 'Files at the ICOS data repository are released under a CC-BY licence (attribute Global Carbon Project / Friedlingstein et al.); CSV data package by openclimatedata.',
    methodZh: 'Global Carbon Budget 2025 《National Fossil Carbon Emissions — Territorial》CSV 原始国别列；单位百万吨碳/年（MtC/年，×3.664 得 MtCO2/年）；取 16 国 1850–2024 年原始值；空值剔除、不插值；早期 0 值可能反映缺报而非真实零排放。',
    methodEn: 'Raw country columns from Global Carbon Budget 2025 National Fossil Carbon Emissions — Territorial CSV; unit MtC/yr (multiply by 3.664 for MtCO2/yr); 16 countries, 1850–2024 as published; nulls dropped, no interpolation; early zeros may reflect missing reporting rather than true zero.',
    readZh: ['按生产地（领土）核算的化石燃料与工业过程 CO₂ 排放，不调整贸易中的隐含碳；可用于比较长期排放路径。', '与人均 CO₂、全球碳预算并读，可区分总量与人均、排放与碳汇。'],
    readEn: ['Fossil and industrial CO₂ emitted on national territory, without adjusting for trade-embodied carbon; useful for long-run paths.', 'Read with CO₂ per capita and the global budget to separate totals from per-capita levels and emissions from sinks.'],
    limitsZh: ['领土口径不包含进口商品隐含排放，不能直接作为消费端责任；1850–1950 年早期估算不确定性高，部分国家早期值为 0 或缺失；年度值会随方法更新而修订。'],
    limitsEn: ['Territorial accounting excludes emissions embodied in imports and is not consumption-based responsibility; early 1850–1950 estimates are uncertain and may be zero/missing; annual values are revised with methodology updates.'],
    series: nSeries, code: 'GCB2025 national fossil territorial CSV'
  });
  console.log('GCP ok', gSeries.length, 'series global,', nSeries.length, 'series national');
}

// ---------- 4. UN Statistics Division SDG API ----------
{
  const SDG_BASE = 'https://unstats.un.org/SDGAPI/v1/sdg/Indicator/Data';
  const SDG_SPECS = [
    { id: 'sdg-homicide-rate', indicator: '16.1.1', series: 'VC_IHR_PSRC', titleZh: '故意杀人受害率（SDG 16.1.1，16 国，每 10 万人）', titleEn: 'Intentional homicide victims per 100,000 population (SDG 16.1.1, 16 economies)', shortZh: '故意杀人受害率（SDG）', shortEn: 'Intentional homicide rate (SDG)', unitZh: '每 10 万人', unitEn: 'per 100,000 population', group: 'society',
      match: (r) => (r.dimensions?.Sex === 'BOTHSEX'),
      readZh: ['每 10 万人口中故意杀人受害者人数，是治安与暴力犯罪的核心可比指标。'], readEn: ['Intentional homicide victims per 100,000 population; a core comparable indicator of violence and public safety.'],
      limitsZh: ['各国报案率、法医与司法统计口径不同，实际犯罪黑数可能很大；跨国比较需结合数据来源与报告类型（G=全球监测估算、C=国家填报）。'], limitsEn: ['Reporting, forensic and justice definitions differ; under-reporting can be large; compare alongside source/reporting type (G=global monitoring estimate, C=country-reported).'] },
    { id: 'sdg-women-managers', indicator: '5.5.2', series: 'IC_GEN_MGTL_19ICLS', titleZh: '女性管理者比例（SDG 5.5.2，12 国，%）', titleEn: 'Proportion of women in managerial positions (SDG 5.5.2, 12 economies, %)', shortZh: '女性管理者比例（SDG）', shortEn: 'Women in managerial positions (SDG)', unitZh: '% 管理职位', unitEn: '% of managerial positions', group: 'society',
      match: (r) => (r.dimensions?.Sex === 'FEMALE' && r.dimensions?.Age === '15+'),
      readZh: ['女性在管理职位中的占比（第 19 届 ICLS 口径），用于观察职场性别差距。'], readEn: ['Share of managerial positions held by women (19th ICLS definition); tracks gender gaps in workplace leadership.'],
      limitsZh: ['各国对“管理职位”的企业规模与行业覆盖不同；第 19 届 ICLS 新口径与旧口径（13th ICLS）不可直接衔接；调查年份不连续。'], limitsEn: ['Definitions of managerial positions and enterprise coverage differ; the 19th ICLS series is not directly comparable with older 13th ICLS series; survey years are irregular.'] },
    { id: 'sdg-water-stress', indicator: '6.4.2', series: 'ER_H2O_STRESS', titleZh: '淡水压力：取水量占可再生淡水资源比例（SDG 6.4.2，16 国，%）', titleEn: 'Level of water stress: freshwater withdrawal as % of available freshwater resources (SDG 6.4.2, 16 economies)', shortZh: '淡水压力（SDG）', shortEn: 'Water stress (SDG)', unitZh: '%', unitEn: '%', group: 'environment',
      match: (r) => (r.dimensions?.Activity === 'TOTAL'),
      readZh: ['取水量占可利用可再生淡水资源比例；超过 25% 通常被视为面临水资源压力，超过 100% 意味着过度抽取。'], readEn: ['Freshwater withdrawal as a share of available renewable freshwater resources; above 25% is commonly considered water stress and above 100% indicates over-abstraction.'],
      limitsZh: ['只反映总量取水，不反映水质、季节性与水生态需求；各国水资源估算与跨界调水口径差异大。'], limitsEn: ['Captures aggregate withdrawals only, not water quality, seasonality or ecological flows; national estimates and transboundary transfers differ.'] },
    { id: 'sdg-food-waste-per-capita', indicator: '12.3.1', series: 'AG_FOOD_WST_PC', titleZh: '人均食物浪费量（SDG 12.3.1，13 国，千克/人/年）', titleEn: 'Food waste per capita (SDG 12.3.1, 13 economies, kg/person/year)', shortZh: '人均食物浪费（SDG）', shortEn: 'Food waste per capita (SDG)', unitZh: '千克/人/年', unitEn: 'kg/person/year', group: 'society',
      match: (r) => (r.dimensions?.['Food Waste Sector'] === 'ALL'),
      readZh: ['家庭、零售与餐饮服务环节的食物浪费总量按人口平均，用于观察消费端粮食损耗。'], readEn: ['Food waste from households, retail and food services divided by population; tracks consumption-stage food loss.'],
      limitsZh: ['仅覆盖家庭、零售与餐饮，不含农业生产与收获后损失；各国数据依赖估算与模型，本快照仅 2019–2022 年。'], limitsEn: ['Covers households, retail and food service only, excluding farm and post-harvest losses; country estimates rely on models; this snapshot covers 2019–2022 only.'] },
    { id: 'sdg-tourism-gdp', indicator: '8.9.1', series: 'ST_GDP_ZS', titleZh: '旅游业直接 GDP 占 GDP 比例（SDG 8.9.1，13 国，%）', titleEn: 'Tourism direct GDP as a proportion of total GDP (SDG 8.9.1, 13 economies, %)', shortZh: '旅游业直接 GDP 占比（SDG）', shortEn: 'Tourism direct GDP share (SDG)', unitZh: '% GDP', unitEn: '% of GDP', group: 'economy',
      match: (r) => true,
      readZh: ['旅游业直接增加值占 GDP 比例，仅包括游客直接消费的住宿、交通、餐饮、文化等行业的直接增加值，不含间接带动。'], readEn: ['Tourism direct value added as a share of GDP; covers direct visitor spending sectors (accommodation, transport, food, culture), excluding indirect effects.'],
      limitsZh: ['仅“直接”口径，不含供应链与投资带动；各国旅游卫星账户编制频率低、年份不连续，部分为估算值。'], limitsEn: ['Direct effects only, excluding supply-chain and investment spillovers; Tourism Satellite Accounts are infrequent and irregular, with some estimates.'] }
  ];
  const archive = { fetchedAt: new Date().toISOString(), api: SDG_BASE, terms: 'https://data.un.org/Host.aspx?Content=UNdataUse', indicators: {} };
  const temp = [];
  for (const spec of SDG_SPECS) {
    const byKey = new Map(); const rawRows = [];
    for (const [iso3, key, , zh, en] of C16) {
      const m49 = C[iso3].m49; let page = 1;
      while (page <= 4) {
        await sleep(120);
        const url = `${SDG_BASE}?indicator=${spec.indicator}&areaCode=${m49}&pageSize=500&page=${page}`;
        const j = await fetchJson(url);
        const rows = j.data || [];
        for (const r of rows) {
          if (r.series !== spec.series || !spec.match(r) || r.value == null) continue;
          const v = Number(r.value); if (!Number.isFinite(v)) continue;
          const year = String(r.timePeriodStart);
          const pri = r.dimensions?.['Reporting Type'] === 'G' ? 2 : 1;
          if (!byKey.has(key)) byKey.set(key, { key, nameZh: zh, nameEn: en, points: new Map() });
          const existing = byKey.get(key).points.get(year);
          if (!existing || pri >= existing.pri) byKey.get(key).points.set(year, { v, pri, source: r.source || '', nature: r.attributes?.Nature || '' });
          rawRows.push({ iso: iso3, year, value: v, series: r.series, dims: r.dimensions || {}, source: r.source || '', nature: r.attributes?.Nature || '' });
        }
        if (page >= Number(j.totalPages || 1)) break; page++;
      }
    }
    const series = validSeries([...byKey.values()].map((s) => ({ key: s.key, nameZh: s.nameZh, nameEn: s.nameEn, points: [...s.points.entries()].map(([y, o]) => [y, o.v]).sort((a, b) => a[0].localeCompare(b[0])) })));
    if (!series.length) { console.log('SDG SKIP no data', spec.id); continue; }
    archive.indicators[spec.id] = rawRows;
    temp.push({ spec, series });
  }
  if (temp.length) {
    const info = writeRaw('un-sdg-2027-01-01.json', JSON.stringify(archive, null, 2) + '\n');
    for (const { spec, series } of temp) {
      const dates = series.flatMap((s) => s.points.map((p) => p[0])).sort();
      indicators.push({
        id: spec.id, sourceId: 'un-sdg', rawFile: info.rawFile, rawSha256: info.rawSha256, group: spec.group, frequency: 'annual', chartType: 'line',
        titleZh: spec.titleZh, titleEn: spec.titleEn, shortZh: spec.shortZh, shortEn: spec.shortEn, unitZh: spec.unitZh, unitEn: spec.unitEn,
        sourceZh: `United Nations Statistics Division — SDG Indicators Database（指标 ${spec.indicator} / 系列 ${spec.series}，经 SDG API 取数 2027-01-01）`,
        sourceEn: `United Nations Statistics Division — SDG Indicators Database (indicator ${spec.indicator} / series ${spec.series}, via SDG API, retrieved 2027-01-01)`,
        sourceUrl: 'https://unstats.un.org/sdgs/dataportal',
        licenseZh: 'UNdata 使用条款：UNdata 数据与元数据可免费复制、重复使用并进一步分发，须引用 UNdata 为参考来源（https://data.un.org/Host.aspx?Content=UNdataUse）；原始响应归档并记 sha256。',
        licenseEn: 'UNdata Terms of Use: data and metadata are free of charge and may be copied, duplicated and further distributed provided UNdata is cited as the reference (https://data.un.org/Host.aspx?Content=UNdataUse); raw responses archived with sha256.',
        methodZh: `联合国统计司 SDG API 指标 ${spec.indicator} 系列 ${spec.series} 原始年度值；按维度筛选（${spec.id === 'sdg-homicide-rate' ? 'Sex=BOTHSEX' : spec.id === 'sdg-women-managers' ? 'Sex=FEMALE, Age=15+' : spec.id === 'sdg-water-stress' ? 'Activity=TOTAL' : spec.id === 'sdg-food-waste-per-capita' ? 'Food Waste Sector=ALL' : '全部报告'}）；${series.length} 个有数据经济体；同一年份如有多个报告类型，优先全球监测（G）；不插值；数据范围 ${dates[0]}–${dates.at(-1)}。`,
        methodEn: `Raw annual values from UN Statistics Division SDG API indicator ${spec.indicator}, series ${spec.series}; dimension filter (${spec.id === 'sdg-homicide-rate' ? 'Sex=BOTHSEX' : spec.id === 'sdg-women-managers' ? 'Sex=FEMALE, Age=15+' : spec.id === 'sdg-water-stress' ? 'Activity=TOTAL' : spec.id === 'sdg-food-waste-per-capita' ? 'Food Waste Sector=ALL' : 'all reporting'}); ${series.length} economies with data; where multiple reporting types exist for a year, global monitoring (G) is preferred; no interpolation; coverage ${dates[0]}–${dates.at(-1)}.`,
        readZh: spec.readZh, readEn: spec.readEn, limitsZh: spec.limitsZh, limitsEn: spec.limitsEn, series, code: `${spec.indicator} / ${spec.series}`
      });
      console.log('SDG ok', spec.id, series.length, 'series', series.reduce((n, s) => n + s.points.length, 0), 'points', dates[0], '..', dates.at(-1));
    }
  }
}

// ---------- 5. FDIC BankFind failures & assistance records (US public domain; annual derived counts/sums) ----------
{
  const url = 'https://banks.data.fdic.gov/api/failures?limit=10000&fields=NAME,CERT,FAILDATE,COST,ASSET,QBFDEP,QBFASSET';
  const text = await fetchText(url); const j = JSON.parse(text); const rows = (j.data || []).map((d) => d.data);
  const rawInfo = writeRaw('fdic-bank-failures-2027-01-01.json', text);
  const byYear = new Map();
  for (const r of rows) {
    const parts = String(r.FAILDATE || '').split('/'); if (parts.length !== 3) continue; const y = parts[2]; if (!/^\d{4}$/.test(y)) continue;
    if (!byYear.has(y)) byYear.set(y, { count: 0, assets: 0, assetsN: 0 });
    const o = byYear.get(y); o.count++;
    const a = Number(r.QBFASSET ?? r.ASSET);
    if (Number.isFinite(a)) { o.assets += a; o.assetsN++; }
  }
  const years = [...byYear.keys()].sort();
  const countPts = years.map((y) => [y, byYear.get(y).count]);
  const assetPts = years.filter((y) => byYear.get(y).assetsN > 0).map((y) => [y, Math.round(byYear.get(y).assets * 1000) / 1000]);
  const lastDate = rows.map((r) => { const p = String(r.FAILDATE || '').split('/'); return p.length === 3 ? `${p[2]}-${String(p[0]).padStart(2, '0')}-${String(p[1]).padStart(2, '0')}` : ''; }).sort().at(-1);
  indicators.push({
    id: 'fdic-bank-failures', sourceId: 'fdic', rawFile: rawInfo.rawFile, rawSha256: rawInfo.rawSha256, group: 'market', frequency: 'annual', chartType: 'bar',
    titleZh: '美国联邦存款保险公司：银行倒闭与救助记录年度数量与资产（1934–2026）', titleEn: 'FDIC-insured bank failures and assistance records: annual count and assets (1934–2026)',
    shortZh: 'FDIC 银行倒闭/救助记录', shortEn: 'FDIC bank failures & assistance records', unitZh: '家/年；千美元/年', unitEn: 'institutions/yr; thousand USD/yr',
    sourceZh: 'Federal Deposit Insurance Corporation (FDIC) — BankFind Suite API, Bank Failures and Assistance Data（取数 2027-01-01）',
    sourceEn: 'Federal Deposit Insurance Corporation (FDIC) — BankFind Suite API, Bank Failures and Assistance Data (retrieved 2027-01-01)',
    sourceUrl: 'https://catalog.data.gov/dataset/bank-failures-and-assistance-data',
    licenseZh: '美国政府作品 / 公共领域（data.gov 标注 USA.gov Public Domain 1.0：可复制、发布、分发、引用与改编）；署名 FDIC。',
    licenseEn: 'U.S. Government work / public domain (data.gov labels USA.gov Public Domain 1.0: may be copied, published, distributed, cited and adapted); attribution FDIC.',
    methodZh: `由 FDIC BankFind failures API 全部 ${rows.length} 条银行倒闭与救助记录按 FAILDATE 日历年汇总：series failures-count 为当年记录数（家/年）；failed-assets-thousands-usd 为当年 QBFASSET（估计总资产，千美元）求和（仅对非空资产记录求和，不插值、不估算缺失）；最新记录日 ${lastDate}，2026 年为年内截至该日的不完整年份。`,
    methodEn: `Derived from all ${rows.length} FDIC BankFind failures & assistance records by FAILDATE calendar year: failures-count is the number of records per year; failed-assets-thousands-usd sums QBFASSET (estimated total assets, thousand USD) over non-null records with no imputation; latest record ${lastDate}; 2026 is partial-year through that date.`,
    readZh: ['1930 年代大萧条与 2008 年金融危机后银行倒闭数量激增；2010 年代后期至 2020 年代数量处于低位，但 2023 年与 2026 年仍有若干机构倒闭。', '数量与资产规模常不同步：少数大型银行倒闭可对应极高的资产总额。'],
    readEn: ['Failures surged in the 1930s and after the 2008 crisis; counts stayed low in the late 2010s–2020s, with several failures in 2023 and 2026.', 'Counts and asset totals diverge: a few large bank failures can dominate assets.'],
    limitsZh: ['该数据集包含“银行倒闭与救助交易”，记录数不等同于纯粹倒闭银行家数；QBFASSET 为估计资产（千美元），部分记录缺失；1934 年以来制度与报告口径变化大；2026 年为不完整年份；派生汇总不构成对银行体系稳健性的完整评估。'],
    limitsEn: ['The dataset covers bank failures and assistance transactions, so record counts are not pure failure counts; QBFASSET is estimated assets (thousand USD) with some missing values; definitions changed since 1934; 2026 is partial; the derived series is not a full assessment of banking-system stability.'],
    series: [{ key: 'failures-count', nameZh: '倒闭与救助记录数（家/年）', nameEn: 'Failure & assistance records (institutions/yr)', points: countPts }, { key: 'failed-assets-thousands-usd', nameZh: '涉及资产总额（千美元/年）', nameEn: 'Assets of failed/assisted institutions (thousand USD/yr)', points: assetPts }],
    code: 'FDIC BankFind failures API (annual aggregation)'
  });
  console.log('FDIC ok', years.length, 'years', years[0], '..', years.at(-1), 'records', rows.length, 'assetsN', assetPts.length, 'latest', lastDate);
}

// ---------- merge into snapshot 2027-01-01 ----------
const snapPath = path.join(ROOT, 'data', 'snapshots', DATE, 'indicators.json');
const prev = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
const newIds = new Set(indicators.map((x) => x.id));
const prevList = (prev.indicators || []).filter((x) => !newIds.has(x.id));
const merged = { ...prev, retrievedAt: new Date().toISOString(), indicators: [...prevList, ...indicators] };
fs.writeFileSync(snapPath, JSON.stringify(merged, null, 2) + '\n');
console.log(`R109 merged ${indicators.length} new indicators into ${path.relative(ROOT, snapPath)}; snapshot total ${merged.indicators.length}`);
console.log('new source counts:', Object.entries(indicators.reduce((m, x) => (m[x.sourceId] = (m[x.sourceId] || 0) + 1, m), {})).map(([k, v]) => `${k}:${v}`).join(', '));
