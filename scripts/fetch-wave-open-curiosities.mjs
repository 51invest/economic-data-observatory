// Fetch open curiosity datasets: BLS/FRED everyday prices + work-time derived, OWID long-run, NOAA CO2, NASA temperature.
// Usage: node scripts/fetch-wave-open-curiosities.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SNAPSHOT_DATE = '2026-12-29';
const RAW_DIR = path.join(ROOT, 'data', 'raw', SNAPSHOT_DATE);
const SNAP_FILE = path.join(ROOT, 'data', 'snapshots', SNAPSHOT_DATE, 'indicators.json');
fs.mkdirSync(RAW_DIR, { recursive: true });
const UA = '51invest Data Observatory research@51invest.com';
const base = JSON.parse(fs.readFileSync(SNAP_FILE, 'utf8'));
const byId = new Map(base.indicators.map((x) => [x.id, x]));
const added = [];

function sha256(text) { return crypto.createHash('sha256').update(text).digest('hex'); }
function saveRaw(name, text) { const p = path.join(RAW_DIR, name); fs.writeFileSync(p, text, 'utf8'); return { file: `data/raw/${SNAPSHOT_DATE}/${name}`, sha: sha256(text) }; }
function parseCsv(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); cur = ''; if (row.some((x) => x.trim() !== '')) rows.push(row); row = []; }
    else if (c !== '\r') cur += c;
  }
  if (cur || row.length) { row.push(cur); if (row.some((x) => x.trim() !== '')) rows.push(row); }
  return rows;
}
async function fetchText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(45000) });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.text();
}
const commonMeta = (extra) => ({
  frequency: 'monthly', chartType: 'line-area',
  licenseZh: 'U.S. government work / public domain；FRED 引用条款（署名来源）', licenseEn: 'U.S. government work / public domain; FRED citation terms (attribution)',
  ...extra
});

// ---------- 1) BLS/FRED average prices & average hourly earnings ----------
const FRED = [
  { id: 'price-eggs', code: 'APU0000708111', zh: '鸡蛋零售价（一打）', en: 'Eggs, grade A, large (per dozen)', unitZh: '美元/打', unitEn: 'USD/dozen', dec: 2 },
  { id: 'price-coffee', code: 'APU0000717311', zh: '咖啡零售价（一磅）', en: 'Coffee, ground roast (per pound)', unitZh: '美元/磅', unitEn: 'USD/lb', dec: 2 },
  { id: 'price-milk', code: 'APU0000709112', zh: '牛奶零售价（一加仑）', en: 'Milk, whole (per gallon)', unitZh: '美元/加仑', unitEn: 'USD/gallon', dec: 2 },
  { id: 'price-gasoline', code: 'APU000074714', zh: '汽油零售价（一加仑）', en: 'Gasoline, regular (per gallon)', unitZh: '美元/加仑', unitEn: 'USD/gallon', dec: 2 },
  { id: 'price-bread', code: 'APU0000702111', zh: '面包零售价（一磅）', en: 'Bread, white (per pound)', unitZh: '美元/磅', unitEn: 'USD/lb', dec: 2 },
  { id: 'price-bananas', code: 'APU0000711211', zh: '香蕉零售价（一磅）', en: 'Bananas (per pound)', unitZh: '美元/磅', unitEn: 'USD/lb', dec: 2 },
  { id: 'wage-ahe', code: 'CES0500000003', zh: '美国平均时薪（总私人部门）', en: 'Average hourly earnings, total private (US)', unitZh: '美元/小时', unitEn: 'USD/hour', dec: 2 }
];
const fredSeries = {};
for (const f of FRED) {
  try {
    const text = await fetchText(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${f.code}`);
    const raw = saveRaw(`fred-${f.id}.csv`, text);
    const rows = parseCsv(text);
    const pts = [];
    for (let i = 1; i < rows.length; i++) {
      const d = rows[i][0], v = rows[i][1];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '') || v === '.' || v === '' || v == null) continue;
      const n = Number(v); if (!Number.isFinite(n)) continue;
      pts.push([d.slice(0, 7), Math.round(n * 100) / 100]);
    }
    if (pts.length < 10) throw new Error('too few points');
    fredSeries[f.id] = pts;
    if (byId.has(f.id)) byId.delete(f.id);
    added.push(commonMeta({
      id: f.id, group: 'daily', titleZh: f.zh, titleEn: f.en, shortZh: f.zh, shortEn: f.en, unitZh: f.unitZh, unitEn: f.unitEn,
      sourceZh: `U.S. Bureau of Labor Statistics（BLS，经 FRED 序列 ${f.code}，取数 ${SNAPSHOT_DATE}）`,
      sourceEn: `U.S. Bureau of Labor Statistics (BLS via FRED series ${f.code}, retrieved ${SNAPSHOT_DATE})`,
      sourceUrl: `https://fred.stlouisfed.org/series/${f.code}`,
      methodZh: `FRED 序列 ${f.code} 月度观察值；名义美元，未做通胀调整；空值不插值。`,
      methodEn: `Monthly observations of FRED series ${f.code}; nominal USD, not inflation-adjusted; nulls dropped.`,
      readZh: [f.zh], readEn: [f.en], limitsZh: ['仅美国城市平均零售价，不含地区差异与促销；BLS 统计口径可能调整。'], limitsEn: ['US city average retail price only; excludes regional variation and promotions; BLS definitions may change.'],
      series: [{ key: 'usa', nameZh: '美国', nameEn: 'United States', unitZh: f.unitZh, unitEn: f.unitEn, points: pts }],
      rawFile: raw.file, rawSha256: raw.sha, sourceId: 'bls'
    }));
    console.log('FRED', f.id, pts.length, pts[0][0], pts.at(-1)[0]);
  } catch (e) { console.log('FRED FAIL', f.id, e.message); }
}
// derived work-minutes per unit
const wage = fredSeries['wage-ahe'];
if (wage) {
  const wmap = new Map(wage.map(([d, v]) => [d, v]));
  const ders = [
    ['work-minutes-eggs', 'price-eggs', '买一打鸡蛋需要工作多少分钟（美国）', 'Minutes of work to buy a dozen eggs (US)'],
    ['work-minutes-coffee', 'price-coffee', '买一磅咖啡需要工作多少分钟（美国）', 'Minutes of work to buy a pound of coffee (US)'],
    ['work-minutes-milk', 'price-milk', '买一加仑牛奶需要工作多少分钟（美国）', 'Minutes of work to buy a gallon of milk (US)'],
    ['work-minutes-gasoline', 'price-gasoline', '买一加仑汽油需要工作多少分钟（美国）', 'Minutes of work to buy a gallon of gasoline (US)'],
    ['work-minutes-bread', 'price-bread', '买一磅面包需要工作多少分钟（美国）', 'Minutes of work to buy a pound of bread (US)']
  ];
  for (const [id, srcId, zh, en] of ders) {
    const src = added.find((x) => x.id === srcId);
    if (!src || !fredSeries[srcId]) continue;
    const pts = src.series[0].points.filter(([d]) => wmap.has(d)).map(([d, v]) => [d, Math.round((v / wmap.get(d)) * 60 * 10) / 10]);
    if (pts.length < 10) continue;
    if (byId.has(id)) byId.delete(id);
    added.push({
      id, group: 'daily', titleZh: zh, titleEn: en, shortZh: zh, shortEn: en, unitZh: '分钟', unitEn: 'minutes', frequency: 'monthly',
      sourceZh: `本站派生：${src.titleZh} ÷ 美国平均时薪 × 60（BLS/FRED，${SNAPSHOT_DATE}）`,
      sourceEn: `Derived by 51invest: ${src.titleEn} divided by US average hourly earnings × 60 (BLS/FRED, ${SNAPSHOT_DATE})`,
      sourceUrl: 'https://fred.stlouisfed.org/series/CES0500000003',
      licenseZh: 'U.S. government work / public domain；本站派生计算', licenseEn: 'U.S. government work / public domain; derived calculation by 51invest',
      methodZh: '工时分钟 = 零售价 ÷ 平均时薪 × 60；按同月匹配，名义值；只表示购买一单位商品所需的平均工作分钟数，不是实际个人体验。',
      methodEn: 'Work minutes = retail price ÷ average hourly earnings × 60; matched by month, nominal; average work minutes per unit, not individual experience.',
      readZh: [zh], readEn: [en], limitsZh: ['平均值掩盖收入分布与地区差异；不含税、折扣与自产自用。'], limitsEn: ['Averages hide income distribution and regional differences; excludes taxes, discounts and home production.'],
      chartType: 'line-area', series: [{ key: 'usa', nameZh: '美国', nameEn: 'United States', unitZh: '分钟', unitEn: 'minutes', points: pts }],
      derivedFrom: [srcId, 'wage-ahe'], formula: 'price / ahe * 60', version: 'v1', sourceId: 'bls'
    });
    console.log('DERIVED', id, pts.length);
  }
}

// ---------- 2) Our World in Data long-run datasets ----------
const OWID = [
  ['life-expectancy', 'owid-life-expectancy', '预期寿命（OWID 长历史）', 'Life expectancy (OWID long-run)', '岁', 'years', 1, 'life_expectancy_0'],
  ['gdp-per-capita-worldbank', 'owid-gdp-per-capita', '人均 GDP（OWID 长历史）', 'GDP per capita (OWID long-run)', '国际元', 'international $', 0, 'gdp_per_capita'],
  ['co2-emissions-per-capita', 'owid-co2-per-capita', '人均 CO₂ 排放（OWID 长历史）', 'CO₂ emissions per capita (OWID long-run)', '吨/人', 'tonnes per person', 2, 'co2_emissions_per_capita'],
  ['energy-consumption-per-capita', 'owid-energy-per-capita', '人均能源消费（OWID）', 'Energy consumption per capita (OWID)', '千瓦时/人', 'kWh per person', 0, 'energy_consumption_per_capita'],
  ['share-of-population-with-electricity-access', 'owid-electricity-access', '通电率（OWID 长历史）', 'Share with electricity access (OWID)', '%', '%', 1, 'share_of_population_with_electricity_access'],
  ['literacy-rate', 'owid-literacy-rate', '识字率（OWID 长历史）', 'Literacy rate (OWID long-run)', '%', '%', 1, 'literacy_rate'],
  ['population', 'owid-population', '人口（OWID 长历史）', 'Population (OWID long-run)', '人', 'people', 0, 'population'],
  ['share-of-population-urban', 'owid-urban-share', '城镇化率（OWID 长历史）', 'Urban population share (OWID)', '%', '%', 1, 'share_of_population_urban'],
  ['daily-caloric-supply', 'owid-caloric-supply', '人均每日热量供给（OWID/FAO）', 'Daily caloric supply per person (OWID/FAO)', '千卡/人/天', 'kcal/person/day', 0, 'daily_caloric_supply'],
  ['number-of-internet-users', 'owid-internet-users', '互联网用户数（OWID）', 'Number of internet users (OWID)', '人', 'people', 0, 'number_of_internet_users']
];
const ENT = { 'World': ['world', '世界', 'World'], 'China': ['china', '中国', 'China'], 'India': ['india', '印度', 'India'], 'United States': ['usa', '美国', 'United States'], 'European Union (27)': ['eu', '欧盟', 'European Union'], 'European Union (28)': ['eu', '欧盟', 'European Union'] };
for (const [slug, id, zh, en, uz, ue, dec, valCol] of OWID) {
  try {
    const url = `https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`;
    const text = await fetchText(url);
    const raw = saveRaw(`owid-${slug}.csv`, text);
    const rows = parseCsv(text); const head = rows[0].map((x) => x.trim());
    const ci = (n) => head.findIndex((h) => h.toLowerCase() === n.toLowerCase());
    const ei = ci('entity'), yi = ci('year'), vi = head.findIndex((h) => h === valCol) >= 0 ? head.findIndex((h) => h === valCol) : head.length - 1;
    const byKey = new Map();
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i]; const ent = (row[ei] || '').trim(); if (!ENT[ent]) continue;
      const y = (row[yi] || '').trim(); const v = Number(row[vi]); if (!/^\d{4}$/.test(y) || !Number.isFinite(v)) continue;
      const [key, nz, ne] = ENT[ent];
      if (!byKey.has(key)) byKey.set(key, []);
      byKey.get(key).push([y, dec === 0 ? Math.round(v) : Math.round(v * 10 ** dec) / 10 ** dec]);
    }
    const series = [];
    for (const [key, nz, ne] of [ENT['World'], ENT['China'], ENT['India'], ENT['United States'], ENT['European Union (27)']]) {
      if (!byKey.has(key)) continue;
      const pts = byKey.get(key).sort((a, b) => a[0].localeCompare(b[0]));
      series.push({ key, nameZh: nz, nameEn: ne, unitZh: uz, unitEn: ue, points: pts });
    }
    if (series.length < 2) throw new Error('few series');
    if (byId.has(id)) byId.delete(id);
    added.push({
      id, group: 'society', titleZh: zh, titleEn: en, shortZh: zh, shortEn: en, unitZh: uz, unitEn: ue, frequency: 'annual',
      sourceZh: `Our World in Data（数据集 ${slug}，整理自公开统计，取数 ${SNAPSHOT_DATE}）`,
      sourceEn: `Our World in Data (dataset ${slug}, compiled from public statistics, retrieved ${SNAPSHOT_DATE})`,
      sourceUrl: `https://ourworldindata.org/grapher/${slug}`,
      licenseZh: 'Our World in Data 整理数据，CC BY 4.0（须署名 Our World in Data 及原始数据提供方）；原始来源以数据集页面为准。',
      licenseEn: 'Our World in Data compilation, CC BY 4.0 (attribution to Our World in Data and original providers); see dataset page for original source.',
      methodZh: `OWID 数据集 ${slug}；仅取世界、中国、印度、美国、欧盟序列；空值不插值；年度值。`,
      methodEn: `OWID dataset ${slug}; series for World, China, India, US and EU only; nulls dropped; annual values.`,
      readZh: [zh], readEn: [en], limitsZh: ['OWID 整理可能合并不同历史来源，早年估计不确定性较高；使用前核对方法页。'], limitsEn: ['OWID compilations may splice historical sources; early estimates are uncertain; check methodology page.'],
      chartType: 'line-area', series, rawFile: raw.file, rawSha256: raw.sha, sourceId: 'owid'
    });
    console.log('OWID', id, series.length, series.map((s) => `${s.key}:${s.points.length}`).join(','));
  } catch (e) { console.log('OWID FAIL', slug, e.message); }
}

// ---------- 3) NOAA Mauna Loa CO2 ----------
try {
  const text = await fetchText('https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_mm_mlo.csv');
  const raw = saveRaw('noaa-co2-mlo.csv', text);
  const pts = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue;
    const p = line.split(','); const y = Number(p[0]), m = Number(p[1]), avg = Number(p[3]);
    if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(avg) || avg <= 0) continue;
    pts.push([`${y}-${String(m).padStart(2, '0')}`, Math.round(avg * 100) / 100]);
  }
  if (pts.length < 50) throw new Error('few co2 points');
  added.push(commonMeta({
    id: 'co2-mauna-loa-monthly', group: 'environment', titleZh: '大气 CO₂ 月均浓度（Mauna Loa）', titleEn: 'Atmospheric CO₂ monthly mean (Mauna Loa)',
    shortZh: 'Mauna Loa CO₂', shortEn: 'Mauna Loa CO₂', unitZh: 'ppm', unitEn: 'ppm', frequency: 'monthly',
    sourceZh: `NOAA Global Monitoring Laboratory（Mauna Loa 观测，取数 ${SNAPSHOT_DATE}）`, sourceEn: `NOAA Global Monitoring Laboratory (Mauna Loa, retrieved ${SNAPSHOT_DATE})`,
    sourceUrl: 'https://gml.noaa.gov/ccgg/trends/data.html',
    licenseZh: 'NOAA GML 数据公开使用（美国政府作品，公有领域；须署名 NOAA GML）', licenseEn: 'NOAA GML data openly available (US government work, public domain; attribution NOAA GML)',
    methodZh: 'Mauna Loa 月度平均 CO₂ 干空气摩尔分数（ppm），未做季节调整；空值不插值。', methodEn: 'Monthly mean CO₂ dry-air mole fraction at Mauna Loa (ppm), not seasonally adjusted; nulls dropped.',
    readZh: ['全球大气 CO₂ 浓度的经典长期观测'], readEn: ['Classic long-running observation of global atmospheric CO₂'],
    limitsZh: ['单站观测代表全球趋势但不能反映地区排放差异；早期数据精度较低。'], limitsEn: ['Single station tracks global trend but not regional emissions; early precision is lower.'],
    series: [{ key: 'world', nameZh: '全球（Mauna Loa）', nameEn: 'Global (Mauna Loa)', unitZh: 'ppm', unitEn: 'ppm', points: pts }],
    rawFile: raw.file, rawSha256: raw.sha, sourceId: 'noaa'
  }));
  console.log('NOAA co2', pts.length, pts[0][0], pts.at(-1)[0]);
} catch (e) { console.log('NOAA FAIL', e.message); }

// ---------- 4) NASA GISTEMP global temperature anomaly ----------
try {
  const text = await fetchText('https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv');
  const raw = saveRaw('nasa-gistemp-glb.csv', text);
  const rows = parseCsv(text); const head = rows[0].map((x) => x.trim()); const ji = head.findIndex((h) => h === 'J-D');
  const pts = [];
  for (let i = 1; i < rows.length; i++) {
    const y = (rows[i][0] || '').trim(); const v = Number(rows[i][ji]);
    if (!/^\d{4}$/.test(y) || !Number.isFinite(v)) continue;
    pts.push([y, Math.round(v * 100) / 100]);
  }
  if (pts.length < 50) throw new Error('few temp points');
  added.push({
    id: 'nasa-temperature-anomaly', group: 'environment', titleZh: '全球地表温度距平（NASA GISTEMP）', titleEn: 'Global surface temperature anomaly (NASA GISTEMP)',
    shortZh: '全球温度距平', shortEn: 'Global temperature anomaly', unitZh: '°C', unitEn: '°C', frequency: 'annual',
    sourceZh: `NASA Goddard Institute for Space Studies（GISTEMP v4，取数 ${SNAPSHOT_DATE}）`, sourceEn: `NASA Goddard Institute for Space Studies (GISTEMP v4, retrieved ${SNAPSHOT_DATE})`,
    sourceUrl: 'https://data.giss.nasa.gov/gistemp/', licenseZh: 'NASA 美国政府作品（公有领域；须署名 NASA GISS）', licenseEn: 'NASA US government work (public domain; attribution NASA GISS)',
    methodZh: 'GISTEMP v4 全球陆地—海洋温度指数 J-D 年度距平（相对 1951—1980 年基线，°C）。', methodEn: 'GISTEMP v4 land-ocean temperature index annual J-D anomaly (relative to 1951–1980 baseline, °C).',
    readZh: ['全球平均地表温度相对 1951—1980 年的偏差'], readEn: ['Global mean surface temperature anomaly vs 1951–1980 baseline'],
    limitsZh: ['全球平均掩盖区域差异；基准期与插值方法影响数值，不单独用于归因。'], limitsEn: ['Global mean masks regional variation; baseline and interpolation affect values; not for attribution alone.'],
    chartType: 'line-area', series: [{ key: 'world', nameZh: '全球', nameEn: 'World', unitZh: '°C', unitEn: '°C', points: pts }],
    rawFile: raw.file, rawSha256: raw.sha, sourceId: 'nasa'
  });
  console.log('NASA temp', pts.length, pts[0][0], pts.at(-1)[0]);
} catch (e) { console.log('NASA FAIL', e.message); }

const results = [...byId.values(), ...added];
const snapshot = {
  ...base, snapshotId: SNAPSHOT_DATE, retrievedAt: new Date().toISOString(),
  note: `${base.note || ''} 追加 BLS/FRED 生活价格与工时派生、OWID 长历史、NOAA CO₂、NASA 温度等 ${added.length} 项；按 id 合并。`,
  indicators: results
};
fs.writeFileSync(SNAP_FILE, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
console.log(`wrote ${SNAP_FILE} snapshot indicators ${results.length}; extras ${added.length}`);