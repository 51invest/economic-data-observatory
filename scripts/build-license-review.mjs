// Build the quarterly source-licence review snapshot from the cleared registry.
// Run: node scripts/build-license-review.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const regPath = path.join(ROOT, 'data-sources', 'registry.json');
const outPath = path.join(ROOT, 'data-sources', 'license-review-2026-Q4.json');
const reg = JSON.parse(fs.readFileSync(regPath, 'utf8'));
const sources = reg.sources.map((s) => {
  const commercial = String(s.commercialUse || '').toLowerCase();
  const redistribution = String(s.redistribution || '').toLowerCase();
  const modification = String(s.modification || '').toLowerCase();
  const watch = /verify|per |limited/.test(commercial) || /verify|limited/.test(redistribution) || /verify/.test(modification);
  const restricted = /^no\b|non-commercial|noncommercial/.test(commercial) || /^no\b|limited/.test(redistribution);
  const reviewStatus = restricted ? 'restricted-display' : watch ? 'watch' : 'verified-standard';
  return {
    sourceId: s.sourceId, publisher: s.publisher, datasetName: s.datasetName, licenseName: s.licenseName, licenseUrl: s.licenseUrl,
    attribution: s.attribution, commercialUse: s.commercialUse, redistribution: s.redistribution, modification: s.modification,
    shareAlike: s.shareAlike, termsCheckedAt: s.termsCheckedAt || null, indicatorCount: s.indicatorCount || 0, reviewStatus
  };
});
const countBy = (arr, key) => arr.reduce((m, x) => { const k = String(x[key] || '未标注'); m[k] = (m[k] || 0) + 1; return m; }, {});
const review = {
  schema: 'license-review/v1',
  reviewPeriod: '2026-Q4',
  reviewedAt: '2026-12-30',
  nextReviewDue: '2027-03-31',
  scope: '全部进入 registry.json 的 cleared 数据源；逐源核对许可名称、许可链接、署名要求、商用/再分发/修改边界与 termCheckedAt。',
  policy: {
    ingestionRule: '只接入许可明确允许展示、再分发与修改（或明确标注边界）的来源；NC/ND/SA 与内容仓 CC BY 4.0 不兼容者不接入；未核清或许可受限者保留 review-needed/link-only。',
    nonCommercialSite: '51invest 为非商业免费发布；对 IMF PortWatch 等非商业条款按非商业边界展示并保留完整署名；若未来引入收费须重核条款。',
    noDerivedRule: '注册表只收录原始公开指标，不做派生或合成序列；所有展示换算在方法字段中说明。'
  },
  counts: {
    sources: sources.length,
    indicators: reg.indicators.length,
    reviewStatus: countBy(sources, 'reviewStatus')
  },
  flaggedForFollowUp: sources.filter((s) => s.reviewStatus !== 'verified-standard'),
  sources
};
fs.writeFileSync(outPath, JSON.stringify(review, null, 2) + '\n', 'utf8');
const sha = crypto.createHash('sha256').update(fs.readFileSync(outPath)).digest('hex');
console.log(`license review ${review.reviewPeriod}: sources=${sources.length} status=${JSON.stringify(review.counts.reviewStatus)} sha256=${sha.slice(0, 12)} -> ${outPath}`);