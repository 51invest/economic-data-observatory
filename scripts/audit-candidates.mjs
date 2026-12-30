// Validate the source candidate pool and ensure integrated cleared candidates exist in the ledger.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const candidates = JSON.parse(fs.readFileSync(path.join(ROOT, 'data-sources', 'candidates.json'), 'utf8'));
const registry = JSON.parse(fs.readFileSync(path.join(ROOT, 'data-sources', 'registry.json'), 'utf8'));
const allowed = new Set(['cleared', 'review-needed', 'link-only', 'rejected']);
const priorities = new Set(['P0', 'P1', 'P2']);
const sourceById = new Map((registry.sources || []).map((s) => [s.sourceId, s]));
const errors = [];
const seen = new Set();
const counts = { status: {}, priority: {}, category: {} };
for (const c of candidates.candidates || []) {
  const tag = c.id || '(missing id)';
  if (!c.id) errors.push(`${tag}: missing id`);
  if (seen.has(c.id)) errors.push(`${tag}: duplicate id`);
  seen.add(c.id);
  if (!c.name) errors.push(`${tag}: missing name`);
  if (!/^https?:\/\//.test(c.url || '')) errors.push(`${tag}: invalid url`);
  if (!c.category) errors.push(`${tag}: missing category`);
  if (!Array.isArray(c.discoveredFrom) || !c.discoveredFrom.length) errors.push(`${tag}: missing discoveredFrom`);
  if (!allowed.has(c.status)) errors.push(`${tag}: invalid status ${c.status}`);
  if (!priorities.has(c.priority)) errors.push(`${tag}: invalid priority ${c.priority}`);
  if (!c.licenseVerdict) errors.push(`${tag}: missing licenseVerdict`);
  if (c.status === 'cleared') {
    for (const field of ['licenseName', 'licenseUrl', 'attribution', 'termsCheckedAt']) if (!c[field]) errors.push(`${tag}: cleared candidate missing ${field}`);
    if (c.integrated) {
      if (!c.sourceId) errors.push(`${tag}: integrated candidate missing sourceId`);
      else {
        const src = sourceById.get(c.sourceId);
        if (!src) errors.push(`${tag}: sourceId ${c.sourceId} not found in registry`);
        else if (src.licenseStatus !== 'cleared') errors.push(`${tag}: source ${c.sourceId} is not cleared in registry`);
      }
    }
  }
  counts.status[c.status] = (counts.status[c.status] || 0) + 1;
  counts.priority[c.priority] = (counts.priority[c.priority] || 0) + 1;
  counts.category[c.category] = (counts.category[c.category] || 0) + 1;
}
if (errors.length) {
  console.error(`[audit-candidates] FAIL — ${errors.length} error(s)`);
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(`[audit-candidates] PASS — ${seen.size} candidates; status ${JSON.stringify(counts.status)}; priority ${JSON.stringify(counts.priority)}; categories ${Object.keys(counts.category).length}; integrated cleared ${(candidates.candidates || []).filter((c) => c.status === 'cleared' && c.integrated).length}`);