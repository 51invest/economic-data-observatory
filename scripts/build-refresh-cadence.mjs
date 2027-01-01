// R105 (2027-01-01): refresh-cadence ledger — which sources deserve daily / weekly / monthly / quarterly / annual update effort.
// Reads generated master-ledger-2026-12-30.json (sources with per-source frequencies, counts, latestObservation, licence verdict).
// Outputs:
//   data-sources/refresh-cadence-2027-01-01.json
//   data-sources/refresh-cadence-2027-01-01.csv
//   core/src/modules/charts/refreshCadence.generated.json
//   core/docs/130-refresh-cadence-ledger-2027-01-01.md
// Run: node scripts/build-refresh-cadence.mjs   (after build-master-ledger.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ledger = JSON.parse(fs.readFileSync(path.join(ROOT, 'data-sources', 'master-ledger-2026-12-30.json'), 'utf8'));
const registry = JSON.parse(fs.readFileSync(path.join(ROOT, 'data-sources', 'registry.json'), 'utf8'));
const nativeFrequencyTotals = {};
for (const ind of registry.indicators) nativeFrequencyTotals[ind.frequency] = (nativeFrequencyTotals[ind.frequency] || 0) + 1;
const quarterlyIndicators = registry.indicators.filter((i) => i.frequency === 'quarterly').map((i) => ({ id: i.id, titleZh: i.titleZh, titleEn: i.titleEn, sourceId: i.sourceId }));
const DATE = '2027-01-01';
const fmt = (n) => Number(n).toLocaleString('en-US');
const esc = (v) => String(v ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

const BUCKETS = [
  { key: 'daily', order: 1, zh: '每日', en: 'Daily', intervalZh: '每个工作日（或至少隔日）', intervalEn: 'Every business day (or at least every other day)', meaningZh: '含日频指标：价格、利率、汇率、恐慌指数、每日高频活动/灾害等', meaningEn: 'Contains daily-frequency indicators: prices, rates, FX, volatility, daily activity/disaster data', actionZh: '放入每日批次；周末与节假日多数序列无新值，可跳过日历检查或按官方交易日判断', actionEn: 'Run in the daily batch; weekends/holidays usually bring no new observations—skip or follow the official calendar' },
  { key: 'weekly', order: 2, zh: '每周', en: 'Weekly', intervalZh: '每周固定一天', intervalEn: 'One fixed day per week', meaningZh: '无日频、最高为周频：部分就业、零售、酒店、能源等周度指标', meaningEn: 'No daily series; highest frequency is weekly: weekly labour, retail, travel and energy indicators', actionZh: '放入每周批次（建议周中，避开周末发布空窗）', actionEn: 'Run in the weekly batch (mid-week recommended to avoid weekend publishing gaps)' },
  { key: 'monthly', order: 3, zh: '每月', en: 'Monthly', intervalZh: '每月一次（建议每月 5–15 日）', intervalEn: 'Once a month (recommended 5th–15th)', meaningZh: '最高为月频：CPI、房价、贸易、工业产出、月度就业与招聘等', meaningEn: 'Highest frequency is monthly: CPI, house prices, trade, industrial output, monthly jobs and postings', actionZh: '放入每月批次；等官方月报发布后再跑，避免月初空跑', actionEn: 'Run in the monthly batch after official monthly releases to avoid empty early-month runs' },
  { key: 'quarterly', order: 4, zh: '每季度（约 3 个月）', en: 'Quarterly (~3 months)', intervalZh: '每季度一次（1/4/7/10 月发布季后）', intervalEn: 'Once a quarter (after quarterly releases in Jan/Apr/Jul/Oct)', meaningZh: '最高为季频：GDP、国际收支、财政、季度就业与央行季报等', meaningEn: 'Highest frequency is quarterly: GDP, balance of payments, fiscal, quarterly labour and central-bank reports', actionZh: '放入每季度批次；季度中月份可只检查不抓取', actionEn: 'Run in the quarterly batch; mid-quarter months can be check-only' },
  { key: 'annual', order: 5, zh: '每年（部分半年复核）', en: 'Annual (semi-annual review)', intervalZh: '每年一次集中更新（更新季），每半年轻量复核版本', intervalEn: 'One main annual update in release season; light version check every six months', meaningZh: '只有年频：WDI、WPP、FAO、UNDP、Maddison、PWT、历史长序列等', meaningEn: 'Annual only: WDI, WPP, FAO, UNDP, Maddison, PWT and long-run history', actionZh: '年度更新季（1–4 月及秋季 IMF/UNDP/OECD 发布期）集中跑；平时不反复抓取', actionEn: 'Run in release seasons (Jan–Apr and autumn IMF/UNDP/OECD releases); do not repeatedly fetch in between' }
];
const orderOf = (f) => ({ daily: 1, weekly: 2, monthly: 3, quarterly: 4, annual: 5 }[f] || 99);
const bucketByKey = Object.fromEntries(BUCKETS.map((b) => [b.key, b]));

const sources = ledger.sources.map((s) => {
  const freqs = (s.frequencies || []).slice().sort((a, b) => orderOf(a) - orderOf(b));
  const top = freqs[0] || 'annual';
  const bucket = bucketByKey[top] || bucketByKey.annual;
  const mixed = freqs.length > 1;
  const freqLabels = { daily: '日度', weekly: '周度', monthly: '月度', quarterly: '季度', annual: '年度' };
  const freqTextZh = freqs.map((f) => freqLabels[f] || f).join(' / ');
  const reasonZh = mixed
    ? `混合频率（${freqTextZh}）→ 按最高频率「${bucket.zh}」安排批次`
    : `全部为${bucket.zh}指标（${freqTextZh}）`;
  const reasonEn = mixed
    ? `Mixed frequencies (${freqs.join(' / ')}) → schedule by the highest frequency (${bucket.en})`
    : `All indicators are ${bucket.en.toLowerCase()} (${freqs.join(' / ')})`;
  return {
    sourceId: s.sourceId, publisher: s.publisher, datasetName: s.datasetName,
    indicatorCount: s.indicatorCount, seriesCount: s.seriesCount, pointsCount: s.pointsCount,
    frequencies: freqs, latestObservation: s.latestObservation || null,
    licenseName: s.licenseName, licenseReview: s.licenseReview, usePermitted: s.usePermitted,
    recommendedCadence: bucket.key, recommendedCadenceZh: bucket.zh, recommendedCadenceEn: bucket.en,
    mixedFrequency: mixed, reasonZh, reasonEn, suggestedActionZh: bucket.actionZh, suggestedActionEn: bucket.actionEn
  };
});
const bucketRank = Object.fromEntries(BUCKETS.map((b) => [b.key, b.order]));
sources.sort((a, b) => bucketRank[a.recommendedCadence] - bucketRank[b.recommendedCadence] || b.indicatorCount - a.indicatorCount || a.sourceId.localeCompare(b.sourceId));

const summary = BUCKETS.map((b) => {
  const arr = sources.filter((s) => s.recommendedCadence === b.key);
  return { key: b.key, zh: b.zh, en: b.en, order: b.order, sources: arr.length, indicators: arr.reduce((a, s) => a + s.indicatorCount, 0), series: arr.reduce((a, s) => a + s.seriesCount, 0), points: arr.reduce((a, s) => a + s.pointsCount, 0), sourceIds: arr.map((s) => s.sourceId) };
});
const payload = {
  schema: 'refresh-cadence/v1', generatedAt: new Date().toISOString(), snapshotId: ledger.freshness?.snapshotId || null,
  note: '建议更新节律按每个来源所含指标的最高原始频率（daily > weekly > monthly > quarterly > annual）推导，用于安排日常手动批次、避免对年频来源反复抓取；不改变任何数据值。',
  basis: { sourceCount: ledger.totals.sources, indicatorCount: ledger.totals.indicators, seriesCount: ledger.totals.series, pointsCount: ledger.totals.points, rule: 'highest native frequency of indicators in the source' },
  nativeFrequencyTotals, quarterlyIndicators,
  buckets: BUCKETS.map(({ key, order, zh, en, intervalZh, intervalEn, meaningZh, meaningEn, actionZh, actionEn }) => ({ key, order, zh, en, intervalZh, intervalEn, meaningZh, meaningEn, actionZh, actionEn })),
  summary, sources
};

const outJson = path.join(ROOT, 'data-sources', `refresh-cadence-${DATE}.json`);
const outCsv = path.join(ROOT, 'data-sources', `refresh-cadence-${DATE}.csv`);
const outCharts = path.resolve(ROOT, '..', '..', 'core', 'src', 'modules', 'charts', 'refreshCadence.generated.json');
const outMd = path.resolve(ROOT, '..', '..', 'core', 'docs', `130-refresh-cadence-ledger-${DATE}.md`);
fs.writeFileSync(outJson, JSON.stringify(payload, null, 2) + '\n', 'utf8');
fs.writeFileSync(outCharts, JSON.stringify(payload, null, 2) + '\n', 'utf8');

const csvCols = ['建议节律', '建议节律EN', '来源ID', '发布机构', '数据集', '指标数', '序列数', '观测点', '原始频率', '最新观测', '许可复核', '许可名称', '判断依据', '日常更新建议', '数据入口'];
const csvEsc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const csvLines = [csvCols.map(csvEsc).join(',')];
for (const s of sources) csvLines.push([s.recommendedCadenceZh, s.recommendedCadenceEn, s.sourceId, s.publisher, s.datasetName, s.indicatorCount, s.seriesCount, s.pointsCount, s.frequencies.join('/'), s.latestObservation || '', s.licenseReview, s.licenseName, s.reasonZh, s.suggestedActionZh, ledger.sources.find((x) => x.sourceId === s.sourceId)?.apiEndpoint || ''].map(csvEsc).join(','));
fs.writeFileSync(outCsv, '\uFEFF' + csvLines.join('\r\n') + '\r\n', 'utf8');

let md = `# 数据更新节律台账（Refresh Cadence Ledger，${DATE}）\n\n`;
md += `> 自动生成：\`content/economic-data-observatory/scripts/build-refresh-cadence.mjs\`（读取 \`master-ledger-2026-12-30.json\`）。机器可读：\`data-sources/refresh-cadence-${DATE}.json\` / \`.csv\`。用途：安排日常手动更新批次，避免把年频/季频来源放进每日批里空跑。本表只给操作建议，不改任何数据值。\n\n`;
md += `## 一、口径\n\n- 依据：每个来源所含指标的**最高原始频率**（daily > weekly > monthly > quarterly > annual）。混合频率来源按最高频率归桶，并在“原始频率”列出全部组成。\n- 快照：\`${payload.snapshotId}\`；覆盖 **${payload.basis.sourceCount} 个来源 / ${fmt(payload.basis.indicatorCount)} 项指标 / ${fmt(payload.basis.seriesCount)} 条序列 / ${fmt(payload.basis.pointsCount)} 个观测点**。\n- “最新观测”是该来源全部指标最新观测日的最大值，仅作参考；不同官方发布滞后不同，按节律批次跑之前可先看该来源的发布日期。\n- 建议批次不是自动任务（R99 已按用户决定取消每日自动刷新），由人工或后续本地脚本按批次执行。\n\n`;
md += `## 二、总览（按建议更新节律）\n\n| 节律 | 含义 | 建议时点 | 来源数 | 指标数 | 序列数 | 观测点 | 来源列表 |\n| --- | --- | --- | ---: | ---: | ---: | ---: | --- |\n`;
for (const b of BUCKETS) { const r = summary.find((x) => x.key === b.key); md += `| **${b.zh}** | ${b.meaningZh} | ${b.intervalZh} | ${r.sources} | ${fmt(r.indicators)} | ${fmt(r.series)} | ${fmt(r.points)} | ${esc(r.sourceIds.join('、'))} |\n`; }
md += `\n- 按**指标原始频率**计数：日度 ${nativeFrequencyTotals.daily || 0} 项 / 周度 ${nativeFrequencyTotals.weekly || 0} 项 / 月度 ${nativeFrequencyTotals.monthly || 0} 项 / 季度 ${nativeFrequencyTotals.quarterly || 0} 项 / 年度 ${nativeFrequencyTotals.annual || 0} 项。严格按来源最高频率归桶时没有“纯季度来源”：全部 ${quarterlyIndicators.length} 项季度指标分布在 ${[...new Set(quarterlyIndicators.map((i) => i.sourceId))].join('、')} 这些同时含日/月频的来源里，会随更高频批次一起刷新；下面第三节后附季度指标清单。\n`;
md += `\n> 提示：日频来源只占少数但更新最勤；月频与年频是来源数量主体。日常最省力的做法是 **每日批只跑“每日”桶；每周批跑“每周”桶；每月批只补“每月”桶；每季/每年各跑一次对应桶**，并在每次批次后重跑台账与质量审计。\n\n`;
md += `## 三、逐源台账（${sources.length} 个来源，按节律与指标数排序）\n\n| # | 建议节律 | 来源 ID | 发布机构 / 数据集 | 原始频率 | 指标 / 序列 / 点 | 最新观测 | 许可复核 | 判断依据 |\n| ---: | --- | --- | --- | --- | ---: | --- | --- | --- |\n`;
sources.forEach((s, i) => { md += `| ${i + 1} | ${s.recommendedCadenceZh} | \`${s.sourceId}\` | ${esc(s.publisher)} — ${esc(s.datasetName)} | ${s.frequencies.join(' / ')} | ${s.indicatorCount} / ${fmt(s.seriesCount)} / ${fmt(s.pointsCount)} | ${esc(s.latestObservation || '—')} | ${s.licenseReview} | ${esc(s.reasonZh)} |\n`; });
md += `\n### 3.1 季度指标清单（随含更高频的来源批次更新，${quarterlyIndicators.length} 项）\n\n| 指标 ID | 指标 | 所属来源 |\n| --- | --- | --- |\n` + quarterlyIndicators.map((i) => `| \`${i.id}\` | ${esc(i.titleZh)} | \`${i.sourceId}\` |\n`).join('') + `\n`;
md += `\n## 四、批次建议\n\n`;
for (const b of BUCKETS) { const r = summary.find((x) => x.key === b.key); md += `- **${b.zh}**（${r.sources} 源）：${b.actionZh}。来源：${r.sourceIds.join('、') || '（无）'}。\n`; }
md += `\n## 五、维护\n\n- 数据变化或新增来源后：\`node scripts/build-source-ledger.mjs\` → \`node scripts/build-license-review.mjs\` → \`node scripts/build-master-ledger.mjs\` → \`node scripts/build-refresh-cadence.mjs\`。\n- 与许可台账的关系：每源许可名称、许可判断、使用边界见 \`master-ledger-${ledger.asOf}.json\` 与 \`core/docs/103-data-sources-master-ledger-${ledger.asOf}.md\`；本表仅增加更新节律建议列。\n`;
fs.writeFileSync(outMd, md, 'utf8');
console.log(`refresh cadence: ${sources.length} sources; ` + summary.map((x) => `${x.key}:${x.sources}源/${x.indicators}指标`).join(', '));
