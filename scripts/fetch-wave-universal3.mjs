// Replace WHO (CC BY-NC-SA; not cleared for build) with GitHub AI topic repo counts using local GH token.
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
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
const env = fs.readFileSync('C:/Users/chenhua/.config/gh_api_env/51invest.com.env', 'utf8');
const tok = (env.match(/^GH_TOKEN=(.+)$/m) || [])[1]?.trim();
if (!tok) throw new Error('no token');
const added = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  const pts = []; const raw = {};
  for (let y = 2018; y <= 2025; y++) {
    const q = `topic:artificial-intelligence created:${y}-01-01..${y}-12-31`;
    const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&per_page=1`;
    const r = await fetch(url, { headers: { Authorization: `Bearer ${tok}`, 'User-Agent': '51invest-research', Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(25000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json(); const c = j.total_count;
    if (Number.isFinite(Number(c))) { pts.push([String(y), Number(c)]); raw[y] = Number(c); }
    await sleep(2200);
  }
  if (pts.length < 6) throw new Error('few points ' + pts.length);
  const rawText = JSON.stringify(raw, null, 2) + '\n'; fs.writeFileSync(path.join(RAW, 'github-ai-repos.json'), rawText, 'utf8');
  added.push({
    id: 'github-ai-repos', group: 'society', frequency: 'annual', chartType: 'line-area',
    titleZh: 'GitHub AI 主题新建仓库数', titleEn: 'New GitHub repositories tagged artificial-intelligence', shortZh: 'GitHub AI 仓库', shortEn: 'GitHub AI repos', unitZh: '个/年', unitEn: 'repos/year',
    sourceZh: `GitHub Search API（topic:artificial-intelligence，取数 ${DATE}）`, sourceEn: `GitHub Search API (topic:artificial-intelligence, retrieved ${DATE})`, sourceUrl: 'https://github.com/search?q=topic%3Aartificial-intelligence',
    licenseZh: 'GitHub API 公开元数据，仅统计计数并署名 GitHub；遵循 GitHub API 使用条款与速率限制。', licenseEn: 'GitHub public API metadata; counts only with GitHub attribution; subject to GitHub API terms and rate limits.',
    methodZh: 'GitHub Search API 按创建年份统计仓库总数 total_count（已认证请求，遵守速率限制）。', methodEn: 'GitHub Search API total_count by repository creation year (authenticated, rate-limited).',
    readZh: ['GitHub 上标注 AI 主题的新建仓库数'], readEn: ['New GitHub repositories tagged AI'], limitsZh: ['主题标签由用户自选，仓库数不等于质量或实际使用量；GitHub 搜索口径会修订。'], limitsEn: ['Topics are self-selected; repository counts are not quality or usage; search counts may be revised.'],
    series: [{ key: 'world', nameZh: '全球', nameEn: 'World', unitZh: '个/年', unitEn: 'repos/year', points: pts }], sourceId: 'github',
    rawFile: `data/raw/${DATE}/github-ai-repos.json`, rawSha256: sha(rawText)
  });
  console.log('ADD github-ai-repos', pts.length);
} catch (e) { console.log('GITHUB FAIL', e.message); }
const bad = new Set(['who-life-expectancy']);
const ids = new Set(added.map((x) => x.id));
const before = snap.indicators.length;
snap.indicators = [...snap.indicators.filter((x) => !bad.has(x.id) && !ids.has(x.id)), ...added];
snap.note += ` 移除 WHO NC-SA 指标 1 项（未 cleared，不进入构建产物）；追加 GitHub AI 仓库数 ${added.length} 项；2026-12-29 快照共 ${snap.indicators.length} 项。`;
fs.writeFileSync(SNAP, JSON.stringify(snap, null, 2) + '\n', 'utf8');
console.log('snapshot', before, '->', snap.indicators.length);