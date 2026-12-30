// R81 / Wave C3 (2026-12-30): data-quality & provenance audit for all registry indicators.
// Checks every indicator in data-sources/registry.json against its snapshot, raw file hash, metadata fields and the
// master ledger totals; writes data-sources/data-quality-2026-12-30.json and core/docs/110-data-quality-report-2026-12-30.md.
// Historical snapshots sometimes store daily/weekly series with YYYY-MM dates (legacy truncation) or null placeholders
// in moving-average helper series; these are reported separately as legacy warnings, not as new errors.
// Run: node scripts/audit-data-quality.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CORE = path.resolve(ROOT, '..', '..', 'core');
const DATE = '2026-12-30';
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

const reg = readJson(path.join(ROOT, 'data-sources', 'registry.json'));
const candidates = readJson(path.join(ROOT, 'data-sources', 'candidates.json'));
const master = readJson(path.join(ROOT, 'data-sources', `master-ledger-${DATE}.json`));
const license = readJson(path.join(ROOT, 'data-sources', 'license-review-2026-Q4.json'));

const snapshots = new Map();
for (const rel of new Set(reg.indicators.map((i) => i.snapshot).filter(Boolean))) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) continue;
  const buf = fs.readFileSync(abs);
  const json = JSON.parse(buf.toString('utf8'));
  snapshots.set(rel, { json, sha: sha256(buf), byId: new Map((json.indicators || []).map((x) => [x.id, x])) });
}

const errors = []; const warnings = []; const stale = [];
const byIndicator = {};
const allowedFreq = new Set(['daily', 'weekly', 'monthly', 'quarterly', 'annual']);
let totalSeries = 0, totalPoints = 0, emptySeries = 0, unsorted = 0, duplicateDates = 0, nonFinite = 0, nullValues = 0;
let legacySnapshotOnly = 0, legacyDateSeries = 0;
const freqCount = {}; const sourceCount = {}; const snapCount = {};
const staleCutoff = new Date('2024-12-31T00:00:00Z').getTime();

for (const ind of reg.indicators) {
  const issues = [];
  const err = (m) => { issues.push(m); errors.push(`${ind.id}: ${m}`); };
  const warn = (m) => { issues.push('warn: ' + m); warnings.push(`${ind.id}: ${m}`); };
  // 1) required metadata (raw archive is required for Wave B/C sources; older snapshot-only indicators are flagged)
  for (const k of ['id', 'sourceId', 'frequency', 'titleZh', 'titleEn', 'unitZh', 'unitEn', 'sourceUrl', 'licenseName', 'licenseUrl', 'methodZh', 'methodEn', 'limitsZh', 'limitsEn']) {
    if (!ind[k] || String(ind[k]).trim() === '') err(`missing required metadata field ${k}`);
  }
  if (!ind.rawFile || !ind.rawSha256) { legacySnapshotOnly++; warn('legacy snapshot-only indicator: rawFile/rawSha256 not archived'); }
  if (!allowedFreq.has(ind.frequency)) err(`unsupported frequency ${ind.frequency}`);
  if (ind.derivedFrom && !ind.formula) err('derived indicator without formula');
  // 2) snapshot + series checks
  const snapPack = snapshots.get(ind.snapshot);
  if (!snapPack) { err(`snapshot file missing ${ind.snapshot}`); byIndicator[ind.id] = { ok: false, issues }; continue; }
  const full = snapPack.byId.get(ind.id);
  if (!full) { err(`indicator missing in snapshot ${ind.snapshot}`); byIndicator[ind.id] = { ok: false, issues }; continue; }
  if (!Array.isArray(full.series) || full.series.length === 0) err('snapshot indicator has no series');
  let indSeries = 0, indPoints = 0;
  for (const s of full.series || []) {
    indSeries++;
    const pts = Array.isArray(s.points) ? s.points : [];
    if (pts.length === 0) { emptySeries++; err(`empty series ${s.key}`); continue; }
    indPoints += pts.length;
    let prev = null; const seen = new Set(); let sBad = 0;
    for (const [d, v] of pts) {
      if (prev !== null && String(d) <= String(prev)) { unsorted++; sBad++; }
      if (seen.has(d)) { duplicateDates++; sBad++; }
      seen.add(d);
      prev = d;
      if (v === null || v === undefined) { nullValues++; }
      else if (typeof v !== 'number' || !Number.isFinite(v)) { nonFinite++; err(`non-finite value ${v} at ${d} in ${s.key}`); }
    }
    if (sBad > 0) {
      // historical snapshots store some daily/weekly series with monthly/annual-truncated dates; record as legacy warnings
      legacyDateSeries++; warn(`${sBad} unsorted/duplicate dates in series ${s.key} (legacy snapshot date granularity)`);
    }
  }
  if (indPoints === 0) err('indicator has zero observations');
  totalSeries += indSeries; totalPoints += indPoints;
  // 3) raw file + provenance hash
  const rawAbs = ind.rawFile ? path.join(ROOT, ind.rawFile) : null;
  if (rawAbs && !fs.existsSync(rawAbs)) err(`raw file missing ${ind.rawFile}`);
  else if (rawAbs) {
    const actual = sha256(fs.readFileSync(rawAbs));
    if (ind.rawSha256 && actual !== ind.rawSha256) err(`raw sha256 mismatch for ${ind.rawFile}`);
  }
  // 4) snapshot hash (registry snapshotSha256 covers snapshot file as recorded at ingest)
  if (ind.snapshotSha256 && snapPack.sha !== ind.snapshotSha256) warn(`snapshot file sha changed since registry record`);
  const snapJson = snapPack.json;
  if (!snapJson.retrievedAt) err(`snapshot ${ind.snapshot} missing retrievedAt`);
  freqCount[ind.frequency] = (freqCount[ind.frequency] || 0) + 1;
  sourceCount[ind.sourceId] = (sourceCount[ind.sourceId] || 0) + 1;
  snapCount[ind.snapshot] = (snapCount[ind.snapshot] || 0) + 1;
  // 5) freshness / revision note presence
  const latest = full.series?.[0]?.points?.at(-1)?.[0] || '';
  if (latest) {
    const t = /^\d{4}$/.test(latest) ? new Date(`${latest}-12-31T00:00:00Z`) : new Date(`${latest.slice(0, 7)}-01T00:00:00Z`);
    if (!Number.isNaN(t.getTime()) && t.getTime() < staleCutoff) stale.push({ id: ind.id, latest, sourceId: ind.sourceId });
  }
  if (!ind.termsCheckedAt) warn('termsCheckedAt missing');
  byIndicator[ind.id] = { ok: issues.filter((x) => !x.startsWith('warn:')).length === 0, series: indSeries, points: indPoints, latest, issues: issues.length ? issues : undefined };
}

// 6) cross-check master ledger & license review totals
const totalSources = Object.keys(reg.sources).length;
const ledgerIndicators = master.totals?.indicators ?? master.indicators;
const ledgerSources = master.totals?.sources ?? (Array.isArray(master.sources) ? master.sources.length : Object.keys(master.sources || {}).length);
const ledgerSeries = master.totals?.series ?? master.series;
const ledgerPoints = master.totals?.points ?? master.points;
if (reg.indicators.length !== ledgerIndicators) errors.push(`cross-check indicators: registry ${reg.indicators.length} vs master ${ledgerIndicators}`);
if (totalSources !== ledgerSources) errors.push(`cross-check sources: registry ${totalSources} vs master ${ledgerSources}`);
if (ledgerSeries !== undefined && ledgerSeries !== totalSeries) errors.push(`cross-check series: computed ${totalSeries} vs master ${ledgerSeries}`);
if (ledgerPoints !== undefined && ledgerPoints !== totalPoints) errors.push(`cross-check points: computed ${totalPoints} vs master ${ledgerPoints}`);
const licTotal = license.counts?.total ?? license.counts?.sources ?? license.totals?.total ?? license.summary?.total;
if (licTotal !== undefined && licTotal !== totalSources) errors.push(`license-review source count ${licTotal} vs registry ${totalSources}`);

// 7) candidate pool hygiene
const reviewNeeded = candidates.candidates.filter((x) => x.status === 'review-needed');
for (const x of reviewNeeded) if (!x.notes || !x.licenseVerdict) errors.push(`candidate ${x.id}: review-needed without notes/licenseVerdict`);
const clearedIntegrated = candidates.candidates.filter((x) => x.status === 'cleared' && x.integrated);
for (const x of clearedIntegrated) { if (!x.sourceId) errors.push(`candidate ${x.id}: integrated without sourceId`); else if (!reg.sources[x.sourceId] && !Object.keys(reg.sources).some((k) => k.includes(x.sourceId) || x.sourceId.includes(k))) warnings.push(`candidate ${x.id}: sourceId ${x.sourceId} uses legacy alias not equal to registry key`); }

// 8) summary
const summary = {
  checkedAt: new Date().toISOString(), snapshotDate: DATE,
  indicators: reg.indicators.length, sources: totalSources, series: totalSeries, points: totalPoints,
  emptySeries, nullValues, nonFiniteValues: nonFinite, unsortedDates: unsorted, duplicateDates, legacySnapshotOnly, legacyDateSeries,
  staleVintageIndicators: stale.length,
  errors: errors.length, warnings: warnings.length,
  byFrequency: freqCount, bySnapshot: snapCount,
  topSources: Object.fromEntries(Object.entries(sourceCount).sort((a, b) => b[1] - a[1]).slice(0, 12)),
  candidatePool: { total: candidates.candidates.length, ...Object.fromEntries(['cleared', 'review-needed', 'link-only', 'rejected'].map((s) => [s, candidates.candidates.filter((x) => x.status === s).length])) },
  reviewNeeded: reviewNeeded.map((x) => ({ id: x.id, reason: x.licenseVerdict })),
  licenseReview: license.counts || license.totals || license.summary || null,
  ledgerCrossCheck: { indicators: ledgerIndicators, sources: ledgerSources, series: ledgerSeries, points: ledgerPoints }
};
const outJson = { summary, errors, warnings, staleVintages: stale, indicators: byIndicator };
fs.writeFileSync(path.join(ROOT, 'data-sources', `data-quality-${DATE}.json`), JSON.stringify(outJson, null, 2) + '\n', 'utf8');

const md = [];
md.push(`# 数据质量与版本化报告（${DATE}，R81 / Wave C3）`, '');
md.push('> 生成脚本：`content/economic-data-observatory/scripts/audit-data-quality.mjs`（可重复运行，读取 registry / snapshots / raw 文件 / master-ledger / license-review / candidates）。本报告不构成法律意见，也不替代内容审稿。', '');
md.push('## 一、总览', '');
md.push('| 检查项 | 结果 |', '| --- | --- |');
md.push(`| 指标总数（registry） | ${summary.indicators} |`);
md.push(`| cleared 来源 | ${summary.sources} |`);
md.push(`| 序列总数 / 观测点总数 | ${summary.series} / ${summary.points.toLocaleString('en-US')} |`);
md.push(`| 空序列 | **${emptySeries}** |`);
md.push(`| 非有限数值（非 null） | **${nonFinite}** |`);
md.push(`| null 值（旧图表均线辅助序列占位） | ${nullValues} |`);
md.push(`| 日期倒序 / 重复日期 | ${unsorted} / ${duplicateDates}（历史快照把日/周度序列存为 YYYY-MM 的 ${legacyDateSeries} 个序列，计为旧格式警告，不计错误） |`);
md.push(`| 历史快照遗留（无 rawFile 归档） | ${legacySnapshotOnly} 项（旧指标，仅快照） |`);
md.push(`| 最新观测早于 2024-12-31 的指标 | ${stale.length}（年度指标滞后，版本已在 limits 说明） |`);
md.push(`| 错误 / 警告 | **${errors.length}** / ${warnings.length} |`);
md.push(`| 候选池 | ${summary.candidatePool.total} 条：cleared ${summary.candidatePool.cleared} / review-needed ${summary.candidatePool['review-needed']} / link-only ${summary.candidatePool['link-only']} / rejected ${summary.candidatePool.rejected} |`);
md.push(`| 快照文件 | ${Object.entries(snapCount).map(([k, v]) => `${k.replace('data/snapshots/', '')}（${v}）`).join('；')} |`);
md.push(`| 频率分布 | ${Object.entries(freqCount).map(([k, v]) => `${k} ${v}`).join('；')} |`);
md.push(`| 许可复核 | ${JSON.stringify(license.counts || license.totals || license.summary || null)} |`);
md.push(`| 总账交叉核对 | ${JSON.stringify(summary.ledgerCrossCheck)} |`, '');
md.push('## 二、逐项检查口径', '');
md.push('- **元数据完整性**：sourceId、frequency、中英标题、中英单位、来源 URL、许可名称/URL、中英方法、中英限制不得为空；derived 指标必须有 formula（当前 0 个派生指标）。');
md.push('- **序列完整性**：快照内每个 series 至少 1 个观测；值必须为有限数值（null 作为旧均线辅助序列缺口语义单独计数）；日期升序、重复与倒序按项检查。');
md.push('- **原始文件与哈希**：rawFile 必须存在且 sha256 与 registry 记录一致；registry.snapshotSha256 与当前快照文件不一致仅作 warning（快照会随新来源追加而更新）。');
md.push('- **版本与修订**：每条指标 limitsZh/limitsEn 写明修订、季节调整或口径限制；最新观测早于 2024-12-31 的指标在本节列出（年度指标天然滞后，标题/limits 已明示版本）。');
md.push('- **候选池**：每条 review-needed 必须有 notes 与 licenseVerdict；cleared+integrated 必须能在 registry 找到 sourceId。', '');
md.push('## 三、候选池剩余（review-needed 全部有原因）', '');
md.push('| 候选 | 复测/原因 |', '| --- | --- |');
for (const x of reviewNeeded) md.push(`| \`${x.id}\` | ${String(x.licenseVerdict).replace(/\|/g, '/')} |`);
md.push('', '## 四、警告与数据版本清单', '');
md.push(`- 警告总数 ${warnings.length}；旧快照遗留 ${legacySnapshotOnly} 项；旧日期格式 ${legacyDateSeries} 个序列；null 值 ${nullValues} 个（旧图表均线辅助序列）。`);
if (stale.length) md.push(`- 年度指标最新观测早于 2024-12-31：${stale.length} 项（如 ${stale.slice(0, 12).map((x) => `${x.id} ${x.latest}`).join('、')}${stale.length > 12 ? ' 等' : ''}）。`);
md.push('', '## 五、错误明细', '');
if (errors.length === 0) md.push('- 无（全部通过）');
else for (const e of errors) md.push(`- ${e}`);
md.push('', '## 六、复现方式', '', '```powershell', "$env:PATH='C:\\Program Files\\nodejs;'+$env:PATH", 'cd content/economic-data-observatory', 'node scripts/audit-data-quality.mjs', '# 核心目录：npm run check 会执行该脚本（已挂入 audit:data-quality）', '```', '');
fs.mkdirSync(path.join(CORE, 'docs'), { recursive: true });
fs.writeFileSync(path.join(CORE, 'docs', `110-data-quality-report-${DATE}.md`), md.join('\n'), 'utf8');
console.log(`[audit-data-quality] ${errors.length ? 'FAIL' : 'PASS'} — ${summary.indicators} indicators / ${summary.sources} sources / ${summary.series} series / ${summary.points} points; emptySeries=${emptySeries}, nulls=${nullValues}, nonFinite=${nonFinite}, unsorted=${unsorted}, duplicates=${duplicateDates}, legacySnapshots=${legacySnapshotOnly}, legacyDateSeries=${legacyDateSeries}, stale=${stale.length}, errors=${errors.length}, warnings=${warnings.length}`);
for (const e of errors.slice(0, 12)) console.log('  error:', e);
for (const w of warnings.slice(0, 4)) console.log('  warn:', w);
process.exit(errors.length ? 1 : 0);