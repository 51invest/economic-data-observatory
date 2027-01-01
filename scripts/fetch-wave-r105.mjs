// Wave R105 (2027-01-01): expand the open-data universe.
// New sources: UNDP Human Development Report (CC BY 3.0 IGO), FAO Food Price Index (FAO Statistical DB terms, CC BY 4.0),
// UNHCR Refugee Population Statistics (CC BY 4.0).
// Existing source expansions: UN WPP 2024 (same archived raw gz), Ember yearly electricity (same archived raw CSV),
// OpenAlex (CC0), Wikimedia Pageviews (CC0).
// 只收录原始公开值；不插值、不做同比/指数/汇总派生（UNHCR/UNDP 等 API 自带官方汇总值）。
// Run: node scripts/fetch-wave-r105.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2027-01-01';
const RAW = path.join(ROOT, 'data', 'raw', DATE);
fs.mkdirSync(RAW, { recursive: true });
const UA = 'Mozilla/5.0 (51invest Data Observatory; research@51invest.com)';
const PROXY = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '';
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const curlFetch = (url) => {
  const args = ['-L', '--fail', '-s', '--compressed', '--max-time', '180', '-A', UA];
  if (PROXY) args.push('-x', PROXY);
  args.push(url);
  return execFileSync(process.platform === 'win32' ? 'curl.exe' : 'curl', args, { maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
};
async function fetchBuf(url, tries = 3) {
  if (PROXY) return curlFetch(url);
  let last;
  for (let i = 1; i <= tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: '*/*' }, signal: AbortSignal.timeout(90000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) {
      last = e;
      if (i < tries) await sleep(900 * i);
    }
  }
  try { return curlFetch(url); } catch (e) { throw new Error(`${url}: ${last?.message || e.message}`); }
}
const writeRaw = (name, buf) => {
  fs.writeFileSync(path.join(RAW, name), buf);
  return { rawFile: `data/raw/${DATE}/${name}`, rawSha256: sha256(buf) };
};
function parseCsv(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n') { row.push(cur.replace(/\r$/, '')); cur = ''; if (row.some((x) => x !== '')) rows.push(row); row = []; }
    else cur += ch;
  }
  if (cur !== '' || row.length) { row.push(cur); if (row.some((x) => x !== '')) rows.push(row); }
  return rows;
}
const base = (o) => ({
  id: o.id, group: o.group, frequency: o.frequency, chartType: o.chartType || 'line-area',
  titleZh: o.titleZh, titleEn: o.titleEn, shortZh: o.shortZh || o.titleZh, shortEn: o.shortEn || o.titleEn,
  unitZh: o.unitZh, unitEn: o.unitEn, sourceZh: o.sourceZh, sourceEn: o.sourceEn, sourceUrl: o.sourceUrl,
  licenseZh: o.licenseZh, licenseEn: o.licenseEn, methodZh: o.methodZh, methodEn: o.methodEn,
  readZh: o.readZh || [o.titleZh], readEn: o.readEn || [o.titleEn], limitsZh: o.limitsZh, limitsEn: o.limitsEn,
  series: o.series, sourceId: o.sourceId, code: o.code, rawFile: o.rawFile, rawSha256: o.rawSha256
});
const indicators = [];

// ========== 1) UN WPP 2024 expansion (same archived raw gz as 2026-12-30) ==========
{
  const fileName = 'unwpp-WPP2024_Demographic_Indicators_Medium.csv.gz';
  const filePath = path.join(ROOT, 'data', 'raw', '2026-12-30', fileName);
  const rawInfo = { rawFile: `data/raw/2026-12-30/${fileName}`, rawSha256: sha256(fs.readFileSync(filePath)) };
  const rows = parseCsv(zlib.gunzipSync(fs.readFileSync(filePath)).toString('utf8'));
  const hdr = rows[0]; const ix = (name) => hdr.indexOf(name);
  const iLoc = ix('LocID'), iTime = ix('Time');
  const locs = {
    '900': ['world', '世界', 'World'], '156': ['chn', '中国', 'China'], '356': ['ind', '印度', 'India'],
    '840': ['usa', '美国', 'United States'], '360': ['idn', '印度尼西亚', 'Indonesia'], '392': ['jpn', '日本', 'Japan'],
    '566': ['nga', '尼日利亚', 'Nigeria'], '276': ['deu', '德国', 'Germany'], '76': ['bra', '巴西', 'Brazil'], '826': ['gbr', '英国', 'United Kingdom']
  };
  const defs = [
    { id: 'unwpp-fertility-rate', col: 'TFR', zh: '总和生育率：1950–2100（联合国中位情景，每名妇女生育数）', en: 'Total fertility rate, 1950–2100 (UN medium variant, births per woman)', shortZh: '总和生育率', shortEn: 'Total fertility rate', unitZh: '每名妇女生育数', unitEn: 'births per woman', digits: 2, code: 'UN WPP 2024 / TFR', methodZh: 'WPP 2024 年度总和生育率（TFR，每名妇女生育子女数）原始值，1950–2023 为估计、2024–2100 为中位情景预测；保留 2 位小数，不插值。', methodEn: 'WPP 2024 annual total fertility rate (births per woman), 1950–2023 estimates and 2024–2100 medium-variant projections; 2 decimals, no interpolation.', readZh: ['总和生育率 2.1 左右通常被视为更替水平；把它与年龄结构、人口总量、寿命和教育年限并读，观察人口转型的时间差。'], readEn: ['A total fertility rate near 2.1 is often treated as replacement level; read alongside age structure, total population, life expectancy and schooling to see the timing of the demographic transition.'], limitsZh: ['2024 年起为联合国中位情景预测，不是事实；受生育、死亡与迁移假设及历史修订影响；全国口径的统一不代表地区差异。'], limitsEn: ['From 2024 values are UN medium-variant projections, not facts; sensitive to fertility, mortality, migration assumptions and revisions; national averages hide subnational variation.'] },
    { id: 'unwpp-life-expectancy', col: 'LEx', zh: '出生时预期寿命：1950–2100（联合国中位情景，岁）', en: 'Life expectancy at birth, 1950–2100 (UN medium variant, years)', shortZh: '预期寿命', shortEn: 'Life expectancy', unitZh: '岁', unitEn: 'years', digits: 2, code: 'UN WPP 2024 / LEx', methodZh: 'WPP 2024 年度出生时预期寿命（两性合计 LEx，岁）原始值，1950–2023 为估计、2024–2100 为中位情景预测；保留 2 位小数。', methodEn: 'WPP 2024 annual life expectancy at birth (both sexes, LEx, years); 1950–2023 estimates and 2024–2100 medium-variant projections; 2 decimals.', readZh: ['把预期寿命与总和生育率、年龄中位数一起看，可以分辨“寿命延长 + 低生育”的老龄化路径；与 UNDP HDI 的寿命分项可比。'], readEn: ['Read with fertility and median age to identify ageing paths driven by longer lives and low fertility; comparable with the life-expectancy component of UNDP HDI.'], limitsZh: ['2024 年起为预测值；寿命是时期指标，不等于个人预期寿命；疫情、战争与医疗变化可令实际值偏离预测。'], limitsEn: ['Post-2023 is projected; period life expectancy is not an individual forecast; pandemics, wars and health shifts can deviate from projections.'] },
    { id: 'unwpp-infant-mortality', col: 'IMR', zh: '婴儿死亡率：1950–2100（联合国中位情景，每千名活产婴儿）', en: 'Infant mortality rate, 1950–2100 (UN medium variant, per 1,000 live births)', shortZh: '婴儿死亡率', shortEn: 'Infant mortality', unitZh: '每千名活产婴儿死亡数', unitEn: 'deaths per 1,000 live births', digits: 2, code: 'UN WPP 2024 / IMR', methodZh: 'WPP 2024 年度婴儿死亡率（IMR，每千名活产婴儿 1 岁前死亡数）原始值，1950–2023 为估计、2024–2100 为中位情景预测；保留 2 位小数。', methodEn: 'WPP 2024 annual infant mortality rate (IMR, deaths under age 1 per 1,000 live births); 1950–2023 estimates and 2024–2100 medium-variant projections; 2 decimals.', readZh: ['婴儿死亡率对公共卫生、营养、清洁水源与医疗可及性高度敏感，是发展水平的早期晴雨表。'], readEn: ['Infant mortality is highly sensitive to public health, nutrition, clean water and health-care access—an early barometer of development.'], limitsZh: ['2024 年起为预测值；部分低收入国家基础数据依赖模型与调查估计；定义与登记完整性差异可能造成比较偏差。'], limitsEn: ['Post-2023 projected; some low-income countries rely on models/surveys; registration completeness and definition differences affect comparability.'] },
    { id: 'unwpp-net-migration', col: 'NetMigrations', zh: '净迁移人数：1950–2100（联合国中位情景，千人）', en: 'Net migration, 1950–2100 (UN medium variant, thousands)', shortZh: '净迁移人数', shortEn: 'Net migration', unitZh: '千人', unitEn: 'thousands of persons', digits: 1, code: 'UN WPP 2024 / NetMigrations', methodZh: 'WPP 2024 年度净迁移人数（NetMigrations，千人；正值为净迁入、负值为净迁出）原始值，1950–2023 为估计、2024–2100 为中位情景预测；保留 1 位小数。', methodEn: 'WPP 2024 annual net migration (NetMigrations, thousands; positive = net inflow, negative = net outflow); 1950–2023 estimates and 2024–2100 medium-variant projections; 1 decimal.', readZh: ['净迁移可以主导劳动力供给、年龄结构和人口总量；与生育率、预期寿命并读，解释“人口增长靠自然增长还是靠迁入”。'], readEn: ['Net migration can dominate labour supply, age structure and population totals; read with fertility and life expectancy to separate natural growth from migration.'], limitsZh: ['迁移估计是最薄弱的人口分量之一，国界口径、难民归类与年度波动使数据不确定性大；2024 年后为情景假设。'], limitsEn: ['Migration is one of the weakest demographic components; border definitions, refugee classification and year-to-year swings create large uncertainty; post-2023 is an assumption.'] }
  ];
  for (const d of defs) {
    const colIdx = ix(d.col);
    if (colIdx < 0) throw new Error(`WPP missing column ${d.col}`);
    const series = Object.values(locs).map(([key, zh, en]) => ({ key, nameZh: zh, nameEn: en, points: [] }));
    const byKey = new Map(Object.values(locs).map(([key]) => [key, []]));
    for (const r of rows.slice(1)) {
      const loc = locs[r[iLoc]]; if (!loc) continue;
      const yr = String(r[iTime]); if (!/^\d{4}$/.test(yr)) continue;
      if (yr > '2100') continue;
      const v = Number(r[colIdx]); if (!Number.isFinite(v)) continue;
      byKey.get(loc[0]).push([yr, round(v, d.digits)]);
    }
    for (const s of series) { s.points = byKey.get(s.key).sort((a, b) => a[0].localeCompare(b[0])); if (s.points.length < 100) throw new Error(`${d.id} short series ${s.key}`); }
    console.log(`WPP ${d.id}: ${series.length} series, ${series[0].points[0][0]}–${series[0].points.at(-1)[0]}`);
    indicators.push(base({
      id: d.id, group: 'society', frequency: 'annual', chartType: 'line-area', titleZh: d.zh, titleEn: d.en, shortZh: d.shortZh, shortEn: d.shortEn,
      unitZh: d.unitZh, unitEn: d.unitEn, sourceId: 'unwpp', code: d.code,
      sourceZh: 'United Nations, Department of Economic and Social Affairs, Population Division — World Population Prospects 2024, Medium variant (CC BY 3.0 IGO)',
      sourceEn: 'United Nations, Department of Economic and Social Affairs, Population Division — World Population Prospects 2024, Medium variant (CC BY 3.0 IGO)',
      sourceUrl: 'https://population.un.org/wpp/',
      licenseZh: 'CC BY 3.0 IGO（署名 United Nations, DESA, Population Division, World Population Prospects 2024）',
      licenseEn: 'CC BY 3.0 IGO (attribution United Nations, DESA, Population Division, World Population Prospects 2024)',
      methodZh: d.methodZh, methodEn: d.methodEn, readZh: d.readZh, readEn: d.readEn, limitsZh: d.limitsZh, limitsEn: d.limitsEn,
      series, ...rawInfo
    }));
  }
}

// ========== 2) Ember expansion (same archived raw CSV as 2026-12-30) ==========
{
  const rawName = 'ember-yearly-electricity-2026.csv';
  const rawPath = path.join(ROOT, 'data', 'raw', '2026-12-30', rawName);
  const rawInfo = { rawFile: `data/raw/2026-12-30/${rawName}`, rawSha256: sha256(fs.readFileSync(rawPath)) };
  const rows = parseCsv(fs.readFileSync(rawPath, 'utf8'));
  const head = rows[0]; const col = (name) => { const i = head.indexOf(name); if (i < 0) throw new Error(`Ember CSV missing column ${name}`); return i; };
  const C = { area: col('Area'), year: col('Year'), source: col('Electricity source'), cap: col('Capacity (GW)'), emis: col('Emissions (MtCO2e)') };
  const byKey = new Map();
  for (const r of rows.slice(1)) { if (r.length < head.length - 2) continue; byKey.set(`${r[C.area]}|${r[C.source]}|${r[C.year]}`, r); }
  const num = (v) => { if (v === '' || v === null || v === undefined) return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
  const AREAS = { world: ['World', '世界'], china: ['China', '中国'], usa: ['United States', '美国'], eu: ['EU', '欧盟'], india: ['India', '印度'] };
  const build = (areaKeys, cats, colIdx) => {
    const series = [];
    for (const ak of areaKeys) {
      const [area, areaZh] = AREAS[ak];
      for (const [cat, catZh] of cats) {
        const points = [];
        for (let y = 2000; y <= 2025; y++) { const r = byKey.get(`${area}|${cat}|${y}`); if (!r) continue; const v = num(r[colIdx]); if (v === null) continue; points.push([String(y), round(v, 3)]); }
        if (!points.length) continue;
        const key = `${ak}-${cat.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
        series.push({ key, nameZh: `${areaZh} · ${catZh}`, nameEn: `${area} · ${cat}`, points });
      }
    }
    return series;
  };
  const capSeries = build(['world', 'china', 'usa', 'eu'], [['Total generation', '总装机'], ['Solar', '太阳能'], ['Wind', '风能'], ['Hydro', '水电'], ['Nuclear', '核能'], ['Coal', '煤炭'], ['Gas', '天然气']], C.cap);
  const emisSeries = build(['world', 'china', 'usa', 'eu', 'india'], [['Total generation', '全部发电'], ['Clean', '清洁能源'], ['Fossil', '化石燃料']], C.emis);
  if (capSeries.length < 20 || emisSeries.length < 10) throw new Error('Ember new series too few');
  console.log(`Ember capacity ${capSeries.length} series; emissions ${emisSeries.length} series`);
  const common = {
    group: 'economy', frequency: 'annual', chartType: 'line-area', sourceId: 'ember-electricity',
    sourceZh: 'Ember — Yearly Electricity Data（2026 年发布版；通过 Ember 公开 CSV 下载端点获取）',
    sourceEn: 'Ember — Yearly Electricity Data (2026 release; public CSV download)',
    sourceUrl: 'https://ember-energy.org/data/yearly-electricity-data/',
    licenseZh: 'CC BY 4.0（署名 Ember，如“Yearly electricity data, Ember”；可复制、再分发与改编，无额外限制）',
    licenseEn: 'CC BY 4.0 (attribution Ember, e.g. “Yearly electricity data, Ember”; copy, redistribute and adapt without additional restrictions)',
    ...rawInfo
  };
  indicators.push(base({
    ...common, id: 'ember-power-capacity', titleZh: '电力装机容量：总量与主要电源（世界/中国/美国/欧盟，2000–2025，GW）', titleEn: 'Power generation capacity: total and key sources (World / China / US / EU, 2000–2025, GW)',
    shortZh: '电力装机容量', shortEn: 'Power capacity', unitZh: 'GW（吉瓦）', unitEn: 'GW', code: 'Ember/Yearly electricity data/Capacity (GW)',
    methodZh: '从 Ember 2026 年发布版年度 CSV 筛选 Area ∈ {World, China, United States, EU}、Year 2000–2025、Electricity source ∈ {Total generation, Solar, Wind, Hydro, Nuclear, Coal, Gas} 的 Capacity (GW) 原始值；不插值、不换算。',
    methodEn: 'Filtered the Ember 2026 yearly CSV to Area ∈ {World, China, United States, EU}, years 2000–2025 and Electricity source ∈ {Total generation, Solar, Wind, Hydro, Nuclear, Coal, Gas}; Capacity (GW) raw values, no interpolation or conversion.',
    readZh: ['装机容量看“建了多少”，与发电量（另一条 Ember 指标）并读可看利用率与扩张节奏；风光装机增长与煤电装机是否仍扩张，是能源转型的关键对照。'],
    readEn: ['Capacity shows what has been built; pair with Ember generation to see utilisation and build-out pace. Whether wind/solar additions coincide with continued coal capacity growth is a key transition test.'],
    limitsZh: ['Capacity 为年末名义装机，不含容量因子与可用率；世界/欧盟为汇总区域；部分年份与来源为估算或修订值；Ember 数据 CC BY 4.0，须署名 Ember。'],
    limitsEn: ['Capacity is year-end nameplate, not capacity factor or availability; World/EU are aggregate regions; some values are estimates or revised; Ember data are CC BY 4.0 with attribution.'],
    series: capSeries
  }));
  indicators.push(base({
    ...common, id: 'ember-power-emissions', titleZh: '电力部门排放量：总量、清洁与化石燃料（世界/中国/美国/欧盟/印度，2000–2025，MtCO2e）', titleEn: 'Power-sector emissions: total, clean and fossil (World / China / US / EU / India, 2000–2025, MtCO2e)',
    shortZh: '电力部门排放量', shortEn: 'Power-sector emissions', unitZh: '百万吨 CO2e（MtCO2e）', unitEn: 'MtCO2e', code: 'Ember/Yearly electricity data/Emissions (MtCO2e)',
    methodZh: '从 Ember 2026 年发布版年度 CSV 筛选 Area ∈ {World, China, United States, EU, India}、Year 2000–2025、Electricity source ∈ {Total generation, Clean, Fossil} 的 Emissions (MtCO2e) 原始值；不插值、不换算。',
    methodEn: 'Filtered the Ember 2026 yearly CSV to Area ∈ {World, China, United States, EU, India}, years 2000–2025 and Electricity source ∈ {Total generation, Clean, Fossil}; Emissions (MtCO2e) raw values, no interpolation or conversion.',
    readZh: ['把绝对排放量与发电量、装机容量并读：清洁占比上升不必然意味着排放下降，关键看化石燃料绝对排放是否见顶。'],
    readEn: ['Read absolute emissions alongside generation and capacity: a rising clean share does not guarantee falling emissions unless absolute fossil emissions peak.'],
    limitsZh: ['仅计发电环节直接 CO2e，不含生命周期、甲烷与上游排放；Clean = 可再生能源 + 核能，Fossil = 化石燃料合计；世界/欧盟为区域汇总；2025 为最新年度估计且会修订；Ember 数据 CC BY 4.0。'],
    limitsEn: ['Direct power-generation CO2e only; excludes lifecycle, methane and upstream emissions; Clean = renewables + nuclear, Fossil = fossil fuels; World/EU aggregates; 2025 is latest-year estimate subject to revision; CC BY 4.0.'],
    series: emisSeries
  }));
}

// ========== 3) UNDP Human Development Report 2026 — composite indices time series ==========
{
  const fileName = 'undp-hdr-composite-indices-time-series.csv';
  const url = 'https://hdr.undp.org/sites/default/files/2026_HDR/HDR26_Composite_indices_complete_time_series.csv';
  let buf;
  const rawPath = path.join(RAW, fileName);
  if (fs.existsSync(rawPath) && fs.statSync(rawPath).size > 500000) buf = fs.readFileSync(rawPath);
  else { buf = await fetchBuf(url); fs.writeFileSync(rawPath, buf); }
  const rawInfo = { rawFile: `data/raw/${DATE}/${fileName}`, rawSha256: sha256(buf) };
  const rows = parseCsv(buf.toString('utf8'));
  const hdr = rows[0];
  const isos = { CHN: ['chn', '中国', 'China'], USA: ['usa', '美国', 'United States'], IND: ['ind', '印度', 'India'], JPN: ['jpn', '日本', 'Japan'], DEU: ['deu', '德国', 'Germany'], FRA: ['fra', '法国', 'France'], GBR: ['gbr', '英国', 'United Kingdom'], BRA: ['bra', '巴西', 'Brazil'], RUS: ['rus', '俄罗斯', 'Russia'], IDN: ['idn', '印度尼西亚', 'Indonesia'], NGA: ['nga', '尼日利亚', 'Nigeria'], ZAF: ['zaf', '南非', 'South Africa'], KOR: ['kor', '韩国', 'South Korea'] };
  const rowByIso = new Map(rows.slice(1).map((r) => [r[0], r]));
  const defs = [
    { id: 'undp-hdi', prefix: 'hdi', zh: '人类发展指数 HDI（13 国，1990–2025）', en: 'Human Development Index (HDI, 13 countries, 1990–2025)', shortZh: '人类发展指数 HDI', shortEn: 'HDI', unitZh: '指数（0–1）', unitEn: 'index (0–1)', digits: 3, code: 'UNDP HDR 2026 / hdi', methodZh: 'HDR 2026 Composite indices complete time series CSV 的 hdi_YYYY 列（1990–2025，13 个经济体）原始值；保留 3 位小数，不插值、不再合成。', methodEn: 'hdi_YYYY columns (1990–2025, 13 economies) from the HDR 2026 composite-indices complete time series CSV; 3 decimals, no interpolation or further aggregation.', readZh: ['HDI 把预期寿命、教育（预期/平均受教育年限）与人均 GNI 合成为一个 0–1 指数；0.8 以上通常归为“高/极高人类发展”。可与 WPP 人口、UNDP 分项和世界银行收入指标对照。'], readEn: ['HDI combines life expectancy, education (expected/mean years) and GNI per capita into a 0–1 index; above 0.8 is usually high/very high human development. Compare with WPP demographics, the components and World Bank income metrics.'], limitsZh: ['HDI 是 UNDP 的合成指数，权重与截断方法由 UNDP 设定；只看均值看不到国内分布（可用 IHDI）；2025 年值仍会随修订更新；不含世界汇总行。'], limitsEn: ['HDI is UNDP’s composite with its own weights and cap/floor; averages hide within-country inequality (see IHDI); 2025 values remain subject to revision; no World aggregate row.'] },
    { id: 'undp-life-expectancy', prefix: 'le', zh: '出生时预期寿命（UNDP HDR，13 国，1990–2025）', en: 'Life expectancy at birth (UNDP HDR, 13 countries, 1990–2025)', shortZh: '出生时预期寿命', shortEn: 'Life expectancy', unitZh: '岁', unitEn: 'years', digits: 2, code: 'UNDP HDR 2026 / le', methodZh: 'HDR 2026 CSV 的 le_YYYY 列（出生时预期寿命，岁，1990–2025，13 个经济体）原始值；保留 2 位小数。', methodEn: 'le_YYYY columns (life expectancy at birth, years, 1990–2025, 13 economies) from HDR 2026 CSV; 2 decimals.', readZh: ['与 WPP 的预期寿命同主题但口径/版本不同，可互相对照；与其他 UNDP 分项一起看 HDI 的来源。'], readEn: ['Same theme as WPP life expectancy but a different source/version—cross-check; read with other UNDP components to see what drives HDI.'], limitsZh: ['时期指标，不代表个体寿命；各版本历史值会修订；国家平均值忽略地区与群体差异。'], limitsEn: ['Period indicator, not an individual forecast; historical values revise across editions; national averages hide regional and group gaps.'] },
    { id: 'undp-expected-schooling', prefix: 'eys', zh: '预期受教育年限（UNDP HDR，13 国，1990–2025）', en: 'Expected years of schooling (UNDP HDR, 13 countries, 1990–2025)', shortZh: '预期受教育年限', shortEn: 'Expected years of schooling', unitZh: '年', unitEn: 'years', digits: 2, code: 'UNDP HDR 2026 / eys', methodZh: 'HDR 2026 CSV 的 eys_YYYY 列（预期受教育年限，岁，1990–2025，13 个经济体）原始值；保留 2 位小数。', methodEn: 'eys_YYYY columns (expected years of schooling, 1990–2025, 13 economies) from HDR 2026 CSV; 2 decimals.', readZh: ['一个今天入学的孩子预计会接受多少年教育；反映教育体系容量与升学率，而不是实际完成度（后者看平均受教育年限）。'], readEn: ['Expected years a child entering school today would receive; captures system capacity and progression rather than completed attainment (see mean years).'], limitsZh: ['基于当前入学率与升学模式的静态推算，不是预测；受学制、复读与统计口径影响；高值可能伴随质量与就业错配。'], limitsEn: ['A mechanical projection of current enrolment/grade patterns, not a forecast; affected by school-system structure, repetition and definitions; high years can coexist with quality mismatch.'] },
    { id: 'undp-mean-schooling', prefix: 'mys', zh: '平均受教育年限（UNDP HDR，13 国，1990–2025）', en: 'Mean years of schooling (UNDP HDR, 13 countries, 1990–2025)', shortZh: '平均受教育年限', shortEn: 'Mean years of schooling', unitZh: '年', unitEn: 'years', digits: 2, code: 'UNDP HDR 2026 / mys', methodZh: 'HDR 2026 CSV 的 mys_YYYY 列（25 岁及以上人口平均受教育年限，1990–2025，13 个经济体）原始值；保留 2 位小数。', methodEn: 'mys_YYYY columns (mean years of schooling, population 25+, 1990–2025, 13 economies) from HDR 2026 CSV; 2 decimals.', readZh: ['平均受教育年限是过去教育投资的存量，变化慢；与预期受教育年限的差可看教育体系的“存量-流量”差距。'], readEn: ['Mean years of schooling is the slow-moving stock of past education investment; compare with expected years to see the stock-versus-flow gap.'], limitsZh: ['按学历折算年限，不衡量学习质量与技能；老龄化与死亡率变化会影响 25+ 人口的平均值；部分国家依赖调查估计。'], limitsEn: ['Converts qualifications into years and does not measure learning quality/skills; ageing and mortality affect the 25+ average; some countries rely on survey estimates.'] },
    { id: 'undp-gni-per-capita', prefix: 'gnipc', zh: '人均国民总收入：2017 PPP 美元（UNDP HDR，13 国，1990–2025）', en: 'GNI per capita, 2017 PPP $ (UNDP HDR, 13 countries, 1990–2025)', shortZh: '人均国民总收入', shortEn: 'GNI per capita', unitZh: '2017 PPP 美元', unitEn: '2017 PPP $', digits: 0, code: 'UNDP HDR 2026 / gnipc', methodZh: 'HDR 2026 CSV 的 gnipc_YYYY 列（人均国民总收入，2017 年购买力平价美元，1990–2025，13 个经济体）原始值；按整数四舍五入，不换算汇率。', methodEn: 'gnipc_YYYY columns (GNI per capita, 2017 PPP $, 1990–2025, 13 economies) from HDR 2026 CSV; rounded to integers, no exchange-rate conversion.', readZh: ['PPP 调整后的人均收入用于比较实际生活水平；它与寿命、教育的组合构成 HDI，但人均收入本身不反映分配。'], readEn: ['PPP-adjusted income per person compares living standards across countries; combines with health and education in HDI, but says nothing about distribution.'], limitsZh: ['PPP 换算与国民总收入口径存在测量误差，修订频繁；人均值掩盖收入分化；美元为 2017 年价格。'], limitsEn: ['PPP conversions and GNI measurement carry errors and frequent revisions; per-capita values hide inequality; dollars are 2017 prices.'] }
  ];
  for (const d of defs) {
    const series = [];
    for (const [iso, [key, zh, en]] of Object.entries(isos)) {
      const r = rowByIso.get(iso); if (!r) throw new Error(`UNDP missing ${iso}`);
      const points = [];
      for (let y = 1990; y <= 2025; y++) {
        const idx = hdr.indexOf(`${d.prefix}_${y}`); if (idx < 0) continue;
        const v = Number(r[idx]); if (r[idx] === '' || !Number.isFinite(v)) continue;
        points.push([String(y), round(v, d.digits)]);
      }
      if (points.length < 20) throw new Error(`${d.id} short ${key}: ${points.length}`);
      series.push({ key, nameZh: zh, nameEn: en, points });
    }
    console.log(`UNDP ${d.id}: ${series.length} series, ${series[0].points[0][0]}–${series[0].points.at(-1)[0]}`);
    indicators.push(base({
      id: d.id, group: 'society', frequency: 'annual', chartType: 'line-area', titleZh: d.zh, titleEn: d.en, shortZh: d.shortZh, shortEn: d.shortEn,
      unitZh: d.unitZh, unitEn: d.unitEn, sourceId: 'undp-hdr', code: d.code,
      sourceZh: 'United Nations Development Programme (UNDP) — Human Development Report 2026, Composite indices complete time series (CC BY 3.0 IGO)',
      sourceEn: 'United Nations Development Programme (UNDP) — Human Development Report 2026, Composite indices complete time series (CC BY 3.0 IGO)',
      sourceUrl: 'https://hdr.undp.org/data-center/documentation-and-downloads',
      licenseZh: 'CC BY 3.0 IGO（UNDP Human Development Report；可复制、再分发与改编，须署名 UNDP 并注明是否修改）',
      licenseEn: 'CC BY 3.0 IGO (UNDP Human Development Report; copy, redistribute and adapt with UNDP attribution and a modification notice)',
      methodZh: d.methodZh, methodEn: d.methodEn, readZh: d.readZh, readEn: d.readEn, limitsZh: d.limitsZh, limitsEn: d.limitsEn,
      series, ...rawInfo
    }));
  }
}

// ========== 4) FAO Food Price Index ==========
{
  const fileName = 'fao-food-price-index-monthly.csv';
  const url = 'https://www.fao.org/media/docs/worldfoodsituationlibraries/wfs-library/food_price_indices_data.csv?sfvrsn=523ebd2a_86&download=true';
  const rawPath = path.join(RAW, fileName);
  let buf;
  if (fs.existsSync(rawPath) && fs.statSync(rawPath).size > 10000) buf = fs.readFileSync(rawPath);
  else { buf = await fetchBuf(url); fs.writeFileSync(rawPath, buf); }
  const rawInfo = { rawFile: `data/raw/${DATE}/${fileName}`, rawSha256: sha256(buf) };
  const rows = parseCsv(buf.toString('utf8'));
  const hIdx = rows.findIndex((r) => r[0] === 'Date');
  if (hIdx < 0) throw new Error('FAO FPI header not found');
  const head = rows[hIdx];
  const cols = [['food-price-index', '食品价格指数', 'Food Price Index'], ['meat', '肉类', 'Meat'], ['dairy', '乳制品', 'Dairy'], ['cereals', '谷物', 'Cereals'], ['oils', '植物油', 'Oils'], ['sugar', '糖', 'Sugar']];
  const series = cols.map(([key, zh, en]) => ({ key, nameZh: zh, nameEn: en, points: [] }));
  for (const r of rows.slice(hIdx + 1)) {
    if (!/^\d{4}-\d{2}$/.test(r[0] || '')) continue;
    cols.forEach(([key], i) => { const v = Number(r[i + 1]); if (r[i + 1] !== '' && Number.isFinite(v)) series[i].points.push([r[0], round(v, 2)]); });
  }
  for (const s of series) { if (s.points.length < 400) throw new Error(`FAO FPI short ${s.key}`); }
  console.log(`FAO FPI: ${series.length} series, ${series[0].points[0][0]}–${series[0].points.at(-1)[0]} (${series[0].points.length} months)`);
  indicators.push(base({
    id: 'fao-food-price-index', group: 'real', frequency: 'monthly', chartType: 'line-area',
    titleZh: 'FAO 食品价格指数：总指数与五大分项（月度，1990-01–2026-11，2014–2016=100）', titleEn: 'FAO Food Price Index: headline and five sub-indices (monthly, 1990-01–2026-11, 2014–2016=100)',
    shortZh: 'FAO 食品价格指数', shortEn: 'FAO Food Price Index', unitZh: '指数点（2014–2016=100）', unitEn: 'index points (2014–2016=100)',
    sourceId: 'fao-fpi', code: 'FAO/FPI monthly CSV',
    sourceZh: 'Food and Agriculture Organization of the United Nations (FAO) — FAO Food Price Index (月度名义价格指数，2014–2016=100)',
    sourceEn: 'Food and Agriculture Organization of the United Nations (FAO) — FAO Food Price Index (monthly nominal index, 2014–2016=100)',
    sourceUrl: 'https://www.fao.org/worldfoodsituation/foodpricesindex/en/',
    licenseZh: 'FAO 统计数据库使用条款（自 2024-07-01 起默认 CC BY 4.0）：可复制、分发与改编，须署名 FAO 并注明是否修改；FAO 网站其他非统计内容另有非商业条款，不适用本数据。',
    licenseEn: 'FAO Statistical Databases Terms of Use (CC BY 4.0 by default since 2024-07-01): copy, distribute and adapt with FAO attribution and modification notice; other non-statistical FAO site content has separate non-commercial terms and does not apply here.',
    methodZh: '从 FAO 官方食品价格指数月度 CSV（food_price_indices_data.csv）读取 Date 与六个指数列：食品价格指数、肉类、乳制品、谷物、植物油、糖；1990-01 至 2026-11 原始月度值，保留 2 位小数，不插值、不做通胀平减。',
    methodEn: 'Read Date and six index columns (Food Price Index, Meat, Dairy, Cereals, Oils, Sugar) from the official FAO monthly CSV; raw monthly values 1990-01 to 2026-11, 2 decimals, no interpolation or deflation.',
    readZh: ['食品价格指数衡量一篮子国际交易食品的名义价格（2014–2016=100），高于 100 即高于基期；分项可分辨是谷物、植物油还是糖/肉驱动。', '可与 FAO 谷物产量、World Bank Pink Sheet、CPI 与全球饥饿/人口数据并读，追踪食品通胀对发展中国家的传导。'],
    readEn: ['The index tracks nominal international food prices (2014–2016=100); above 100 means above the base period, and sub-indices show whether cereals, oils, sugar or meat drive moves.', 'Pair with FAOSTAT crop production, World Bank Pink Sheet, CPI and food-security/population data to trace food inflation into developing economies.'],
    limitsZh: ['名义指数，未扣通胀；基于国际进出口报价与贸易权重，不等于任何国家的国内零售食品价格；指数权重与基准期由 FAO 设定；最新月份为初步估计并会修订；2026-11 为获取时最新完整月。'],
    limitsEn: ['Nominal index, not inflation-adjusted; based on international quotations and trade weights, not domestic retail prices; weights/base period are FAO-set; latest months are provisional and revised; 2026-11 is the latest full month at retrieval.'],
    series, ...rawInfo
  }));
}

// ========== 5) UNHCR Refugee Population Statistics ==========
{
  const licenseZh = 'CC BY 4.0（UNHCR Refugee Population Statistics Database；须署名 UNHCR 并注明是否修改；不得暗示 UNHCR 认可；经 API 获取的汇总口径以 UNHCR 数据门户为准）';
  const licenseEn = 'CC BY 4.0 (UNHCR Refugee Population Statistics Database; attribute UNHCR and indicate changes; do not imply UNHCR endorsement; aggregates follow the UNHCR Refugee Data Portal)';
  const sourceZh = 'United Nations High Commissioner for Refugees (UNHCR) — Refugee Population Statistics Database (population API v1)';
  const sourceEn = 'United Nations High Commissioner for Refugees (UNHCR) — Refugee Population Statistics Database (population API v1)';
  const getUnhcr = async (qs, fileName) => {
    const url = `https://api.unhcr.org/population/v1/population/?${qs}`;
    const buf = await fetchBuf(url);
    fs.writeFileSync(path.join(RAW, fileName), buf);
    const json = JSON.parse(buf.toString('utf8'));
    return { json, rawInfo: { rawFile: `data/raw/${DATE}/${fileName}`, rawSha256: sha256(buf) } };
  };
  const numOrNull = (v) => { if (v === null || v === undefined || v === '-' || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
  // 5a) World totals by year (UNHCR official aggregate; no country filter)
  {
    const { json, rawInfo } = await getUnhcr('yearFrom=1951&yearTo=2025&limit=200', 'unhcr-world.json');
    const items = json.items || [];
    if (items.length < 60) throw new Error(`UNHCR world items too few: ${items.length}`);
    const fields = [['refugees', 'refugees', '难民（UNHCR 授权）', 'Refugees under UNHCR mandate'], ['asylum-seekers', 'asylum_seekers', '寻求庇护者', 'Asylum-seekers'], ['idps', 'idps', '境内流离失所者', 'IDPs of concern'], ['stateless', 'stateless', '无国籍者', 'Stateless persons']];
    const series = fields.map(([key, field, zh, en]) => ({ key, nameZh: zh, nameEn: en, points: items.map((it) => [String(it.year), numOrNull(it[field])]).filter((p) => p[1] !== null).sort((a, b) => a[0].localeCompare(b[0])) }));
    if (series.some((s) => s.points.length < 60)) throw new Error('UNHCR world series too short');
    console.log(`UNHCR world: ${series.length} series, ${series[0].points[0][0]}–${series[0].points.at(-1)[0]}`);
    indicators.push(base({
      id: 'unhcr-forced-displacement-world', group: 'society', frequency: 'annual', chartType: 'line-area',
      titleZh: '全球被迫流离失所：难民、寻求庇护者、境内流离失所者与无国籍者（1951–2025，人）', titleEn: 'Forcibly displaced worldwide: refugees, asylum-seekers, IDPs and stateless persons (1951–2025, persons)',
      shortZh: '全球被迫流离失所', shortEn: 'Forcibly displaced worldwide', unitZh: '人', unitEn: 'persons',
      sourceId: 'unhcr', code: 'UNHCR/population/v1/population (world total)',
      sourceZh, sourceEn, sourceUrl: 'https://www.unhcr.org/refugee-statistics/', licenseZh, licenseEn,
      methodZh: 'UNHCR population API v1 无国家过滤的年度全球汇总（yearFrom=1951&yearTo=2025），取 refugees、asylum_seekers、idps、stateless 原始字段；按年份升序，缺失值剔除，不插值、不再计算占比。',
      methodEn: 'UNHCR population API v1 annual global totals with no country filter (yearFrom=1951&yearTo=2025), raw fields refugees, asylum_seekers, idps, stateless; sorted by year, missing values dropped, no interpolation or shares.',
      readZh: ['把“流离失所”拆成难民、寻求庇护者、境内流离失所者与无国籍者四条线：境内流离失所者通常最大且波动最快；2010 年代后全球总量明显抬升。', '可与武装冲突/灾害（USGS、FEMA）、人口（UN WPP）、人均收入与食品价格等并读，理解人口迁移的推力。'],
      readEn: ['Split displacement into refugees, asylum-seekers, IDPs and stateless persons: IDPs are usually the largest and fastest-moving group, and the global total rose markedly after the 2010s.', 'Pair with disaster data (USGS, FEMA), population (UN WPP), income and food prices to study push factors.'],
      limitsZh: ['年度数据，UNHCR 在每年 6 月发布上一整年数据、12 月发布当年中期数据，历史值会修订；IDP 部分来自 IDMC 伙伴估计；部分国家数据缺失或不报告；全球总计为 API 的官方汇总口径，不是各国简单相加。'],
      limitsEn: ['Annual series: UNHCR publishes end-year data in June and mid-year data in December; history is revised; IDP figures include partner (IDMC) estimates; some countries missing or non-reporting; global totals are the official API aggregate, not our sum.'],
      series, ...rawInfo
    }));
  }
  // 5b) Refugees hosted by 10 asylum countries
  {
    const hosts = [['USA', 'usa', '美国', 'United States'], ['GFR', 'deu', '德国', 'Germany'], ['FRA', 'fra', '法国', 'France'], ['GBR', 'gbr', '英国', 'United Kingdom'], ['TUR', 'tur', '土耳其', 'Türkiye'], ['PAK', 'pak', '巴基斯坦', 'Pakistan'], ['IRN', 'irn', '伊朗', 'Iran'], ['UGA', 'uga', '乌干达', 'Uganda'], ['BGD', 'bgd', '孟加拉国', 'Bangladesh'], ['KEN', 'ken', '肯尼亚', 'Kenya']];
    const { json, rawInfo } = await getUnhcr(`yearFrom=2000&yearTo=2025&coa=${hosts.map((h) => h[0]).join(',')}&limit=300`, 'unhcr-refugees-hosted.json');
    const items = json.items || [];
    const by = new Map();
    for (const h of hosts) by.set(h[0], { key: h[1], nameZh: h[2], nameEn: h[3], points: [] });
    for (const it of items) {
      const code = String(it.coa || it.coa_iso || '').toUpperCase();
      const bucket = by.get(code); if (!bucket) continue;
      const v = numOrNull(it.refugees); if (v === null) continue;
      bucket.points.push([String(it.year), v]);
    }
    for (const s of by.values()) s.points.sort((a, b) => a[0].localeCompare(b[0]));
    const series = [...by.values()];
    if (series.some((s) => s.points.length < 10)) console.log('UNHCR host series short:', series.filter((s) => s.points.length < 10).map((s) => s.key + ':' + s.points.length));
    const kept = series.filter((s) => s.points.length >= 10);
    if (kept.length < 8) throw new Error(`UNHCR host series too few: ${kept.length}`);
    console.log(`UNHCR host: ${kept.length} series, years ${kept[0].points[0][0]}–${kept[0].points.at(-1)[0]}`);
    indicators.push(base({
      id: 'unhcr-refugees-hosted', group: 'society', frequency: 'annual', chartType: 'line-area',
      titleZh: '主要接收国的难民人数（10 国，2000–2025，人）', titleEn: 'Refugees hosted by major asylum countries (10 countries, 2000–2025, persons)',
      shortZh: '主要接收国难民人数', shortEn: 'Refugees hosted (10 countries)', unitZh: '人', unitEn: 'persons',
      sourceId: 'unhcr', code: 'UNHCR/population/v1/population?coa=USA,GFR,FRA,GBR,TUR,PAK,IRN,UGA,BGD,KEN',
      sourceZh, sourceEn, sourceUrl: 'https://www.unhcr.org/refugee-statistics/', licenseZh, licenseEn,
      methodZh: 'UNHCR population API v1 按庇护国（coa）查询 10 个主要接收国的年度难民存量（refugees 字段，coo=“-”即该接收国的官方汇总行），2000–2025；原始值，不插值、不再求和。',
      methodEn: 'UNHCR population API v1 annual refugees stock by asylum country (coa) for 10 major hosts (refugees field; rows with coo “-” are the official host totals), 2000–2025; raw values, no interpolation or further summing.',
      readZh: ['难民集中在中东、南亚与非洲的接壤国家，欧美高收入国家接收量通常小一个量级；与人均收入、人口规模并读可看“谁在承担”与“压力在哪”。'],
      readEn: ['Refugees concentrate in neighbouring countries in the Middle East, South Asia and Africa, while high-income hosts are usually an order of magnitude smaller; read with income and population to see who carries the load.'],
      limitsZh: ['各国庇护统计口径与登记完整性不同；Türkiye 等国的临时保护人口包含在 UNHCR 口径内；2025 数据为最新可用年份；数据每年 6/12 月修订；不含国内流离失所者。'],
      limitsEn: ['Asylum-country definitions and registration completeness differ; Türkiye’s temporary protection population is included in UNHCR figures; 2025 is latest available; revised each June/December; excludes IDPs.'],
      series: kept, ...rawInfo
    }));
  }
  // 5c) Refugees by origin country
  {
    const origins = [['UKR', 'ukr', '乌克兰', 'Ukraine'], ['SYR', 'syr', '叙利亚', 'Syrian Arab Republic'], ['AFG', 'afg', '阿富汗', 'Afghanistan'], ['VEN', 'ven', '委内瑞拉', 'Venezuela'], ['SSD', 'ssd', '南苏丹', 'South Sudan'], ['SUD', 'sud', '苏丹', 'Sudan'], ['MYA', 'mya', '缅甸', 'Myanmar'], ['COD', 'cod', '刚果（金）', 'DR Congo']];
    const { json, rawInfo } = await getUnhcr(`yearFrom=2000&yearTo=2025&coo=${origins.map((o) => o[0]).join(',')}&limit=300`, 'unhcr-refugees-origin.json');
    const items = json.items || [];
    const by = new Map();
    for (const o of origins) by.set(o[0], { key: o[1], nameZh: o[2], nameEn: o[3], points: [] });
    for (const it of items) {
      const code = String(it.coo || it.coo_iso || '').toUpperCase();
      const bucket = by.get(code); if (!bucket) continue;
      const v = numOrNull(it.refugees); if (v === null) continue;
      bucket.points.push([String(it.year), v]);
    }
    for (const s of by.values()) s.points.sort((a, b) => a[0].localeCompare(b[0]));
    const kept = [...by.values()].filter((s) => s.points.length >= 10);
    if (kept.length < 6) throw new Error(`UNHCR origin series too few: ${kept.length}`);
    console.log(`UNHCR origin: ${kept.length} series, ${kept.map((s) => s.key + ':' + s.points.length).join(',')}`);
    indicators.push(base({
      id: 'unhcr-refugees-origin', group: 'society', frequency: 'annual', chartType: 'line-area',
      titleZh: '主要来源国的难民人数（8 国，2000–2025，人）', titleEn: 'Refugees originating from major origin countries (8 countries, 2000–2025, persons)',
      shortZh: '主要来源国难民人数', shortEn: 'Refugees by origin (8 countries)', unitZh: '人', unitEn: 'persons',
      sourceId: 'unhcr', code: 'UNHCR/population/v1/population?coo=UKR,SYR,AFG,VEN,SSD,SUD,MYA,COD',
      sourceZh, sourceEn, sourceUrl: 'https://www.unhcr.org/refugee-statistics/', licenseZh, licenseEn,
      methodZh: 'UNHCR population API v1 按来源国（coo）查询 8 个主要来源国的年度难民人数（refugees 字段，coa=“-”即该来源国的官方汇总行），2000–2025；原始值，不插值、不再求和。',
      methodEn: 'UNHCR population API v1 annual refugees by origin country (coo) for 8 major origins (refugees field; rows with coa “-” are the official origin totals), 2000–2025; raw values, no interpolation or further summing.',
      readZh: ['来源国曲线捕捉危机的突发性：乌克兰 2022、叙利亚 2015、委内瑞拉 2017 后、苏丹 2023 后都出现数量级跳升；可与 WGI、人均收入、食品价格对照。'],
      readEn: ['Origin curves capture the suddenness of crises: Ukraine 2022, Syria 2015, Venezuela post-2017 and Sudan post-2023 show order-of-magnitude jumps; pair with WGI, income and food prices.'],
      limitsZh: ['仅统计越境后登记为难民的人口，不含境内流离失所者；部分来源国不报告或数据缺失（如部分年份的苏丹/缅甸）；2025 为最新可用年份；历史值会修订。'],
      limitsEn: ['Only registered refugees who crossed borders; excludes IDPs; some origins missing or non-reporting in some years; 2025 is latest available; history is revised.'],
      series: kept, ...rawInfo
    }));
  }
}

// ========== 6) OpenAlex expansion (CC0) ==========
{
  const licenseZh = 'CC0 1.0 公有领域（OpenAlex；无强制署名，本站署名 OpenAlex）';
  const licenseEn = 'CC0 1.0 public domain (OpenAlex; attribution not required, credited by this site)';
  const topics = [
    ['economics', 'openalex-economics-papers', 'openalex-economics-papers.json', '经济学主题论文数（OpenAlex，2010–2025）', 'Works mentioning economics (OpenAlex, 2010–2025)', '经济学论文数', 'Economics works'],
    ['climate%20change', 'openalex-climate-papers', 'openalex-climate-papers.json', '气候变化主题论文数（OpenAlex，2010–2025）', 'Works mentioning climate change (OpenAlex, 2010–2025)', '气候变化论文数', 'Climate change works'],
    ['inequality', 'openalex-inequality-papers', 'openalex-inequality-papers.json', '不平等主题论文数（OpenAlex，2010–2025）', 'Works mentioning inequality (OpenAlex, 2010–2025)', '不平等论文数', 'Inequality works']
  ];
  for (const [term, id, fileName, zh, en, shortZh, shortEn] of topics) {
    try {
      const pts = []; let raw = {}; let rawInfo = null;
      const cachedPath = path.join(RAW, fileName);
      if (fs.existsSync(cachedPath)) {
        try { const cached = JSON.parse(fs.readFileSync(cachedPath, 'utf8')); if (cached && Object.keys(cached).length >= 12) { raw = cached; rawInfo = { rawFile: `data/raw/${DATE}/${fileName}`, rawSha256: sha256(fs.readFileSync(cachedPath)) }; } } catch {}
      }
      if (!rawInfo) {
        for (let y = 2010; y <= 2025; y++) {
          const filter = `from_publication_date:${y}-01-01,to_publication_date:${y}-12-31,title_and_abstract.search:${term}`;
          const url = `https://api.openalex.org/works?filter=${filter}&per-page=1&mailto=research@51invest.com`;
          const buf = await fetchBuf(url);
          const j = JSON.parse(buf.toString('utf8')); const c = j.meta?.count;
          if (Number.isFinite(Number(c))) raw[y] = Number(c);
          await sleep(180);
        }
        if (Object.keys(raw).length < 12) throw new Error(`few points ${Object.keys(raw).length}`);
        rawInfo = writeRaw(fileName, Buffer.from(JSON.stringify(raw, null, 2) + '\n'));
      }
      for (const y of Object.keys(raw).sort()) if (Number.isFinite(Number(raw[y]))) pts.push([String(y), Number(raw[y])]);
      if (pts.length < 12) throw new Error(`few points ${pts.length}`);
      console.log(`OpenAlex ${id}: ${pts.length} pts, ${pts[0][0]}–${pts.at(-1)[0]}, ${pts.at(-1)[1]}`);
      indicators.push(base({
        id, group: 'society', frequency: 'annual', chartType: 'line-area', titleZh: zh, titleEn: en, shortZh, shortEn, unitZh: '篇/年', unitEn: 'works/year',
        sourceId: 'openalex', code: `OpenAlex/works/title_and_abstract.search=${term}`,
        sourceZh: 'OpenAlex — Works（标题与摘要关键词检索，works count 元数据）', sourceEn: 'OpenAlex — Works (title & abstract keyword search, works count metadata)',
        sourceUrl: 'https://openalex.org/', licenseZh, licenseEn,
        methodZh: `OpenAlex Works API：按 from_publication_date 与 to_publication_date 限定每个年份、title_and_abstract.search=${term}，读取 meta.count 的原始年度计数；不插值、不再聚合。`,
        methodEn: `OpenAlex Works API: year-by-year from_publication_date/to_publication_date with title_and_abstract.search=${term}, raw meta.count per year; no interpolation or aggregation.`,
        readZh: ['用论文数量观察研究注意力在经济学/气候/不平等议题上的扩张；2010 年后增长迅速，可对照 AI 论文数与科研产出。'],
        readEn: ['Research attention to economics, climate or inequality themes via annual work counts; rapid post-2010 growth, comparable with AI works and R&D output.'],
        limitsZh: ['关键词检索只匹配标题与摘要，不等于严格学科分类；OpenAlex 持续回填与去重修订历史值；跨年份比较受数据库覆盖变化影响；CC0 数据，无强制署名。'],
        limitsEn: ['Keyword search matches title/abstract, not a strict field classification; OpenAlex backfills and deduplicates over time, revising history; cross-year comparability affected by coverage growth; CC0.'],
        series: [{ key: 'world', nameZh: '全球', nameEn: 'World', points: pts }], ...rawInfo
      }));
    } catch (e) { console.log(`OPENALEX ${id} skipped: ${e.message}`); }
  }
}

// ========== 7) Wikimedia Pageviews expansion (CC0) ==========
{
  const groups = [
    { lang: 'en', project: 'en.wikipedia', labelZh: '英文维基', labelEn: 'English Wikipedia', topics: [['Artificial_intelligence', 'artificial-intelligence', '人工智能', 'Artificial intelligence'], ['Climate_change', 'climate-change', '气候变化', 'Climate change'], ['Tourism', 'tourism', '旅游', 'Tourism'], ['Housing', 'housing', '住房', 'Housing'], ['Immigration', 'immigration', '移民', 'Immigration'], ['Retirement', 'retirement', '退休', 'Retirement']] },
    { lang: 'zh', project: 'zh.wikipedia', labelZh: '中文维基', labelEn: 'Chinese Wikipedia', topics: [['人工智能', 'artificial-intelligence', '人工智能', 'Artificial intelligence'], ['气候变化', 'climate-change', '气候变化', 'Climate change'], ['旅游业', 'tourism', '旅游', 'Tourism'], ['房地产', 'housing', '住房', 'Housing'], ['移民', 'immigration', '移民', 'Immigration'], ['退休', 'retirement', '退休', 'Retirement']] }
  ];
  // Wikimedia Pageviews REST endpoint was unstable from the build network on 2027-01-01; keep the code path
  // opt-in (R105_WIKIMEDIA=1) so it can be refreshed on a later batch without blocking this wave.
  for (const g of (process.env.R105_WIKIMEDIA === '1' ? groups : [])) {
    try {
      const articles = {}; const series = [];
      for (const [title, key, zh, en] of g.topics) {
        const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/${g.project}/all-access/user/${encodeURIComponent(title)}/monthly/20150701/20261201`;
        const buf = curlFetch(url);
        const j = JSON.parse(buf.toString('utf8'));
        const items = (j.items || []).filter((it) => /^\d{6}$/.test(it.timestamp || '') && it.timestamp <= '202611');
        const points = items.map((it) => [`${it.timestamp.slice(0, 4)}-${it.timestamp.slice(4, 6)}`, it.views]).sort((a, b) => a[0].localeCompare(b[0]));
        if (points.length < 100) throw new Error(`short ${title}: ${points.length}`);
        articles[title] = items; series.push({ key, nameZh: zh, nameEn: en, points }); await sleep(250);
      }
      const rawObj = { source: 'Wikimedia Pageviews REST API', project: g.project, granularity: 'monthly', start: '2015-07', end: '2026-11', retrievedAt: new Date().toISOString(), articles };
      const rawInfo = writeRaw(`wikimedia-${g.lang}-society-pageviews-monthly.json`, Buffer.from(JSON.stringify(rawObj)));
      console.log(`Wikimedia ${g.lang}: ${series.length} series, ${series[0].points.length} pts`);
      indicators.push(base({
        id: `wikimedia-society-attention-${g.lang}`, group: 'society', frequency: 'monthly', chartType: 'line-area',
        titleZh: `维基百科社会议题词条月浏览量（${g.labelZh}，2015–2026）`, titleEn: `Monthly Wikipedia pageviews for society topics (${g.labelEn}, 2015–2026)`,
        shortZh: `维基百科社会议题浏览量（${g.labelZh}）`, shortEn: `Society-topic Wikipedia pageviews (${g.labelEn})`, unitZh: '次/月', unitEn: 'views/month',
        sourceId: 'wikimedia', code: `Wikimedia Pageviews/per-article/${g.project}/all-access/user/monthly`,
        sourceZh: `Wikimedia Foundation — Pageviews REST API（${g.project}，all-access，user，monthly；CC0 1.0）`,
        sourceEn: `Wikimedia Foundation — Pageviews REST API (${g.project}, all-access, user, monthly; CC0 1.0)`,
        sourceUrl: 'https://api.wikimedia.org/wiki/API:Pageviews',
        licenseZh: 'CC0 1.0（Wikimedia Pageviews API 数据；无强制署名，本站署名 Wikimedia Foundation 为来源）',
        licenseEn: 'CC0 1.0 (Wikimedia Pageviews API data; attribution not required, Wikimedia Foundation credited as source)',
        methodZh: `Wikimedia Pageviews REST API per-article 月度量（project=${g.project}，access=all-access，agent=user），2015-07 至 2026-11；六个词条（${g.topics.map((t) => t[2]).join('、')}）；剔除 2026-12 不完整月；不插值。`,
        methodEn: `Wikimedia Pageviews REST API per-article monthly views (project=${g.project}, access=all-access, agent=user), 2015-07 to 2026-11; six articles (${g.topics.map((t) => t[3]).join(', ')}); partial 2026-12 dropped; no interpolation.`,
        readZh: ['词条浏览量是公众主动阅读的注意力代理：人工智能、气候、旅游、住房、移民、退休六条线反映社会焦虑与好奇心的轮动。'],
        readEn: ['Article pageviews proxy active public attention: AI, climate, tourism, housing, immigration and retirement track shifting societal anxiety and curiosity.'],
        limitsZh: ['只统计人工访问（agent=user），不含爬虫与 API；重定向、合并与改名会改变历史；浏览量受媒体事件与平台推荐影响，不等于民意；2026-11 为最新完整月。'],
        limitsEn: ['Human access only (agent=user), excluding bots and APIs; redirects, article merges and renames alter history; spikes reflect events/media, not opinion; 2026-11 is latest complete month.'],
        series, ...rawInfo
      }));
    } catch (e) { console.log(`WIKIMEDIA ${g.lang} skipped: ${e.message}`); }
  }
}

// ========== merge into new snapshot DATE ==========
const outDir = path.join(ROOT, 'data', 'snapshots', DATE);
fs.mkdirSync(outDir, { recursive: true });
const snapPath = path.join(outDir, 'indicators.json');
let existing = [];
if (fs.existsSync(snapPath)) { try { existing = JSON.parse(fs.readFileSync(snapPath, 'utf8')).indicators || []; } catch { existing = []; } }
const newIds = new Set(indicators.map((x) => x.id));
const merged = [...existing.filter((x) => !newIds.has(x.id)), ...indicators];
const snapshot = {
  schemaVersion: 'observatory-snapshot-v2',
  snapshotId: DATE,
  retrievedAt: new Date().toISOString(),
  source: 'R105 open-data expansion (UNDP HDR 2026; FAO Food Price Index; UNHCR Refugee Population Statistics; UN WPP 2024 expansion; Ember capacity & emissions; OpenAlex topics; Wikimedia society attention)',
  indicators: merged
};
fs.writeFileSync(snapPath, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
console.log(`WROTE ${indicators.length} R105 indicators; snapshot total ${merged.length} -> ${snapPath}`);
