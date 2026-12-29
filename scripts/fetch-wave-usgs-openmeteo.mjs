// Add USGS global M≥5 earthquake annual counts and Open-Meteo city mean temperatures.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2026-12-29';
const RAW = path.join(ROOT, 'data', 'raw', DATE);
const SNAP = path.join(ROOT, 'data', 'snapshots', DATE, 'indicators.json');
fs.mkdirSync(RAW, { recursive: true });
const snap = JSON.parse(fs.readFileSync(SNAP, 'utf8'));
const reg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data-sources', 'registry.json'), 'utf8'));
const srcMap = new Map(reg.sources.map((s) => [s.sourceId, s]));
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
const add = [];
const UA = { 'User-Agent': '51invest Data Observatory research@51invest.com' };

// USGS earthquake counts (M>=5, global, annual)
try {
  const pts = [];
  const raw = {};
  for (let y = 1970; y <= 2025; y++) {
    const url = `https://earthquake.usgs.gov/fdsnws/event/1/count?starttime=${y}-01-01&endtime=${y}-12-31&minmagnitude=5`;
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(25000) });
    if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + y);
    const n = Number((await r.text()).trim());
    if (!Number.isFinite(n)) throw new Error('bad count ' + y);
    pts.push([String(y), n]); raw[y] = n;
  }
  const rawText = JSON.stringify(raw, null, 2) + '\n';
  fs.writeFileSync(path.join(RAW, 'usgs-earthquakes-m5.json'), rawText, 'utf8');
  add.push({
    id: 'usgs-earthquakes-m5', group: 'environment', titleZh: '全球 5 级以上地震年次数', titleEn: 'Global earthquakes M≥5 per year',
    shortZh: '全球 M≥5 地震', shortEn: 'Global M≥5 quakes', unitZh: '次/年', unitEn: 'events/year', frequency: 'annual',
    sourceZh: `USGS Earthquake Hazards Program（ANSS Comprehensive Catalog，API 取数 ${DATE}）`, sourceEn: `USGS Earthquake Hazards Program (ANSS ComCat, retrieved ${DATE})`,
    sourceUrl: 'https://earthquake.usgs.gov/earthquakes/search/', licenseZh: 'USGS 美国政府作品（公有领域；署名 USGS）', licenseEn: 'USGS U.S. government work (public domain; attribution USGS)',
    methodZh: '按年统计全球震级 M≥5.0 的地震事件数（USGS ComCat count API）；空值不插值。', methodEn: 'Annual count of global earthquakes with magnitude ≥5.0 from the USGS ComCat count API; no interpolation.',
    readZh: ['全球每年 5 级以上地震发生次数'], readEn: ['Annual number of global M≥5 earthquakes'], limitsZh: ['地震台网覆盖改善与震级标定修订会影响早期计数；计数不等于灾害损失。'], limitsEn: ['Improved network coverage and magnitude revisions affect early counts; counts are not disaster losses.'],
    chartType: 'line-area', series: [{ key: 'world', nameZh: '全球', nameEn: 'World', unitZh: '次/年', unitEn: 'events/year', points: pts }],
    rawFile: `data/raw/${DATE}/usgs-earthquakes-m5.json`, rawSha256: sha(rawText), sourceId: 'usgs'
  });
  console.log('USGS quakes', pts.length);
} catch (e) { console.log('USGS FAIL', e.message); }

// Open-Meteo city annual mean temperatures
try {
  const cities = [
    ['shanghai', '上海', 'Shanghai', 31.23, 121.47],
    ['newyork', '纽约', 'New York', 40.71, -74.01],
    ['london', '伦敦', 'London', 51.51, -0.13],
    ['tokyo', '东京', 'Tokyo', 35.68, 139.69]
  ];
  const series = [];
  const raw = {};
  for (const [key, zh, en, lat, lon] of cities) {
    const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&start_date=1980-01-01&end_date=2025-12-31&daily=temperature_2m_mean&timezone=auto`;
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(45000) });
    if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + key);
    const j = await r.json();
    const times = j.daily?.time || [], vals = j.daily?.temperature_2m_mean || [];
    const byYear = new Map();
    for (let i = 0; i < times.length; i++) { if (vals[i] == null) continue; const y = String(times[i]).slice(0, 4); if (!byYear.has(y)) byYear.set(y, []); byYear.get(y).push(Number(vals[i])); }
    const pts = [...byYear.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([y, arr]) => [y, Math.round(arr.reduce((a, b) => a + b, 0) / arr.length * 10) / 10]);
    if (pts.length < 20) throw new Error('few points ' + key);
    series.push({ key, nameZh: zh, nameEn: en, unitZh: '°C', unitEn: '°C', points: pts });
    raw[key] = { latitude: lat, longitude: lon, source: 'Open-Meteo ERA5 archive', url, daily: j.daily };
    console.log('OPENMETEO', key, pts.length);
  }
  const rawText = JSON.stringify(raw);
  fs.writeFileSync(path.join(RAW, 'openmeteo-city-temp.json'), rawText, 'utf8');
  add.push({
    id: 'openmeteo-city-temperature', group: 'environment', titleZh: '城市年平均气温（上海/纽约/伦敦/东京）', titleEn: 'City annual mean temperature (Shanghai, New York, London, Tokyo)',
    shortZh: '城市年均气温', shortEn: 'City mean temperature', unitZh: '°C', unitEn: '°C', frequency: 'annual',
    sourceZh: `Open-Meteo Historical Weather API（ERA5 再分析，取数 ${DATE}）`, sourceEn: `Open-Meteo Historical Weather API (ERA5 reanalysis, retrieved ${DATE})`,
    sourceUrl: 'https://open-meteo.com/en/docs/historical-weather-api', licenseZh: 'Open-Meteo 公开数据，CC BY 4.0（署名 Open-Meteo；原始再分析数据 ERA5/Copernicus 署名）', licenseEn: 'Open-Meteo public data, CC BY 4.0 (attribution Open-Meteo; underlying ERA5/Copernicus attribution)',
    methodZh: '按日取 Open-Meteo 气象站网格点 2 米平均气温，按自然年求日均值；空值不插值。', methodEn: 'Daily 2 m mean temperature from the Open-Meteo grid point, averaged by calendar year; nulls dropped.',
    readZh: ['四座城市 1980 年以来年平均气温'], readEn: ['Annual mean temperature since 1980 for four cities'], limitsZh: ['网格点不等同于整座城市或国家平均；再分析数据与地面站观测存在偏差。'], limitsEn: ['A grid point is not a city or country average; reanalysis differs from station observations.'],
    chartType: 'line-area', series, rawFile: `data/raw/${DATE}/openmeteo-city-temp.json`, rawSha256: sha(rawText), sourceId: 'openmeteo'
  });
} catch (e) { console.log('OPENMETEO FAIL', e.message); }

const ids = new Set(add.map((x) => x.id));
snap.indicators = [...snap.indicators.filter((x) => !ids.has(x.id)), ...add];
snap.note += ` 追加 USGS 地震计数与 Open-Meteo 城市气温；2026-12-29 快照共 ${snap.indicators.length} 项。`;
fs.writeFileSync(SNAP, JSON.stringify(snap, null, 2) + '\n', 'utf8');

// Append source definitions to ledger build script (idempotent via registry rebuild script reading SOURCES map).
console.log('added', add.map((x) => x.id).join(', '), 'snapshot', snap.indicators.length, 'overall', snap.indicators.length + 29);