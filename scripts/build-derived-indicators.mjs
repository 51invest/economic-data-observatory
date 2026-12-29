// Deterministic derived indicators (YoY % and first-year=100 index) from WDI series.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SNAP = path.join(ROOT, 'data', 'snapshots', '2026-12-29', 'indicators.json');
const snap = JSON.parse(fs.readFileSync(SNAP, 'utf8'));
const year = (d) => /^\d{4}/.test(String(d)) ? String(d).slice(0, 4) : null;
const derived = [];
const wdi = snap.indicators.filter((x) => (x.sourceId === 'worldbank-wdi' || /World Development Indicators|WDI/.test(`${x.sourceZh || ''} ${x.sourceEn || ''}`)) && Array.isArray(x.series) && x.series.some((s) => (s.points || []).filter((p) => year(p[0]) && Number.isFinite(Number(p[1]))).length >= 8)).slice(0, 240);
for (const o of wdi) {
  const yoySeries = []; const idxSeries = [];
  for (const s of o.series || []) {
    const byY = new Map();
    for (const [d, v] of s.points || []) { const y = year(d); const n = Number(v); if (y && Number.isFinite(n)) byY.set(y, n); }
    const ys = [...byY.keys()].sort();
    const yPts = []; const iBase = byY.get(ys[0]);
    const iPts = [];
    for (const y of ys) {
      const v = byY.get(y);
      const prev = byY.get(String(Number(y) - 1));
      if (prev != null && prev !== 0 && Number.isFinite(prev)) yPts.push([y, Math.round(((v - prev) / Math.abs(prev)) * 100 * 100) / 100]);
      if (iBase && iBase !== 0) iPts.push([y, Math.round((v / iBase) * 1000) / 10]);
    }
    if (yPts.length >= 3) yoySeries.push({ ...s, unitZh: '%', unitEn: '%', points: yPts });
    if (iPts.length >= 3) idxSeries.push({ ...s, unitZh: '指数（首年=100）', unitEn: 'index (first year=100)', points: iPts });
  }
  if (yoySeries.length) derived.push({
    ...o, sourceId: 'worldbank-wdi', id: `d-${o.id}-yoy`, frequency: 'annual', titleZh: `${o.titleZh}：同比变化`, titleEn: `${o.titleEn}: YoY change`, shortZh: `${o.shortZh}（同比）`, shortEn: `${o.shortEn} YoY`,
    unitZh: '%', unitEn: '%', methodZh: `本站派生：基于原始指标 ${o.id} 的年度序列，按每个序列计算同比变化率 (本期-上年)/|上年|×100；上年缺失或为 0 时跳过，不插值。`, methodEn: `Derived by 51invest from original indicator ${o.id}: year-over-year change (v_t-v_{t-1})/|v_{t-1}|*100 per series; skipped when prior year missing or zero; no interpolation.`,
    licenseZh: `${o.licenseZh}（本站确定性数学派生计算，原数据许可不变）`, licenseEn: `${o.licenseEn} (deterministic derivation by 51Invest; original data licence unchanged)`,
    readZh: ['原序列的年度变化率（%）'], readEn: ['Annual rate of change of the underlying series (%)'], limitsZh: [...(o.limitsZh || []), '派生指标为本站计算，非原始发布方口径；跨越口径修订时同比可能跳变。'], limitsEn: [...(o.limitsEn || []), 'Derived by 51Invest, not an official series; definition revisions can cause jumps.'],
    derivedFrom: [o.id], formula: 'yoy_pct = (v_t - v_{t-1}) / |v_{t-1}| * 100', version: 'v1.0', series: yoySeries
  });
  if (idxSeries.length) derived.push({
    ...o, sourceId: 'worldbank-wdi', id: `d-${o.id}-idx`, frequency: 'annual', titleZh: `${o.titleZh}：指数（首年=100）`, titleEn: `${o.titleEn}: index (first year=100)`, shortZh: `${o.shortZh}（指数）`, shortEn: `${o.shortEn} index`,
    unitZh: '指数（首年=100）', unitEn: 'index (first year=100)', methodZh: `本站派生：基于原始指标 ${o.id} 的年度序列，按每个序列首个非空年份=100 归一化，不插值。`, methodEn: `Derived by 51invest from original indicator ${o.id}: each series normalised to its first available year = 100; no interpolation.`,
    licenseZh: `${o.licenseZh}（本站确定性数学派生计算，原数据许可不变）`, licenseEn: `${o.licenseEn} (deterministic derivation by 51Invest; original data licence unchanged)`,
    readZh: ['相对首年水平的长期变化'], readEn: ['Long-run change relative to first year'], limitsZh: [...(o.limitsZh || []), '派生指数仅用于相对比较，首年选择会影响数值。'], limitsEn: [...(o.limitsEn || []), 'Derived index for relative comparison only; choice of base year affects values.'],
    derivedFrom: [o.id], formula: 'index = v_t / v_first * 100', version: 'v1.0', series: idxSeries
  });
}
const ids = new Set(derived.map((x) => x.id));
snap.indicators = [...snap.indicators.filter((x) => !ids.has(x.id)), ...derived];
snap.note += ` 追加派生指标 ${derived.length} 项（基于 ${wdi.length} 个 WDI 指标，每个生成同比与首年=100 指数）；2026-12-29 快照共 ${snap.indicators.length} 项。`;
fs.writeFileSync(SNAP, JSON.stringify(snap, null, 2) + '\n', 'utf8');
console.log('derived', derived.length, 'from', wdi.length, 'snapshot', snap.indicators.length, 'overall', snap.indicators.length + 29);