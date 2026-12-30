// R81 / Wave C (2026-12-30): Ember yearly electricity data (global CSV release, last-modified 2026-12-01, data 1985–2025).
// Source URL (the old old object-storage host path now returns a 320-byte “file is no longer updated” notice pointing here):
//   https://files.ember-energy.org/public-downloads/generation/outputs/release_generation_yearly_global.csv
// Licence: Ember Data API docs / Electricity Data Explorer — all electricity data is published under CC BY 4.0; anyone may
// use it for any purpose (personal, commercial) with attribution to Ember (e.g. “Yearly electricity data, Ember”) and
// without adding legal/technological restrictions. Verified 2026-12-30 from Ember API docs and data explorer page.
// Raw file is the untouched 16.1 MB CSV (sha256 recorded in registry/snapshot).
// Run: node scripts/fetch-wave-r81-ember.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2026-12-30';
const RAW = path.join(ROOT, 'data', 'raw', DATE);
const PROXY = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '';
const UA = 'Mozilla/5.0 (51invest Data Observatory; research@51invest.com)';
const CURL = process.platform === 'win32' ? 'curl.exe' : 'curl';
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const URL_CSV = 'https://files.ember-energy.org/public-downloads/generation/outputs/release_generation_yearly_global.csv';
const RAW_NAME = 'ember-yearly-electricity-2026.csv';
const rawPath = path.join(RAW, RAW_NAME);

if (!fs.existsSync(rawPath) || fs.statSync(rawPath).size < 10 * 1024 * 1024) {
  console.log('downloading Ember yearly CSV…');
  const args = ['-L', '-s', '--compressed', '--fail', '--max-time', '300', '-A', UA, '-o', rawPath, URL_CSV];
  if (PROXY) args.splice(1, 0, '-x', PROXY);
  execFileSync(CURL, args, { stdio: 'inherit' });
}
const rawBuf = fs.readFileSync(rawPath);
if (rawBuf.length < 10 * 1024 * 1024) throw new Error(`Ember CSV too small: ${rawBuf.length} bytes`);

function parseCsv(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n') { row.push(cur); cur = ''; if (row.some((x) => x !== '')) rows.push(row); row = []; }
    else if (ch !== '\r') cur += ch;
  }
  if (cur !== '' || row.length) { row.push(cur); if (row.some((x) => x !== '')) rows.push(row); }
  return rows;
}
const rows = parseCsv(rawBuf.toString('utf8'));
const head = rows[0];
const col = (name) => { const i = head.indexOf(name); if (i < 0) throw new Error(`Ember CSV missing column ${name}`); return i; };
const C = { area: col('Area'), year: col('Year'), source: col('Electricity source'), gen: col('Generation (TWh)'), share: col('Share of generation (%)'), intensity: col('Emissions intensity (gCO2e/kWh)'), iso: col('ISO 3 code') };
const byKey = new Map();
for (const r of rows.slice(1)) {
  if (r.length < head.length - 2) continue;
  byKey.set(`${r[C.area]}|${r[C.source]}|${r[C.year]}`, r);
}
const num = (v) => { if (v === '' || v === null || v === undefined) return null; const n = Number(v); return Number.isFinite(n) ? n : null; };

const AREAS = [['World', '世界'], ['China', '中国'], ['United States', '美国'], ['EU', '欧盟'], ['India', '印度']];
const AREA4 = AREAS.slice(0, 4);
const SOURCES_MIX = [['Solar', '太阳能'], ['Wind', '风能'], ['Hydro', '水电'], ['Nuclear', '核能'], ['Coal', '煤炭'], ['Gas', '天然气']];
const GEN_CATS = [['Total generation', '总发电量'], ['Clean', '清洁能源'], ['Fossil', '化石燃料']];

function buildSeries(areaList, cats, colIdx) {
  const series = [];
  for (const [area, areaZh] of areaList) {
    for (const [cat, catZh] of cats) {
      const points = [];
      for (let y = 2000; y <= 2025; y++) {
        const r = byKey.get(`${area}|${cat}|${y}`);
        if (!r) continue;
        const v = num(r[colIdx]);
        if (v === null) continue;
        points.push([String(y), v]);
      }
      if (!points.length) { console.log(`  skip empty ${area}/${cat}`); continue; }
      const key = `${area.toLowerCase().replace(/\s+/g, '-')}-${cat.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      series.push({ key, nameZh: `${areaZh} · ${catZh}`, nameEn: `${area} · ${cat}`, points });
    }
  }
  return series;
}

const defs = [
  {
    id: 'ember-electricity-mix', titleZh: '全球电力结构：发电量来源占比（世界/中国/美国/欧盟，年度，2000–2025）', titleEn: 'Global electricity mix: share of generation by source (World / China / US / EU, annual, 2000–2025)',
    shortZh: '全球电力结构', shortEn: 'Global electricity mix', unitZh: '%（占发电量比例）', unitEn: '% of generation', chartType: 'line-area',
    series: buildSeries(AREA4, SOURCES_MIX, C.share),
    readZh: ['太阳能与风能的发电占比在 2000–2025 年间从边缘走向两位数，煤炭与核能占比变化则刻画各国能源转型路径的分化。', '可与 Ember 发电量与排放强度、IEA/能源数据、OECD 电力价格与气候数据对照，观察电力系统脱碳速度。'],
    readEn: ['Solar and wind shares moved from marginal to double digits over 2000–2025, while coal and nuclear shares trace diverging transition paths across economies.', 'Pair with Ember generation and emissions intensity, energy prices and climate data to study power-system decarbonisation.'],
    limitsZh: ['发电占比为各类电源发电量除以总发电量，四舍五入与口径调整可能使分项之和略偏离 100%；世界与欧盟为汇总区域，中国/美国为国家口径；部分年份为 Ember 依据官方数据补齐的估算值；2025 年为最新年度数据（Ember 每年更新，历史值会修订）；Ember 数据采用 CC BY 4.0，须署名 Ember。'],
    limitsEn: ['Shares divide each source by total generation; rounding and definition changes can make components sum slightly off 100%; World and EU are aggregate regions while China/US are national; some years are Ember estimates filled from official data; 2025 is the latest annual vintage (Ember updates and revises history); Ember data is CC BY 4.0 with attribution required.']
  },
  {
    id: 'ember-electricity-generation', titleZh: '全球发电量：总发电量、清洁能源与化石燃料（世界/中国/美国/欧盟，年度，2000–2025，TWh）', titleEn: 'Global electricity generation: total, clean and fossil (World / China / US / EU, annual, 2000–2025, TWh)',
    shortZh: '全球发电量', shortEn: 'Global power generation', unitZh: 'TWh（太瓦时）', unitEn: 'TWh', chartType: 'line-area',
    series: buildSeries(AREA4, GEN_CATS, C.gen),
    readZh: ['总发电量看电力需求增长，清洁能源（可再生能源+核能）与化石燃料的绝对量对比看替代是否真正发生——清洁占比上升可能同时伴随化石发电总量未降。', '可与 Ember 电力结构、排放强度及经济增速、数据中心/电动车用电等需求侧数据对照。'],
    readEn: ['Total generation tracks power demand; comparing the absolute levels of clean (renewables + nuclear) and fossil generation shows whether substitution is real — a rising clean share can coexist with flat or rising fossil output.', 'Pair with Ember electricity mix, emissions intensity and demand-side data (economic growth, data centres, EVs).'],
    limitsZh: ['清洁能源 = 可再生能源 + 核能（Ember 的 Clean 类别）；化石燃料 = 煤 + 气 + 其他化石；总发电量不等于终端用电（未扣输配损耗与厂用电）；世界/欧盟为区域汇总；2025 年为最新年度值且历史值会修订；Ember 数据 CC BY 4.0，须署名 Ember。'],
    limitsEn: ['Clean = renewables + nuclear (Ember Clean category); Fossil = coal + gas + other fossil; total generation is not final electricity consumption (line losses and own use not deducted); World/EU are aggregates; 2025 is the latest annual vintage subject to revision; Ember data is CC BY 4.0 with attribution.']
  },
  {
    id: 'ember-emissions-intensity', titleZh: '电力碳排放强度：每千瓦时发电排放（世界/中国/美国/欧盟/印度，年度，2000–2025，gCO2e/kWh）', titleEn: 'Power-sector emissions intensity: CO2e per kWh generated (World / China / US / EU / India, annual, 2000–2025, gCO2e/kWh)',
    shortZh: '电力碳排放强度', shortEn: 'Power emissions intensity', unitZh: 'gCO2e/kWh', unitEn: 'gCO2e/kWh', chartType: 'line-area',
    series: buildSeries(AREAS, [['Total generation', '全部发电']], C.intensity).map((s) => ({ ...s, nameZh: s.nameZh.replace(' · 全部发电', ''), nameEn: s.nameEn.replace(' · Total generation', '') })),
    readZh: ['排放强度把煤电占比高的电网（中国、印度）与水电/核能/天然气占比高的电网（欧盟、美国）区分开；强度下降可来自可再生扩张或煤改气。', '可与 Ember 电力结构、人均用电、碳价与 OECD 绿色增长指标对照，评估电力脱碳与气候目标差距。'],
    readEn: ['Emissions intensity separates coal-heavy grids (China, India) from hydro/nuclear/gas-heavy grids (EU, US); declines can come from renewables growth or coal-to-gas switching.', 'Pair with Ember electricity mix, per-capita electricity use, carbon prices and green-growth indicators to assess power decarbonisation.'],
    limitsZh: ['排放仅计发电环节直接 CO2e，不含上游燃料开采/运输与生命周期碳排放；强度为总排放除以总发电量；世界/欧盟为区域汇总；2025 年数据为 Ember 最新年度估计且会修订；Ember 数据 CC BY 4.0，须署名 Ember。'],
    limitsEn: ['Emissions cover direct power-generation CO2e only, excluding upstream fuel extraction/transport and lifecycle emissions; intensity divides total emissions by total generation; World/EU are aggregates; 2025 is Ember’s latest annual estimate subject to revision; Ember data is CC BY 4.0 with attribution.']
  }
];

const indicators = defs.map((d) => {
  const pts = d.series.reduce((a, s) => a + s.points.length, 0);
  console.log(`  ${d.id}: ${d.series.length} series, ${pts} points, ${d.series[0].points[0][0]}→${d.series[0].points.at(-1)[0]}`);
  return {
    id: d.id, group: 'economy', frequency: 'annual', chartType: d.chartType,
    titleZh: d.titleZh, titleEn: d.titleEn, shortZh: d.shortZh, shortEn: d.shortEn,
    unitZh: d.unitZh, unitEn: d.unitEn,
    sourceZh: 'Ember — Yearly Electricity Data（2026 年发布版；通过 Ember 公开 CSV 下载端点获取）',
    sourceEn: 'Ember — Yearly Electricity Data (2026 release; retrieved from Ember’s public CSV download endpoint)',
    sourceUrl: 'https://ember-energy.org/data/yearly-electricity-data/',
    licenseZh: 'Ember 数据许可：CC BY 4.0——任何个人或商业用途均可使用、复制、发布与改编，须注明来源为 Ember（如“Yearly electricity data, Ember”），不得附加额外法律或技术限制。本页为原始数据可视化，署名 Ember。',
    licenseEn: 'Ember data licence: CC BY 4.0 — anyone may use, reproduce, publish and adapt the data for personal or commercial purposes with attribution to Ember (e.g., “Yearly electricity data, Ember”) and without adding legal/technological restrictions. This page visualises the data with Ember attribution.',
    methodZh: `Ember 年度电力数据全球 CSV（release_generation_yearly_global.csv，last-modified 2026-12-01，16.1 MB，原始文件已保存并记录 sha256）；按 Area、Electricity source、Year 选取 2000–2025 年行，取 ${d.id === 'ember-emissions-intensity' ? 'Total generation 行的 Emissions intensity (gCO2e/kWh)' : d.id === 'ember-electricity-mix' ? 'Share of generation (%)' : 'Generation (TWh)'} 列；未修改数值、未插值、未派生；空白值跳过；Area 使用 World/China/United States/EU/India 官方区域命名。`,
    methodEn: `Ember yearly electricity global CSV (release_generation_yearly_global.csv, last-modified 2026-12-01, 16.1 MB, raw file archived with sha256); rows 2000–2025 selected by Area, Electricity source and Year, column ${d.id === 'ember-emissions-intensity' ? 'Emissions intensity (gCO2e/kWh) on the Total generation row' : d.id === 'ember-electricity-mix' ? 'Share of generation (%)' : 'Generation (TWh)'}; values unmodified, no interpolation or derivation; blank values skipped; Area uses Ember’s official World/China/United States/EU/India names.`,
    readZh: d.readZh, readEn: d.readEn, limitsZh: d.limitsZh, limitsEn: d.limitsEn,
    series: d.series, sourceId: 'ember-electricity', code: `EMBER/Yearly/${d.id.replace('ember-', '')}`,
    rawFile: `data/raw/${DATE}/${RAW_NAME}`, rawSha256: sha256(rawBuf),
    lastUpdated: '2026-12-01'
  };
});

const snapPath = path.join(ROOT, 'data', 'snapshots', DATE, 'indicators.json');
const snap = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
const newIds = new Set(indicators.map((x) => x.id));
snap.indicators = [...snap.indicators.filter((x) => !newIds.has(x.id)), ...indicators];
snap.retrievedAt = new Date().toISOString();
if (!/R81 Ember/.test(snap.source || '')) snap.source = `${snap.source}; R81 Ember yearly electricity data 2026 release (mix, generation, emissions intensity)`;
fs.writeFileSync(snapPath, JSON.stringify(snap, null, 2) + '\n', 'utf8');
console.log(`WROTE ${indicators.length} R81 Ember indicators; snapshot total ${snap.indicators.length}`);