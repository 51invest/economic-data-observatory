// Drop derived indicators and merge original OWID / BoE / Eurostat additions.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SNAP = path.join(ROOT, 'data', 'snapshots', '2026-12-29', 'indicators.json');
const snap = JSON.parse(fs.readFileSync(SNAP, 'utf8'));
const before = snap.indicators.length;
const derived = snap.indicators.filter((x) => /^d-/.test(x.id) || x.derivedFrom || x.formula);
snap.indicators = snap.indicators.filter((x) => !(/^d-/.test(x.id) || x.derivedFrom || x.formula));
for (const f of ['tmp-owid-more.json', 'tmp-more-sources.json']) {
  const p = path.join(ROOT, 'data', f); if (!fs.existsSync(p)) continue;
  const added = JSON.parse(fs.readFileSync(p, 'utf8'));
  const ids = new Set(added.map((x) => x.id));
  snap.indicators = [...snap.indicators.filter((x) => !ids.has(x.id)), ...added];
  console.log(f, added.length);
}
snap.note = `2026-12-29 快照：原始公开指标 ${snap.indicators.length} 项（无派生/合成指标）；涵盖 WDI 原始指标、OWID、BLS/FRED、BEA/Census/OECD/S&P DJI/NAR/NBER/Chicago Fed/Cleveland Fed、Eurostat、FEMA、OpenAlex、arXiv、ONS、BIS、Bank of Canada、UN Comtrade、GitHub、BoE 等；另 2026-12-22 快照 29 项。`;
fs.writeFileSync(SNAP, JSON.stringify(snap, null, 2) + '\n', 'utf8');
console.log('snapshot', before, '->', snap.indicators.length, 'removed derived', derived.length, 'overall', snap.indicators.length + 29);