// Fetch indicators from additional World Bank datasets (each as its own sourceId) into temp JSON.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2026-12-29';
const RAW = path.join(ROOT, 'data', 'raw', DATE);
fs.mkdirSync(RAW, { recursive: true });
const UA = '51invest Data Observatory research@51invest.com';
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
const getJson = async (url, timeout = 25000) => { const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(timeout) }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); };
const COUNTRIES = ['WLD', 'CHN', 'IND', 'USA', 'EUU'];
const META = { WLD: ['world', '世界', 'World'], CHN: ['china', '中国', 'China'], IND: ['india', '印度', 'India'], USA: ['usa', '美国', 'United States'], EUU: ['eu', '欧盟', 'European Union'] };
const SOURCE_DEFS = [
  ['wgi', 3, 'Worldwide Governance Indicators', '全球治理指标'],
  ['ids', 6, 'International Debt Statistics', '国际债务统计'],
  ['eds', 12, 'Education Statistics', '教育统计'],
  ['gds', 14, 'Gender Statistics', '性别统计'],
  ['gem', 15, 'Global Economic Monitor', '全球经济监测'],
  ['hnp', 16, 'Health Nutrition and Population Statistics', '健康营养与人口统计'],
  ['job', 25, 'Jobs', '就业数据集'],
  ['gep', 27, 'Global Economic Prospects', '全球经济展望'],
  ['fdx', 28, 'Global Findex database', '全球金融普惠数据库'],
  ['gfd', 32, 'Global Financial Development', '全球金融发展'],
  ['se4', 35, 'Sustainable Energy for All', '人人享有可持续能源'],
  ['uhc', 58, 'Universal Health Coverage', '全民健康覆盖'],
  ['wac', 59, 'Wealth Accounts', '财富核算'],
  ['hci', 63, 'Human Capital Index', '人力资本指数'],
  ['lpi', 66, 'Logistics Performance Index', '物流绩效指数'],
  ['esg', 75, 'Environment, Social and Governance Data', '环境社会治理数据'],
  ['spi', 83, 'Statistical Performance Indicators', '统计绩效指标'],
  ['join', 86, 'Global Jobs Indicators Database', '全球就业指标数据库'],
  ['fpn', 88, 'Food Prices for Nutrition', '营养食物价格'],
  ['id4d', 89, 'Identification for Development', '身份与发展'],
  ['icp', 90, 'International Comparison Program 2021', '国际比较项目 2021'],
  ['ddh', 92, 'Disability Data Hub', '残疾数据枢纽'],
  ['gsp', 29, 'Social Protection and Labor', '社会保护与劳动'],
  ['snb', 5, 'Subnational Malnutrition Database', '次国家营养数据库'],
  ['sdg', 46, 'Sustainable Development Goals', '可持续发展目标']
];
function parseUnit(name) { const m = name.match(/\(([^()]{2,40})\)/g); const en = m ? m[m.length - 1].replace(/^\(|\)$/g, '') : 'original unit'; return { zh: /^[A-Za-z]/.test(en) ? en : '原始单位', en }; }
function groupFor(code, srcId) { if (srcId === 'wgi' || srcId === 'spi' || srcId === 'id4d') return 'society'; if (srcId === 'eds' || srcId === 'gds' || srcId === 'hci' || srcId === 'ddh' || srcId === 'join') return 'society'; if (srcId === 'hnp' || srcId === 'uhc' || srcId === 'fpn' || srcId === 'snb' || srcId === 'sdg') return 'society'; if (srcId === 'se4' || srcId === 'esg') return 'environment'; if (srcId === 'gfd' || srcId === 'fdx' || srcId === 'gem' || srcId === 'gep') return 'economy'; if (srcId === 'lpi') return 'daily'; return 'economy'; }
const added = [];
for (const [code, sid, datasetEn, datasetZh] of SOURCE_DEFS) {
  const sourceId = `worldbank-${code}`;
  let catalog = [];
  try {
    for (let page = 1; page <= 3; page++) {
      const j = await getJson(`https://api.worldbank.org/v2/source/${sid}/indicator?format=json&per_page=500&page=${page}`);
      if (!Array.isArray(j) || !Array.isArray(j[1]) || !j[1].length) break; catalog = catalog.concat(j[1]); if (page >= Number(j[0].pages || 1)) break;
    }
  } catch (e) { console.log('CAT FAIL', code, e.message); continue; }
  const candidates = catalog.filter((x) => x.id && x.name && !/^[A-Z0-9.]+\|/.test(x.name)).slice(0, 80);
  let addedThis = 0;
  for (const item of candidates) {
    if (addedThis >= 6) break;
    if (added.length >= 180) break;
    const indCode = item.id;
    const id = `wb-${code}-${indCode.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    if (added.some((x) => x.id === id)) continue;
    try {
      const data = await getJson(`https://api.worldbank.org/v2/country/${COUNTRIES.join(';')}/indicator/${indCode}?format=json&per_page=1000&date=1960:2025`);
      if (!Array.isArray(data) || !Array.isArray(data[1]) || !data[1].length) continue;
      const byIso = new Map(); const dates = new Set();
      for (const row of data[1]) { if (row.value === null || row.value === undefined) continue; const val = Number(row.value); if (!Number.isFinite(val)) continue; if (!byIso.has(row.countryiso3code)) byIso.set(row.countryiso3code, []); byIso.get(row.countryiso3code).push([String(row.date), val]); dates.add(String(row.date)); }
      const series = [];
      for (const iso of COUNTRIES) { const pts = (byIso.get(iso) || []); if (pts.length < 2) continue; pts.sort((a, b) => a[0].localeCompare(b[0])); const vals = pts.map((p) => p[1]); const range = Math.max(...vals) - Math.min(...vals); const dec = range > 500 || Math.max(...vals) > 5000 ? 0 : range < 1 ? 2 : 1; const rounded = pts.map(([d, v]) => [d, dec === 0 ? Math.round(v) : Math.round(v * 10 ** dec) / 10 ** dec]); const m = META[iso]; const { zh: uzh, en: uen } = parseUnit(item.name); series.push({ key: m[0], nameZh: m[1], nameEn: m[2], unitZh: uzh, unitEn: uen, points: rounded }); }
      if (series.length < 2) continue;
      let zhName = item.name; try { const z = await getJson(`https://api.worldbank.org/v2/zh/indicator/${indCode}?format=json`); const n = z?.[1]?.[0]?.name; if (n) zhName = n; } catch {}
      const isMonthly = [...dates].some((d) => /M\d{2}$/.test(d)); const freq = isMonthly ? 'monthly' : 'annual';
      const { zh: uzh, en: uen } = parseUnit(item.name);
      const rawText = JSON.stringify(data); const rawFile = `data/raw/${DATE}/wb-${code}-${indCode.replace(/[^A-Za-z0-9]+/g, '-')}.json`; fs.writeFileSync(path.join(ROOT, rawFile), rawText, 'utf8');
      added.push({ id, group: groupFor(indCode, code), frequency: freq, chartType: 'line-area', titleZh: `${datasetZh}：${zhName}`, titleEn: `${datasetEn}: ${item.name}`, shortZh: `${datasetZh}：${zhName}`, shortEn: `${datasetEn}: ${item.name}`, unitZh: uzh, unitEn: uen, sourceZh: `World Bank ${datasetEn}（指标 ${indCode}，经 World Bank API 取数 ${DATE}）`, sourceEn: `World Bank ${datasetEn} (indicator ${indCode}, retrieved via World Bank API ${DATE})`, sourceUrl: `https://data.worldbank.org/indicator/${indCode}`, licenseZh: 'World Bank Open Data，CC BY 4.0（署名 World Bank；注明是否修改）', licenseEn: 'World Bank Open Data, CC BY 4.0 (attribution World Bank; indicate changes)', methodZh: `World Bank ${datasetEn} 指标 ${indCode} 原始观察值；选取 World/China/India/US/EU 序列；空值不插值。`, methodEn: `Raw observations of World Bank ${datasetEn} indicator ${indCode}; World/China/India/US/EU series; nulls dropped, no interpolation.`, readZh: [zhName], readEn: [item.name], limitsZh: ['World Bank 二次整理数据集，原始口径/年份覆盖/修订以数据集页面为准；国家间口径差异可能存在。'], limitsEn: ['World Bank compilation; definitions, coverage and revisions on dataset page; cross-country comparability varies.'], series, sourceId, code: indCode, rawFile, rawSha256: sha(rawText) });
      addedThis++;
    } catch {}
  }
  console.log('WB dataset', code, 'added', addedThis);
}
const tmp = path.join(ROOT, 'data', 'tmp-wb-datasets.json'); fs.writeFileSync(tmp, JSON.stringify(added, null, 2) + '\n', 'utf8');
console.log('WB datasets total added', added.length, 'sources', new Set(added.map((x) => x.sourceId)).size);