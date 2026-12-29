// Fetch additional OWID grapher datasets into a temporary JSON for later merge.
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2026-12-29';
const RAW = path.join(ROOT, 'data', 'raw', DATE);
fs.mkdirSync(RAW, { recursive: true });
const SLUGS = [
  ['life-expectancy', '预期寿命（OWID）', 'Life expectancy (OWID)', 'society'],
  ['child-mortality', '5 岁以下儿童死亡率（OWID）', 'Under-5 child mortality (OWID)', 'society'],
  ['infant-mortality', '婴儿死亡率（OWID）', 'Infant mortality (OWID)', 'society'],
  ['maternal-mortality', '孕产妇死亡率（OWID）', 'Maternal mortality (OWID)', 'society'],
  ['fertility-rate', '总和生育率（OWID）', 'Fertility rate (OWID)', 'society'],
  ['population', '人口（OWID）', 'Population (OWID)', 'society'],
  ['population-growth', '人口增长率（OWID）', 'Population growth (OWID)', 'society'],
  ['urban-population', '城镇人口（OWID）', 'Urban population (OWID)', 'society'],
  ['gdp-per-capita-worldbank', '人均 GDP（世界银行，OWID）', 'GDP per capita (World Bank via OWID)', 'economy'],
  ['gdp-per-capita-maddison-project-database', '人均 GDP（Maddison，OWID）', 'GDP per capita (Maddison via OWID)', 'economy'],
  ['unemployment-rate', '失业率（OWID）', 'Unemployment rate (OWID)', 'economy'],
  ['labor-force-participation-rate', '劳动参与率（OWID）', 'Labor force participation rate (OWID)', 'economy'],
  ['female-labor-force-participation-rate', '女性劳动参与率（OWID）', 'Female labor force participation rate (OWID)', 'society'],
  ['co2-emissions-per-capita', '人均 CO₂ 排放（OWID）', 'CO₂ emissions per capita (OWID)', 'environment'],
  ['per-capita-energy-use', '人均能耗（OWID）', 'Energy use per capita (OWID)', 'environment'],
  ['renewable-electricity-generation', '可再生发电量（OWID）', 'Renewable electricity generation (OWID)', 'environment'],
  ['share-of-electricity-generation-renewables', '可再生发电占比（OWID）', 'Renewables share of electricity (OWID)', 'environment'],
  ['electricity-access', '通电率（OWID）', 'Electricity access (OWID)', 'society'],
  ['literacy-rate', '识字率（OWID）', 'Literacy rate (OWID)', 'society'],
  ['mean-years-of-schooling', '平均受教育年限（OWID）', 'Mean years of schooling (OWID)', 'society'],
  ['human-development-index', '人类发展指数（OWID）', 'Human Development Index (OWID)', 'society'],
  ['internet-users', '互联网使用率（OWID）', 'Internet users (OWID)', 'daily'],
  ['mobile-cellular-subscriptions', '移动电话订阅（OWID）', 'Mobile cellular subscriptions (OWID)', 'daily'],
  ['co2-concentration', '大气 CO₂ 浓度（OWID）', 'Atmospheric CO₂ concentration (OWID)', 'environment'],
  ['forest-area', '森林面积（OWID）', 'Forest area (OWID)', 'environment'],
  ['annual-deforestation', '年度森林损失（OWID）', 'Annual deforestation (OWID)', 'environment'],
  ['protected-areas', '保护区占比（OWID）', 'Protected areas share (OWID)', 'environment'],
  ['daily-caloric-supply', '日均热量供应（OWID）', 'Daily caloric supply (OWID)', 'daily'],
  ['cereal-yield', '谷物单产（OWID）', 'Cereal yield (OWID)', 'environment'],
  ['fertilizer-use', '化肥使用（OWID）', 'Fertilizer use (OWID)', 'environment'],
  ['international-tourist-arrivals', '国际旅游入境（OWID）', 'International tourist arrivals (OWID)', 'daily'],
  ['military-expenditure-gdp', '军费占 GDP（OWID）', 'Military expenditure (% GDP, OWID)', 'economy'],
  ['research-development-expenditure-gdp', '研发支出占 GDP（OWID）', 'R&D expenditure (% GDP, OWID)', 'economy'],
  ['patent-applications', '专利申请（OWID）', 'Patent applications (OWID)', 'economy'],
  ['government-debt-gdp', '政府债务占 GDP（OWID）', 'Government debt (% GDP, OWID)', 'economy'],
  ['tax-revenue-gdp', '税收占 GDP（OWID）', 'Tax revenue (% GDP, OWID)', 'economy'],
  ['agricultural-land', '农业用地（OWID）', 'Agricultural land (OWID)', 'environment'],
  ['freshwater-use', '淡水抽取（OWID）', 'Freshwater withdrawals (OWID)', 'environment'],
  ['carbon-intensity-electricity', '电力碳强度（OWID）', 'Carbon intensity of electricity (OWID)', 'environment'],
  ['air-pollution-deaths', '空气污染死亡（OWID）', 'Air pollution deaths (OWID)', 'society'],
  ['global-temperature-anomaly', '全球温度距平（OWID）', 'Global temperature anomaly (OWID)', 'environment']
];
function parseLine(line) {
  const out = []; let cur = ''; let q = false;
  for (let i = 0; i < line.length; i++) { const ch = line[i]; if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (ch === ',' && !q) { out.push(cur); cur = ''; } else cur += ch; }
  out.push(cur); return out;
}
const want = ['World', 'China', 'India', 'United States', 'European Union (27)'];
const keys = { World: ['world', '世界', 'World'], China: ['china', '中国', 'China'], India: ['india', '印度', 'India'], 'United States': ['usa', '美国', 'United States'], 'European Union (27)': ['eu', '欧盟', 'European Union'] };
const added = [];
for (const [slug, zh, en, group] of SLUGS) {
  try {
    const url = `https://ourworldindata.org/grapher/${slug}.csv`;
    const r = await fetch(url, { headers: { 'User-Agent': '51invest Data Observatory research@51invest.com' }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) { console.log('OWID skip', slug, r.status); continue; }
    const text = await r.text(); const lines = text.trim().split(/\r?\n/); if (lines.length < 4) { console.log('OWID skip', slug, 'empty'); continue; }
    const head = parseLine(lines[0]); const valCol = head.length - 1; const byEnt = new Map();
    for (let i = 1; i < lines.length; i++) {
      const p = parseLine(lines[i]); if (p.length <= valCol) continue; const ent = p[0], y = p[2]; const v = Number(p[valCol]);
      if (!/^\d{4}$/.test(y || '') || !Number.isFinite(v)) continue;
      if (!byEnt.has(ent)) byEnt.set(ent, []); byEnt.get(ent).push([y, Math.round(v * 1000) / 1000]);
    }
    const series = [];
    for (const ent of want) {
      const pts = (byEnt.get(ent) || []).sort((a, b) => a[0].localeCompare(b[0])); if (pts.length < 3) continue; const m = keys[ent];
      series.push({ key: m[0], nameZh: m[1], nameEn: m[2], unitZh: '原始单位', unitEn: 'original unit', points: pts });
    }
    if (series.length < 2) {
      const top = [...byEnt.entries()].filter(([, v]) => v.length >= 5).sort((a, b) => b[1].length - a[1].length).slice(0, 5);
      for (const [ent, pts] of top) series.push({ key: ent.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24), nameZh: ent, nameEn: ent, unitZh: '原始单位', unitEn: 'original unit', points: pts.sort((a, b) => a[0].localeCompare(b[0])) });
    }
    if (series.length < 2) { console.log('OWID skip', slug, 'few series'); continue; }
    const id = `owid-${slug}`;
    const rawName = `owid-${slug}.csv`; fs.writeFileSync(path.join(RAW, rawName), text, 'utf8');
    added.push({
      id, group, frequency: 'annual', chartType: 'line-area', titleZh: zh, titleEn: en, shortZh: zh, shortEn: en, unitZh: '原始单位', unitEn: 'original unit',
      sourceZh: `Our World in Data（Grapher 数据集 ${slug}，取数 ${DATE}；原始提供方见 OWID 页面）`, sourceEn: `Our World in Data (Grapher dataset ${slug}, retrieved ${DATE}; original provider on OWID page)`,
      sourceUrl: `https://ourworldindata.org/grapher/${slug}`, licenseZh: 'Our World in Data 整理数据，CC BY 4.0（署名 OWID 与原始提供方）', licenseEn: 'Our World in Data compilation, CC BY 4.0 (attribution OWID and original providers)',
      methodZh: `OWID Grapher 数据集 ${slug} 原始年度观察值；选取 World/China/India/US/EU 等主要序列，空值不插值。`, methodEn: `Raw annual observations from OWID Grapher dataset ${slug}; major series selected, nulls dropped, no interpolation.`,
      readZh: [zh], readEn: [en], limitsZh: ['OWID 为二次整理，原始口径与许可归属以数据集页面为准；国别覆盖与年份可能不一致。'], limitsEn: ['OWID is a secondary compilation; original definitions/licences on dataset page; coverage varies by country.'],
      series, sourceId: 'owid', code: slug, rawFile: `data/raw/${DATE}/${rawName}`, rawSha256: crypto.createHash('sha256').update(text).digest('hex')
    });
    console.log('OWID ADD', id, series.length);
  } catch (e) { console.log('OWID FAIL', slug, e.message); }
}
const tmp = path.join(ROOT, 'data', 'tmp-owid-more.json'); fs.writeFileSync(tmp, JSON.stringify(added, null, 2) + '\n', 'utf8');
console.log('OWID total added', added.length);