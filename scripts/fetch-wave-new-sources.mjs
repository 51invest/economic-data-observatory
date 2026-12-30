// Fetch several additional public sources into temp JSON (no snapshot write).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2026-12-29';
const RAW = path.join(ROOT, 'data', 'raw', DATE);
fs.mkdirSync(RAW, { recursive: true });
const added = [];
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
const UA = { 'User-Agent': '51invest Data Observatory research@51invest.com' };
const get = async (url, opt = {}) => { const r = await fetch(url, { headers: { ...UA, ...(opt.headers || {}) }, ...opt, signal: AbortSignal.timeout(opt.timeout || 25000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.text(); };
function add(o) { added.push(o); console.log('ADD', o.id); }
// FRED new publishers
for (const [sid, pub, dataset, code, id, zh, en, unit, grp] of [
  ['philadelphiafed', 'Federal Reserve Bank of Philadelphia', 'Leading Index for the United States', 'USSLIND', 'phillyfed-leading-index', '费城联储美国领先指标', 'Philadelphia Fed Leading Index for the United States', '指数', 'economy'],
  ['stlouisfed', 'Federal Reserve Bank of St. Louis', 'St. Louis Fed Financial Stress Index', 'STLFSI4', 'stlouisfed-financial-stress', '圣路易斯联储金融压力指数', 'St. Louis Fed Financial Stress Index', '指数', 'global']
]) {
  try { const text = await get(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${code}`); const pts = text.trim().split(/\r?\n/).slice(1).map((l) => l.split(',')); const out = []; for (const p of pts) { const v = Number(p[1]); if (/^\d{4}-\d{2}-\d{2}$/.test(p[0] || '') && Number.isFinite(v)) out.push([p[0].slice(0, 7), Math.round(v * 100) / 100]); } if (out.length < 12) throw new Error('few points'); const rawName = `fred-${id}.csv`; fs.writeFileSync(path.join(RAW, rawName), text, 'utf8'); add({ id, group: grp, frequency: 'monthly', chartType: 'line-area', titleZh: zh, titleEn: en, shortZh: zh, shortEn: en, unitZh: unit, unitEn: unit, sourceZh: `${pub}（经 FRED ${code}，取数 ${DATE}）`, sourceEn: `${pub} via FRED ${code}, retrieved ${DATE}`, sourceUrl: `https://fred.stlouisfed.org/series/${code}`, licenseZh: `${pub} 公开数据，经 FRED 引用；非商业展示并署名。`, licenseEn: `${pub} public data via FRED citation; noncommercial display with attribution.`, methodZh: `FRED 序列 ${code} 月度值；空值不插值。`, methodEn: `FRED series ${code} monthly; nulls dropped.`, readZh: [zh], readEn: [en], limitsZh: ['仅作公开统计展示；序列定义与修订以原发布方为准。'], limitsEn: ['Public statistics display only; definitions and revisions per original publisher.'], series: [{ key: 'usa', nameZh: '美国', nameEn: 'United States', unitZh: unit, unitEn: unit, points: out }], sourceId: sid, code, rawFile: `data/raw/${DATE}/${rawName}`, rawSha256: sha(text) }); } catch (e) { console.log('FRED FAIL', id, e.message); }
}
// NASA POWER monthly climate for two cities
for (const [key, zh, en, lon, lat] of [['shanghai', '上海', 'Shanghai', 121.47, 31.23], ['beijing', '北京', 'Beijing', 116.41, 39.90]]) {
  try {
    const url = `https://power.larc.nasa.gov/api/temporal/monthly/point?parameters=T2M,PRECTOTCORR&community=RE&longitude=${lon}&latitude=${lat}&start=2000&end=2024&format=JSON`;
    const text = await get(url, { timeout: 35000 }); const j = JSON.parse(text); const params = j.properties?.parameter || {};
    for (const [pcode, zhp, enp, unit] of [['T2M', '气温', 'temperature', '°C'], ['PRECTOTCORR', '降水', 'precipitation', 'mm/day']]) {
      const obj = params[pcode]; if (!obj) continue; const pts = Object.entries(obj).filter(([k, v]) => /^\d{6}$/.test(k) && Number.isFinite(Number(v)) && Number(v) > -900).map(([k, v]) => [`${k.slice(0, 4)}-${k.slice(4, 6)}`, Math.round(Number(v) * 100) / 100]).sort((a, b) => a[0].localeCompare(b[0])); if (pts.length < 24) continue;
      const rawName = `nasa-power-${key}-${pcode}.json`; fs.writeFileSync(path.join(RAW, rawName), JSON.stringify({ [pcode]: obj }), 'utf8');
      add({ id: `nasa-power-${key}-${pcode.toLowerCase()}`, group: 'environment', frequency: 'monthly', chartType: 'line-area', titleZh: `${zh}${zhp}（NASA POWER）`, titleEn: `${en} ${enp} (NASA POWER)`, shortZh: `${zh}${zhp}`, shortEn: `${en} ${enp}`, unitZh: unit, unitEn: unit, sourceZh: `NASA POWER API（月度再分析/观测，${lat},${lon}，取数 ${DATE}）`, sourceEn: `NASA POWER API (monthly, ${lat},${lon}, retrieved ${DATE})`, sourceUrl: `https://power.larc.nasa.gov/data-access-viewer/`, licenseZh: 'NASA POWER 数据公开使用（美国 NASA 作品，公有领域；署名 NASA POWER）', licenseEn: 'NASA POWER public data (US government work, public domain; attribution NASA POWER)', methodZh: `NASA POWER 月度 ${pcode} 原始值，2000–2024；空值/缺测剔除。`, methodEn: `Raw monthly NASA POWER ${pcode}, 2000–2024; missing dropped.`, readZh: [zhp], readEn: [enp], limitsZh: ['再分析格点数据不等同于地面站实测；仅代表所选坐标网格。'], limitsEn: ['Reanalysis grid values are not station observations; represent selected grid cell only.'], series: [{ key, nameZh: zh, nameEn: en, unitZh: unit, unitEn: unit, points: pts }], sourceId: 'nasa-power', code: pcode, rawFile: `data/raw/${DATE}/${rawName}`, rawSha256: sha(text) });
    }
  } catch (e) { console.log('NASA POWER FAIL', key, e.message); }
}
// GDELT DOC timeline volumes for topic attention
for (const [term, zh, en] of [['inflation', '通胀', 'Inflation'], ['unemployment', '失业', 'Unemployment'], ['recession', '衰退', 'Recession'], ['artificial intelligence', '人工智能', 'Artificial intelligence']]) {
  try {
    const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(term)}&mode=timelinevol&format=json&timespan=5years`;
    const text = await get(url, { timeout: 25000 }); const j = JSON.parse(text); const series = j.timeline?.[0]?.series || j.timeline?.[0]?.data || []; const arr = Array.isArray(series) ? series : [];
    const pts = arr.map((p) => { const d = String(p.date || p.Date || '').replace(/^(\d{4})(\d{2})(\d{2}).*$/, '$1-$2-$3'); const v = Number(p.value ?? p.Value ?? p[0]); return /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(v) ? [d.slice(0, 7), Math.round(v * 1000) / 1000] : null; }).filter(Boolean);
    if (pts.length < 12) throw new Error('few points ' + pts.length);
    const rawName = `gdelt-${term.replace(/\s+/g, '-')}.json`; fs.writeFileSync(path.join(RAW, rawName), text, 'utf8');
    add({ id: `gdelt-${term.replace(/\s+/g, '-')}`, group: 'society', frequency: 'monthly', chartType: 'line-area', titleZh: `GDELT 关注度：${zh}`, titleEn: `GDELT attention volume: ${en}`, shortZh: `GDELT ${zh}`, shortEn: `GDELT ${en}`, unitZh: '报道量指数', unitEn: 'coverage volume', sourceZh: `GDELT DOC 2.0 API（timelinevol，关键词 ${term}，取数 ${DATE}）`, sourceEn: `GDELT DOC 2.0 API (timelinevol, term ${term}, retrieved ${DATE})`, sourceUrl: `https://www.gdeltproject.org/`, licenseZh: 'GDELT 公开数据，遵守 GDELT 使用条款并署名 GDELT Project。', licenseEn: 'GDELT public data with GDELT Project attribution under GDELT terms.', methodZh: `GDELT DOC API 5 年 timelinevol 原始月度值（按原始日期取前 7 位）；仅反映媒体报道量，不代表真实世界事件强度。`, methodEn: `GDELT DOC API 5-year timelinevol raw monthly values; media volume only, not real-world event intensity.`, readZh: ['媒体报道关注度'], readEn: ['Media coverage attention'], limitsZh: ['媒体报道量受媒体覆盖、语言和平台变化影响；不能当作客观事件频率。'], limitsEn: ['Coverage volume varies with media environment and language; not objective event frequency.'], series: [{ key: 'world', nameZh: '全球', nameEn: 'World', unitZh: '报道量指数', unitEn: 'coverage volume', points: pts }], sourceId: 'gdelt', code: term, rawFile: `data/raw/${DATE}/${rawName}`, rawSha256: sha(text) });
  } catch (e) { console.log('GDELT FAIL', term, e.message); }
}
const tmp = path.join(ROOT, 'data', 'tmp-new-sources.json'); fs.writeFileSync(tmp, JSON.stringify(added, null, 2) + '\n', 'utf8');
console.log('NEW SOURCES added', added.length, 'sources', [...new Set(added.map((x) => x.sourceId))].join(','));