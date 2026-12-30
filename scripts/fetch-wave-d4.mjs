// Wave D4 (2026-12-30): HM Land Registry UKHPI, PRISM monthly climate (US cities),
// Census Business Formation Statistics via FRED, and FAOSTAT crop production.
// Network: Node fetch normally; if HTTPS_PROXY / HTTP_PROXY is set (e.g. http://127.0.0.1:7890), curl is used with that proxy.
// Run: node scripts/fetch-wave-d4.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2026-12-30';
const RAW = path.join(ROOT, 'data', 'raw', DATE);
fs.mkdirSync(RAW, { recursive: true });
const UA = 'Mozilla/5.0 (51invest Data Observatory; research@51invest.com)';
const PROXY = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '';
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const writeRaw = (name, buf) => { fs.writeFileSync(path.join(RAW, name), buf); return { rawFile: `data/raw/${DATE}/${name}`, rawSha256: sha256(buf) }; };
const CURL = process.platform === 'win32' ? 'curl.exe' : 'curl';
const baseCurlArgs = (extra = []) => ['-L', '-s', '--fail', '--retry', '3', '--retry-all-errors', '--max-time', '240', '-A', UA, ...(PROXY ? ['-x', PROXY] : []), ...extra];
const curlGet = (url) => execFileSync(CURL, baseCurlArgs([url]), { maxBuffer: 512 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
const curlPost = (url, formArgs) => execFileSync(CURL, baseCurlArgs(['-X', 'POST', ...formArgs, url]), { maxBuffer: 512 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
const fetchBuf = async (url, tries = 2) => {
  if (PROXY) return curlGet(url);
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(180000), redirect: 'follow' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) { last = e; await new Promise((res) => setTimeout(res, 1500 * (i + 1))); }
  }
  try { return curlGet(url); } catch (e) { throw new Error(`${url}: ${last?.message || e.message}`); }
};
const round = (v, d = 3) => Math.round(v * 10 ** d) / 10 ** d;
const base = (o) => ({
  id: o.id, group: o.group, frequency: o.frequency, chartType: o.chartType || 'line-area',
  titleZh: o.titleZh, titleEn: o.titleEn, shortZh: o.shortZh || o.titleZh, shortEn: o.shortEn || o.titleEn,
  unitZh: o.unitZh, unitEn: o.unitEn, sourceZh: o.sourceZh, sourceEn: o.sourceEn, sourceUrl: o.sourceUrl,
  licenseZh: o.licenseZh, licenseEn: o.licenseEn, methodZh: o.methodZh, methodEn: o.methodEn,
  readZh: o.readZh || [o.titleZh], readEn: o.readEn || [o.titleEn], limitsZh: o.limitsZh, limitsEn: o.limitsEn,
  series: o.series, sourceId: o.sourceId, code: o.code, rawFile: o.rawFile, rawSha256: o.rawSha256
});
const indicators = [];

// ---------- 1) HM Land Registry — UK House Price Index (SPARQL) ----------
{
  const regions = [
    ['united-kingdom', '英国', 'United Kingdom'],
    ['england', '英格兰', 'England'],
    ['wales', '威尔士', 'Wales'],
    ['scotland', '苏格兰', 'Scotland'],
    ['northern-ireland', '北爱尔兰', 'Northern Ireland']
  ];
  const q = `PREFIX ukhpi: <http://landregistry.data.gov.uk/def/ukhpi/>
SELECT ?region ?month ?hpi ?avg WHERE {
  ?obs a ukhpi:MonthlyIndicesByRegion ;
       ukhpi:refRegion ?region ;
       ukhpi:refMonth ?month ;
       ukhpi:housePriceIndex ?hpi ;
       ukhpi:averagePrice ?avg .
  FILTER(?region IN (${regions.map(([slug]) => `<http://landregistry.data.gov.uk/id/region/${slug}>`).join(', ')}))
  FILTER(STR(?month) >= "1995-01")
} ORDER BY ?month`;
  const rawBuf = curlPost('https://landregistry.data.gov.uk/landregistry/query', ['-H', 'Accept: application/sparql-results+json', '--data-urlencode', `query=${q}`]);
  const json = JSON.parse(rawBuf.toString('utf8'));
  const bindings = json.results?.bindings || [];
  if (!bindings.length) throw new Error('UKHPI SPARQL returned no bindings');
  const raw = writeRaw('ukhpi-5regions-monthly.json', Buffer.from(JSON.stringify({ source: 'HM Land Registry UK House Price Index SPARQL endpoint', endpoint: 'https://landregistry.data.gov.uk/landregistry/query', query: q, retrievedAt: new Date().toISOString(), bindings })));
  const byRegion = new Map(regions.map(([slug, zh, en]) => [slug, { key: slug.replace(/-/g, '_'), nameZh: zh, nameEn: en, pointsHpi: [], pointsAvg: [] }]));
  for (const b of bindings) {
    const slug = String(b.region?.value || '').split('/').pop();
    const s = byRegion.get(slug);
    const month = String(b.month?.value || '');
    const hpi = Number(b.hpi?.value); const avg = Number(b.avg?.value);
    if (!s || !/^\d{4}-\d{2}$/.test(month)) continue;
    if (Number.isFinite(hpi)) s.pointsHpi.push([month, round(hpi, 2)]);
    if (Number.isFinite(avg)) s.pointsAvg.push([month, Math.round(avg)]);
  }
  for (const s of byRegion.values()) { s.pointsHpi.sort((a, b) => a[0].localeCompare(b[0])); s.pointsAvg.sort((a, b) => a[0].localeCompare(b[0])); }
  console.log('UKHPI counts', JSON.stringify([...byRegion.values()].map((s) => [s.nameEn, s.pointsHpi.length, s.pointsHpi[0], s.pointsHpi.at(-1)])));
  const common = {
    group: 'economy', frequency: 'monthly', chartType: 'line-area', sourceId: 'hm-land-registry',
    code: 'HM Land Registry/UKHPI/MonthlyIndicesByRegion', sourceUrl: 'https://landregistry.data.gov.uk/app/ukhpi',
    sourceZh: 'HM Land Registry（英国土地登记局）— UK House Price Index（UKHPI）月度区域数据',
    sourceEn: 'HM Land Registry — UK House Price Index (UKHPI) monthly regional data',
    licenseZh: 'Open Government Licence v3.0（英国政府开放许可，署名 HM Land Registry；须注明是否修改）。含 HM Land Registry 与 Land Registry 版权；非官方统计。',
    licenseEn: 'Open Government Licence v3.0 (attribution HM Land Registry; indicate changes). Contains HM Land Registry copyright; not an official statistic.',
    readZh: ['英国房价指数（2015=100）与平均成交房价的月度走势，可对照按揭利率、CPI 与区域分化。'],
    readEn: ['Monthly UK house price index (2015=100) and average price, pairable with mortgage rates, CPI and regional divergence.'],
    limitsZh: ['UKHPI 基于实际成交登记，登记滞后约 1–2 个月；北爱尔兰数据按季度更新；历史序列会因补录与修订而变化；本快照取 SPARQL 端点 1995-01 起月度记录。'],
    limitsEn: ['UKHPI is based on completed registrations with a 1–2 month lag; Northern Ireland updates quarterly; history is revised; this snapshot takes monthly SPARQL records from 1995-01.'],
    ...raw
  };
  indicators.push(base({ ...common, id: 'ukhpi-house-price-index', titleZh: '英国房价指数（UKHPI，2015=100，1995–2026）', titleEn: 'UK House Price Index (2015=100, 1995–2026)', unitZh: '指数（2015=100）', unitEn: 'index (2015=100)', methodZh: '英国土地登记局 UKHPI SPARQL 端点：housePriceIndex 月度原始值（2015 年 1 月=100），取英国与英格兰、威尔士、苏格兰、北爱尔兰 5 个地区，1995-01 至 2026-10；不插值。', methodEn: 'HM Land Registry UKHPI SPARQL endpoint: monthly housePriceIndex (Jan 2015=100) for UK, England, Wales, Scotland and Northern Ireland, 1995-01 to 2026-10; no interpolation.', series: regions.map(([slug]) => { const s = byRegion.get(slug); return { key: s.key, nameZh: s.nameZh, nameEn: s.nameEn, points: s.pointsHpi }; }) }));
  indicators.push(base({ ...common, id: 'ukhpi-average-price', titleZh: '英国平均住宅成交价（英镑，1995–2026）', titleEn: 'UK average residential property price (GBP, 1995–2026)', unitZh: '英镑', unitEn: 'GBP', methodZh: '英国土地登记局 UKHPI SPARQL 端点：averagePrice 月度原始值，取英国与英格兰、威尔士、苏格兰、北爱尔兰 5 个地区，1995-01 至 2026-10；原值取整至英镑，不插值。', methodEn: 'HM Land Registry UKHPI SPARQL endpoint: monthly averagePrice for UK, England, Wales, Scotland and Northern Ireland, 1995-01 to 2026-10, rounded to GBP; no interpolation.', series: regions.map(([slug]) => { const s = byRegion.get(slug); return { key: s.key, nameZh: s.nameZh, nameEn: s.nameEn, points: s.pointsAvg }; }) }));
}

// ---------- 2) PRISM Climate Group — monthly precipitation & mean temperature ----------
{
  const cities = [
    ['los-angeles', '洛杉矶', 'Los Angeles', 34.05, -118.24],
    ['new-york', '纽约', 'New York', 40.7128, -74.0060],
    ['chicago', '芝加哥', 'Chicago', 41.8781, -87.6298],
    ['houston', '休斯敦', 'Houston', 29.7604, -95.3698],
    ['seattle', '西雅图', 'Seattle', 47.6062, -122.3321],
    ['miami', '迈阿密', 'Miami', 25.7617, -80.1918]
  ];
  const start = '201501', end = '202610';
  const months = [];
  for (let y = 2015; y <= 2026; y++) for (let m = 1; m <= 12; m++) { const mm = `${y}-${String(m).padStart(2, '0')}`; if (mm >= '2015-01' && mm <= '2026-10') months.push(mm); }
  const responses = [];
  for (const [key, zh, en, lat, lon] of cities) {
    const buf = curlPost('https://prism.oregonstate.edu/explorer/dataexplorer/rpc.php', [
      '--data-urlencode', 'proc=gridserv', '--data-urlencode', 'call=pp/monthly_timeseries',
      '--data-urlencode', 'spares=4km', '--data-urlencode', 'interp=0', '--data-urlencode', 'stats=ppt tmean',
      '--data-urlencode', 'units=si', '--data-urlencode', 'range=monthly', '--data-urlencode', `start=${start}`, '--data-urlencode', `end=${end}`,
      '--data-urlencode', 'stability=', '--data-urlencode', `lon=${lon}`, '--data-urlencode', `lat=${lat}`
    ]);
    const j = JSON.parse(buf.toString('utf8'));
    if (j.errors || !j.result?.data) throw new Error(`PRISM ${en}: ${JSON.stringify(j.errors || j)}`);
    const ppt = j.result.data.ppt || []; const tmean = j.result.data.tmean || [];
    if (ppt.length !== months.length || tmean.length !== months.length) throw new Error(`PRISM ${en}: length mismatch ppt=${ppt.length} tmean=${tmean.length} expected=${months.length}`);
    responses.push({ key, nameZh: zh, nameEn: en, lat, lon, ppt, tmean });
    console.log('PRISM', en, months.length, 'last', months.at(-1), ppt.at(-1), tmean.at(-1));
  }
  const raw = writeRaw('prism-monthly-climate-6cities.json', Buffer.from(JSON.stringify({ source: 'PRISM Climate Group, Oregon State University — PRISM Data Explorer monthly time series (4km, 4kmD2 provisional)', endpoint: 'https://prism.oregonstate.edu/explorer/dataexplorer/rpc.php', units: 'ppt mm/month; tmean deg C', start, end, retrievedAt: new Date().toISOString(), cities: responses })));
  const common = {
    group: 'environment', frequency: 'monthly', chartType: 'line-area', sourceId: 'prism',
    code: 'PRISM/DataExplorer/monthly/4km', sourceUrl: 'https://prism.oregonstate.edu/explorer/',
    sourceZh: 'PRISM Climate Group, Oregon State University — PRISM 月度网格时间序列（4km，provisional）',
    sourceEn: 'PRISM Climate Group, Oregon State University — PRISM monthly gridded time series (4km, provisional)',
    licenseZh: 'PRISM Terms of Use：数据可自由复制与分发，须注明 PRISM Group, Oregon State University、URL 与访问日期；不推荐用于计算超长期趋势。',
    licenseEn: 'PRISM Terms of Use: data may be freely reproduced and distributed with attribution to PRISM Group, Oregon State University, URL and access date; not recommended for very long-term trends.',
    readZh: ['美国六座城市 2015 年以来的月度降水与平均气温，可与能源负荷、农产品价格、零售和高温日数对照。'],
    readEn: ['Monthly precipitation and mean temperature for six US cities since 2015, pairable with energy load, crop prices, retail and heat days.'],
    limitsZh: ['PRISM 4km 网格经 4kmD2 方法统计/插值到城市坐标，属 provisional 版本，后续可能修订；代表网格点而非全市行政范围；2015-01 至 2026-10 共 142 个完整月。'],
    limitsEn: ['PRISM 4km grid values are gridded/interpolated to city coordinates under 4kmD2, provisional and subject to revision; represents a grid cell rather than an entire metro area; 142 complete months 2015-01 to 2026-10.'],
    ...raw
  };
  indicators.push(base({ ...common, id: 'prism-monthly-precip', titleZh: '美国六城月度降水量（PRISM，毫米/月，2015–2026）', titleEn: 'Monthly precipitation in six US cities (PRISM, mm/month, 2015–2026)', unitZh: '毫米/月', unitEn: 'mm/month', methodZh: 'PRISM Data Explorer monthly time series：4km 网格、4kmD2、si 单位、provisional；城市中心坐标取网格统计值，2015-01 至 2026-10，原始值不插值。', methodEn: 'PRISM Data Explorer monthly time series: 4km grid, 4kmD2, SI units, provisional; grid statistics at city-centre coordinates, 2015-01 to 2026-10; raw values, no interpolation.', series: cities.map(([key, zh, en]) => { const r = responses.find((x) => x.key === key); return { key, nameZh: zh, nameEn: en, unitZh: '毫米/月', unitEn: 'mm/month', points: months.map((m, i) => [m, round(Number(r.ppt[i]), 2)]) }; }) }));
  indicators.push(base({ ...common, id: 'prism-monthly-tmean', titleZh: '美国六城月度平均气温（PRISM，°C，2015–2026）', titleEn: 'Monthly mean temperature in six US cities (PRISM, °C, 2015–2026)', unitZh: '°C', unitEn: '°C', methodZh: 'PRISM Data Explorer monthly time series：4km 网格、4kmD2、si 单位、provisional；城市中心坐标取网格统计值，2015-01 至 2026-10，原始值不插值。', methodEn: 'PRISM Data Explorer monthly time series: 4km grid, 4kmD2, SI units, provisional; grid statistics at city-centre coordinates, 2015-01 to 2026-10; raw values, no interpolation.', series: cities.map(([key, zh, en]) => { const r = responses.find((x) => x.key === key); return { key, nameZh: zh, nameEn: en, unitZh: '°C', unitEn: '°C', points: months.map((m, i) => [m, round(Number(r.tmean[i]), 2)]) }; }) }));
}

// ---------- 3) Census Business Formation Statistics via FRED ----------
{
  const defs = [
    { id: 'census-bfs-business-applications-sa', fredId: 'BABATOTALSAUS', titleZh: '美国商业形成统计：月度创业申请（季调，件/月，2004–2026）', titleEn: 'US Business Formation Statistics: monthly business applications (SA, applications/month, 2004–2026)', unitZh: '件/月', unitEn: 'applications/month', freqZh: '月度季调', freqEn: 'monthly SA' },
    { id: 'census-bfs-business-applications-weekly', fredId: 'BUSAPPWNSAUS', titleZh: '美国商业形成统计：周度创业申请（非季调，件/周，2006–2026）', titleEn: 'US Business Formation Statistics: weekly business applications (NSA, applications/week, 2006–2026)', unitZh: '件/周', unitEn: 'applications/week', freqZh: '周度非季调', freqEn: 'weekly NSA' }
  ];
  const combined = [];
  for (const d of defs) {
    const buf = await fetchBuf(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${d.fredId}`);
    const lines = buf.toString('utf8').trim().split(/\r?\n/);
    const header = lines.shift().split(',');
    const rows = lines.map((l) => l.split(',')).filter((c) => c.length >= 2 && c[1] !== '.' && c[1] !== '' && Number.isFinite(Number(c[1])));
    combined.push({ ...d, header, rows });
    console.log('BFS', d.fredId, rows.length, rows[0][0], rows.at(-1)[0], rows.at(-1)[1]);
  }
  const raw = writeRaw('census-bfs-fred.json', Buffer.from(JSON.stringify({ source: 'U.S. Census Bureau Business Formation Statistics (BFS) via FRED graph CSV', endpoint: 'https://fred.stlouisfed.org/graph/fredgraph.csv', retrievedAt: new Date().toISOString(), series: combined })));
  for (const d of combined) {
    indicators.push(base({
      id: d.id, group: 'economy', frequency: d.fredId === 'BUSAPPWNSAUS' ? 'weekly' : 'monthly', chartType: 'line-area',
      titleZh: d.titleZh, titleEn: d.titleEn, unitZh: d.unitZh, unitEn: d.unitEn,
      sourceZh: 'U.S. Census Bureau — Business Formation Statistics（BFS；经 FRED graph CSV 获取）',
      sourceEn: 'U.S. Census Bureau — Business Formation Statistics (BFS; via FRED graph CSV)',
      sourceUrl: 'https://www.census.gov/econ/bfs/data.html',
      licenseZh: 'U.S. Census Bureau 数据为美国政府作品（公有领域）；经 FRED 获取并遵循 FRED 引用条款（署名 U.S. Census Bureau / FRED）。',
      licenseEn: 'U.S. Census Bureau data are U.S. government works (public domain); accessed via FRED under FRED citation terms (credit U.S. Census Bureau / FRED).',
      methodZh: `U.S. Census Bureau BFS 指标 ${d.fredId}（${d.freqZh}），经 FRED graph CSV 获取；保留全部非缺失月度/周度观测，原始值不插值、不年化。`,
      methodEn: `U.S. Census Bureau BFS series ${d.fredId} (${d.freqEn}), retrieved via FRED graph CSV; all non-missing observations retained; raw values, no interpolation.`,
      readZh: ['创业申请是劳动力市场与小微企业活力的高频先行指标，可对照失业率、招聘广告、消费与利率。'],
      readEn: ['Business applications are a high-frequency leading indicator of labour-market and small-business dynamism; pair with unemployment, job postings, spending and rates.'],
      limitsZh: ['BFS 统计的是“申请”而非实际成立企业；申请可因政策、费用或线上注册便利而跳变；季调版与周度非季调版口径不同，不可直接比较水平；初值会修订。'],
      limitsEn: ['BFS counts applications, not actual employer births; applications can jump on policy, fees or online filing; SA and weekly NSA differ in concept and levels; initial values are revised.'],
      code: `FRED/${d.fredId}`, rawFile: raw.rawFile, rawSha256: raw.rawSha256, sourceId: 'census-bfs',
      series: [{ key: 'us', nameZh: '美国', nameEn: 'United States', unitZh: d.unitZh, unitEn: d.unitEn, points: d.rows.map(([date, v]) => [date, Number(v)]) }]
    }));
  }
}

// ---------- 4) FAOSTAT — crop production (Maize / Wheat / Rice), 12 major producers ----------
{
  const zipName = 'faostat-crops.zip';
  const zipPath = path.join(RAW, zipName);
  if (!fs.existsSync(zipPath)) {
    const buf = await fetchBuf('https://bulks-faostat.fao.org/production/Production_Crops_Livestock_E_All_Data_(Normalized).zip');
    fs.writeFileSync(zipPath, buf);
  }
  const subsetPath = path.join(RAW, 'faostat-crops-subset.json');
  execFileSync('python', [path.join(ROOT, 'scripts', 'extract-faostat-crops.py'), zipPath, subsetPath], { stdio: 'inherit' });
  const subset = JSON.parse(fs.readFileSync(subsetPath, 'utf8'));
  const rawBytes = fs.readFileSync(subsetPath);
  const rawInfo = { rawFile: `data/raw/${DATE}/faostat-crops-subset.json`, rawSha256: sha256(rawBytes) };
  const areaZh = { Argentina: '阿根廷', Australia: '澳大利亚', Brazil: '巴西', Canada: '加拿大', China: '中国', France: '法国', India: '印度', Indonesia: '印度尼西亚', Mexico: '墨西哥', 'Russian Federation': '俄罗斯', Ukraine: '乌克兰', 'United States of America': '美国' };
  const areaKey = { Argentina: 'argentina', Australia: 'australia', Brazil: 'brazil', Canada: 'canada', China: 'china', France: 'france', India: 'india', Indonesia: 'indonesia', Mexico: 'mexico', 'Russian Federation': 'russia', Ukraine: 'ukraine', 'United States of America': 'united-states' };
  const defs = [
    ['56', 'maize', '玉米', 'Maize'],
    ['15', 'wheat', '小麦', 'Wheat'],
    ['27', 'rice', '稻谷', 'Rice']
  ];
  for (const [itemCode, key, zh, en] of defs) {
    const series = subset.areas.map((area) => {
      const pts = subset.records.filter((r) => r.itemCode === itemCode && r.area === area).map((r) => [String(r.year), round(r.value, 0)]).sort((a, b) => a[0].localeCompare(b[0]));
      return { key: areaKey[area], nameZh: areaZh[area], nameEn: area, unitZh: '吨/年', unitEn: 'tonnes/year', points: pts };
    }).filter((x) => x.points.length > 0);
    console.log('FAOSTAT', key, series.length, series[0].points.length, series[0].points[0], series[0].points.at(-1));
    indicators.push(base({
      id: `faostat-${key}-production`, group: 'economy', frequency: 'annual', chartType: 'line-area',
      titleZh: `FAOSTAT ${zh}产量（12 个主要生产国，1961–2024，吨/年）`, titleEn: `FAOSTAT ${en} production (12 major producers, 1961–2024, tonnes/year)`,
      shortZh: `${zh}产量`, shortEn: `${en} production`, unitZh: '吨/年', unitEn: 'tonnes/year',
      sourceZh: `FAO — FAOSTAT Production: Crops and livestock products（${en}，Item ${itemCode}，Production，单位 t）`,
      sourceEn: `FAO — FAOSTAT Production: Crops and livestock products (${en}, Item ${itemCode}, Production, unit t)`,
      sourceUrl: 'https://www.fao.org/faostat/en/#data/QCL',
      licenseZh: 'FAO Statistical Database Terms of Use：自 2024-07-01 起原则上采用 CC BY 4.0（署名 FAO；如元数据另有更严格条款则从其规定）。FAOSTAT 作物产量数据来源为各国官方统计，部分可能为估算值。',
      licenseEn: 'FAO Statistical Database Terms of Use: from 2024-07-01, CC BY 4.0 by default (attribution FAO; more restrictive terms in metadata prevail). FAOSTAT crop production is based on national official statistics, partly estimated.',
      methodZh: `从 FAOSTAT Production_Crops_Livestock_E_All_Data_(Normalized).zip 原始 CSV 筛选 Item=${en}（代码 ${itemCode}）、Element=Production、单位 t、12 个主要生产国，保留 1961–2024 年原始值；不插值、不做汇总。`,
      methodEn: `Filtered the FAOSTAT Production_Crops_Livestock_E_All_Data_(Normalized).zip raw CSV to Item=${en} (code ${itemCode}), Element=Production, unit t, 12 major producers; retained raw annual values 1961–2024; no interpolation or aggregation.`,
      readZh: ['三大主粮产量是农业、食品价格、贸易和化肥/能源需求的核心实物量指标；适合与气候、粮食价格、出口和人口对照。'],
      readEn: ['Production of the three staple cereals anchors food-price, trade, fertiliser and energy-demand analysis; pair with climate, food prices, exports and population.'],
      limitsZh: ['产量为国家报告/估算的年度数据（含大陆口径；中国仅“China”大陆，不含港澳台），可能随数据修订更新；生产量不等于库存、消费量或出口量；未做单位换算。'],
      limitsEn: ['Annual production is nationally reported/estimated (China refers to the mainland only, excluding Hong Kong, Macao and Taiwan), revised over time; production is not stocks, consumption or exports; no unit conversion.'],
      code: `FAOSTAT/QCL/${itemCode}/Production`, sourceId: 'faostat', ...rawInfo, series
    }));
  }
}

// ---------- merge into snapshot 2026-12-30 ----------
const outDir = path.join(ROOT, 'data', 'snapshots', DATE);
fs.mkdirSync(outDir, { recursive: true });
const snapPath = path.join(outDir, 'indicators.json');
let existing = [];
if (fs.existsSync(snapPath)) { try { existing = JSON.parse(fs.readFileSync(snapPath, 'utf8')).indicators || []; } catch { existing = []; } }
const newIds = new Set(indicators.map((x) => x.id));
const merged = [...existing.filter((x) => !newIds.has(x.id)), ...indicators];
const snapshot = {
  schemaVersion: 'observatory-snapshot-v2', snapshotId: DATE, retrievedAt: new Date().toISOString(),
  source: 'Wave D1 + D2 + D2b + D3 + D4 high-confidence open sources (Indeed, TSA, Opportunity Insights, Treasury, Open-Meteo; ILOSTAT, AMECO, GGDC/PWT, UN WPP; OWID, Maddison 2023; IMF PortWatch, Wikimedia Pageviews; HM Land Registry, PRISM, Census BFS, FAOSTAT)',
  indicators: merged
};
fs.writeFileSync(snapPath, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
console.log(`WROTE ${indicators.length} Wave D4 indicators; snapshot total ${merged.length} -> ${snapPath}`);