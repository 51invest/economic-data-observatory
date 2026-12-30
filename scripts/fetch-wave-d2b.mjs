// Wave D2b (2026-12-30): OWID (CC BY 4.0) 3 wellbeing/representation indicators + Maddison Project Database 2023 (CC BY 4.0) long-run GDP per capita.
// Fetches raw files, extracts Maddison via stdlib Python helper, appends 4 indicators to snapshot 2026-12-30. Run: node scripts/fetch-wave-d2b.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2026-12-30';
const RAW = path.join(ROOT, 'data', 'raw', DATE);
fs.mkdirSync(RAW, { recursive: true });
const UA = { 'User-Agent': 'Mozilla/5.0 (51invest Data Observatory; research@51invest.com)' };
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const writeRaw = (name, buf) => { fs.writeFileSync(path.join(RAW, name), buf); return { rawFile: `data/raw/${DATE}/${name}`, rawSha256: sha256(buf) }; };
const fetchBuf = async (url, tries = 3, timeoutMs = 90000) => {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(timeoutMs), redirect: 'follow' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) {
      last = e;
      if (process.platform === 'win32') {
        try {
          const tmp = path.join(RAW, `.tmp-${sha256(url).slice(0, 8)}.bin`);
          execFileSync('curl.exe', ['-L', '--fail', '--max-time', '240', '-A', UA['User-Agent'], '-o', tmp, url], { stdio: 'ignore' });
          return fs.readFileSync(tmp);
        } catch (e2) { last = e2; }
      }
      await new Promise((res) => setTimeout(res, 1500 * (i + 1)));
    }
  }
  throw new Error(`${url}: ${last?.message}`);
};
const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
const parseCSV = (text) => {
  const rows = []; let row = [], cur = '', q = false; const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (ch === '"' && s[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && s[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some((x) => x !== '')) rows.push(row); row = []; }
    else cur += ch;
  }
  if (cur !== '' || row.length) { row.push(cur); if (row.some((x) => x !== '')) rows.push(row); }
  return rows;
};
const base = (o) => ({
  id: o.id, group: o.group, frequency: o.frequency, chartType: o.chartType || 'line-area',
  titleZh: o.titleZh, titleEn: o.titleEn, shortZh: o.shortZh || o.titleZh, shortEn: o.shortEn || o.titleEn,
  unitZh: o.unitZh, unitEn: o.unitEn, sourceZh: o.sourceZh, sourceEn: o.sourceEn, sourceUrl: o.sourceUrl,
  licenseZh: o.licenseZh, licenseEn: o.licenseEn, methodZh: o.methodZh, methodEn: o.methodEn,
  readZh: o.readZh || [o.titleZh], readEn: o.readEn || [o.titleEn], limitsZh: o.limitsZh, limitsEn: o.limitsEn,
  series: o.series, sourceId: o.sourceId, code: o.code, rawFile: o.rawFile, rawSha256: o.rawSha256
});
const indicators = [];

// ---------- 1) OWID: happiness, overweight adults, women in parliament ----------
const ENT = [
  ['World', 'world', '世界', 'World'], ['China', 'chn', '中国', 'China'], ['India', 'ind', '印度', 'India'],
  ['United States', 'usa', '美国', 'United States'], ['Brazil', 'bra', '巴西', 'Brazil'], ['Japan', 'jpn', '日本', 'Japan'],
  ['Germany', 'deu', '德国', 'Germany'], ['Nigeria', 'nga', '尼日利亚', 'Nigeria'], ['United Kingdom', 'gbr', '英国', 'United Kingdom']
];
const OWID_DEFS = [
  {
    slug: 'happiness-cantril-ladder', id: 'owid-happiness', group: 'society', valCol: 'cantril_ladder_score', dec: 2,
    titleZh: '生活满意度（Cantril 阶梯，0–10）', titleEn: 'Life satisfaction (Cantril ladder, 0–10)',
    unitZh: '分（0–10）', unitEn: 'score (0–10)',
    methodZh: 'Our World in Data 整理的 Cantril 阶梯生活满意度（0–10，越高越满意）年度调查汇总；取 9 个地点序列；空值不插值。',
    methodEn: 'OWID compilation of Cantril ladder life satisfaction (0–10) annual survey data; 9 locations; nulls dropped.',
    readZh: ['主观幸福感与收入、健康、社会信任等对照，常出现“收入涨了但满意度没涨”的伊斯特林悖论线索。'],
    readEn: ['Subjective wellbeing can be compared with income, health and trust—an Easterlin-paradox clue.'],
    limitsZh: ['主观调查，不同国家样本、语言与年份不同；部分国家年份不连续；不能当作福利的全部。'],
    limitsEn: ['Subjective survey; samples, languages and years differ; gaps across countries; not a full welfare measure.']
  },
  {
    slug: 'share-of-adults-who-are-overweight', id: 'owid-overweight-adults', group: 'daily', valCol: 'overweight_among_adults__bmi__gt__25_kg_m2__age_standardized_estimate__pct__sex_both_sexes__age_group_18plus__years_of_age', dec: 1,
    titleZh: '成年人超重比例（BMI≥25，年龄标准化）', titleEn: 'Share of adults overweight (BMI ≥ 25, age-standardised)',
    unitZh: '%', unitEn: '%',
    methodZh: 'OWID 整理的全球成年人超重比例（BMI≥25，年龄标准化，按性别合并）；取 9 个地点年度序列；空值不插值。',
    methodEn: 'OWID compilation of age-standardised adult overweight prevalence (BMI ≥ 25, both sexes); 9 locations; nulls dropped.',
    readZh: ['把“吃得更好”与“体重上升”放在一起看：收入、热量供给与超重比例并不总是同向。'],
    readEn: ['Pair rising incomes and calories with overweight prevalence: the relationship is not monotonic everywhere.'],
    limitsZh: ['BMI 阈值简化了体脂与健康风险；估计含模型与调查拼接；年龄标准化与各国年份差异需注意。'],
    limitsEn: ['BMI thresholds simplify body fat/health risk; estimates mix surveys/models; age standardisation and years vary.']
  },
  {
    slug: 'share-of-women-in-parliament', id: 'owid-women-in-parliament', group: 'society', valCol: 'wom_parl_vdem__estimate_best', dec: 1,
    titleZh: '女性议员比例（议会席位，%）', titleEn: 'Share of women in parliament (% of seats)',
    unitZh: '%', unitEn: '%',
    methodZh: 'OWID 整理的 V-Dem 女性议员比例（两院中女性席位占比的最佳估计，%）；取 9 个地点年度序列；空值不插值。',
    methodEn: 'OWID compilation of V-Dem best estimate of women’s share of parliamentary seats (%); 9 locations; nulls dropped.',
    readZh: ['与人均收入、教育、生育率对照：政治代表权的变化常滞后于教育和收入变化。'],
    readEn: ['Compare with income, education and fertility: representation often lags education and income shifts.'],
    limitsZh: ['V-Dem 估计包含模型判断；议会两院口径与年份覆盖不同；席位比例不等于实际政治影响力。'],
    limitsEn: ['V-Dem estimates include modelling; chamber coverage/years differ; seat share is not actual political power.']
  }
];
for (const d of OWID_DEFS) {
  const url = `https://ourworldindata.org/grapher/${d.slug}.csv?v=1&csvType=full&useColumnShortNames=true`;
  const buf = await fetchBuf(url); const raw = writeRaw(`owid-${d.slug}.csv`, buf);
  const rows = parseCSV(buf.toString('utf8')); const head = rows[0].map((x) => x.trim());
  const ei = head.findIndex((h) => h.toLowerCase() === 'entity'), yi = head.findIndex((h) => h.toLowerCase() === 'year');
  const vi = head.indexOf(d.valCol) >= 0 ? head.indexOf(d.valCol) : head.findLastIndex((h) => h !== 'entity' && h !== 'code' && h !== 'year' && h !== 'owid_region');
  if (ei < 0 || yi < 0 || vi < 0) throw new Error(`OWID ${d.slug}: columns not found ${head.join('|')}`);
  const map = new Map(ENT.map(([ent, key, zh, en]) => [ent, { key, nameZh: zh, nameEn: en, unitZh: d.unitZh, unitEn: d.unitEn, points: [] }]));
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i]; const s = map.get((r[ei] || '').trim()); if (!s) continue;
    const y = (r[yi] || '').trim(); const v = Number(r[vi]);
    if (/^\d{4}$/.test(y) && Number.isFinite(v)) s.points.push([y, round(v, d.dec)]);
  }
  for (const s of map.values()) s.points.sort((a, b) => a[0].localeCompare(b[0]));
  const series = [...map.values()].filter((s) => s.points.length >= 5);
  console.log('OWID', d.slug, 'cols', head.join('|'), 'series', series.length, series.map((s) => [s.key, s.points.length, s.points.at(-1)]));
  indicators.push(base({
    id: d.id, group: d.group, frequency: 'annual', chartType: 'line-area',
    titleZh: d.titleZh, titleEn: d.titleEn, unitZh: d.unitZh, unitEn: d.unitEn, sourceId: 'owid', code: `OWID/${d.slug}`,
    sourceZh: `Our World in Data（数据集 ${d.slug}，整理自公开统计，取数 2026-12-30；CC BY 4.0）`,
    sourceEn: `Our World in Data (dataset ${d.slug}, compiled from public statistics, retrieved 2026-12-30; CC BY 4.0)`,
    sourceUrl: `https://ourworldindata.org/grapher/${d.slug}`,
    licenseZh: 'Our World in Data 整理数据，CC BY 4.0（须署名 OWID 与原始数据提供方）。', licenseEn: 'Our World in Data compilation, CC BY 4.0 (attribution OWID and original providers).',
    methodZh: d.methodZh, methodEn: d.methodEn, readZh: d.readZh, readEn: d.readEn, limitsZh: d.limitsZh, limitsEn: d.limitsEn,
    series, ...raw
  }));
}

// ---------- 2) Maddison Project Database 2023 (CC BY 4.0) ----------
{
  const xlsxName = 'maddison-mpd2023.xlsx'; const xlsxPath = path.join(RAW, xlsxName);
  const url = 'https://dataverse.nl/api/access/datafile/421302';
  if (!fs.existsSync(xlsxPath) || fs.statSync(xlsxPath).size < 3000000) {
    const buf = await fetchBuf(url, 3, 90000);
    if (buf[0] !== 0x50 || buf[1] !== 0x4b) throw new Error('Maddison xlsx download is not a zip/xlsx file');
    fs.writeFileSync(xlsxPath, buf);
  }
  const subsetName = 'maddison-gdppc-subset.json'; const subsetPath = path.join(RAW, subsetName);
  const py = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
  execFileSync(py, [path.join(ROOT, 'scripts', 'extract-maddison-gdppc.py'), xlsxPath, subsetPath], { stdio: 'inherit' });
  const subset = JSON.parse(fs.readFileSync(subsetPath, 'utf8'));
  const names = { chn: ['中国', 'China'], ind: ['印度', 'India'], usa: ['美国', 'United States'], gbr: ['英国', 'United Kingdom'], deu: ['德国', 'Germany'], fra: ['法国', 'France'], ita: ['意大利', 'Italy'], esp: ['西班牙', 'Spain'], nld: ['荷兰', 'Netherlands'], jpn: ['日本', 'Japan'], kor: ['韩国', 'South Korea'], bra: ['巴西', 'Brazil'], mex: ['墨西哥', 'Mexico'], arg: ['阿根廷', 'Argentina'], rus: ['俄罗斯', 'Russia'], tur: ['土耳其', 'Türkiye'], idn: ['印度尼西亚', 'Indonesia'], nga: ['尼日利亚', 'Nigeria'] };
  const series = [];
  for (const [iso, [zh, en]] of Object.entries(names)) {
    const src = subset.series?.[iso.toUpperCase()]; if (!src || !Array.isArray(src.points)) continue;
    const pts = src.points.filter(([y, v]) => /^\d{4}$/.test(String(y)) && Number.isFinite(Number(v))).map(([y, v]) => [String(y), round(Number(v), 2)]);
    if (pts.length >= 10) series.push({ key: iso.toLowerCase(), nameZh: zh, nameEn: en, unitZh: '2011年国际元', unitEn: '2011 int’l $', points: pts });
  }
  const xbuf = fs.readFileSync(xlsxPath); const xs = sha256(xbuf);
  const sub = fs.readFileSync(subsetPath);
  console.log('Maddison series', series.length, series.map((s) => [s.key, s.points.length, s.points[0], s.points.at(-1)]).slice(0, 5));
  indicators.push(base({
    id: 'maddison-gdp-per-capita', group: 'global', frequency: 'annual', chartType: 'line-area',
    titleZh: '人均 GDP 两百年（1820–2022，2011 年国际元）', titleEn: 'GDP per capita over two centuries (1820–2022, 2011 int’l $)',
    unitZh: '2011年国际元', unitEn: '2011 int’l $', sourceId: 'maddison', code: 'Maddison Project Database 2023 / GDPpc',
    sourceZh: 'Maddison Project Database 2023 (Bolt & van Zanden, 2024) — Groningen Growth and Development Centre, GDP per capita (CC BY 4.0)',
    sourceEn: 'Maddison Project Database 2023 (Bolt & van Zanden, 2024) — Groningen Growth and Development Centre, GDP per capita (CC BY 4.0)',
    sourceUrl: 'https://www.rug.nl/ggdc/historicaldevelopment/maddison/releases/maddison-project-database-2023',
    licenseZh: 'CC BY 4.0（署名 Maddison Project Database 2023 / GGDC；原始文件来自 DataverseNL）', licenseEn: 'CC BY 4.0 (attribution Maddison Project Database 2023 / GGDC; file from DataverseNL)',
    methodZh: 'Maddison Project Database 2023 工作簿 GDPpc 表（2011 年国际元）原始年度/基准年值，18 个主要经济体，1820–2022；不做插值或拼接；原始 xlsx 与提取子集均留档。',
    methodEn: 'Maddison Project Database 2023 workbook GDPpc sheet (2011 int’l $), 18 major economies, 1820–2022; no interpolation or splicing; raw xlsx and extracted subset retained.',
    readZh: ['把“谁富谁穷”拉长到两百年：美国、西欧与东亚、南亚、非洲在 1820 与 2022 的位置如何翻转；与工时、寿命、储蓄对照。'],
    readEn: ['Extend “who is rich” across two centuries: how the US, Western Europe, East Asia, South Asia and Africa shifted between 1820 and 2022.'],
    limitsZh: ['历史 GDP 是估计而非观测，早年误差大、国家间价格与边界比较困难；部分国家/年份为基准年而非逐年；不构成对历史生活水平的唯一描述。'],
    limitsEn: ['Historical GDP is estimated, not observed; early errors are large and price/border comparisons are hard; some countries/years are benchmarks; not the only welfare measure.'],
    series, ...writeRaw(xlsxName, xbuf), rawFile: `data/raw/${DATE}/${xlsxName}`, rawSha256: xs
  }));
  // subset JSON also kept as raw companion (not referenced in indicator rawFile)
  if (!fs.existsSync(subsetPath)) fs.writeFileSync(subsetPath, sub);
  console.log('subset raw bytes', sub.length);
}

// ---------- merge into snapshot 2026-12-30 ----------
const outDir = path.join(ROOT, 'data', 'snapshots', DATE);
fs.mkdirSync(outDir, { recursive: true });
const snapPath = path.join(outDir, 'indicators.json');
let existing = [];
if (fs.existsSync(snapPath)) { try { existing = JSON.parse(fs.readFileSync(snapPath, 'utf8')).indicators || []; } catch { existing = []; } }
const newIds = new Set(indicators.map((x) => x.id));
const merged = [...existing.filter((x) => !newIds.has(x.id)), ...indicators];
const snapshot = {
  schemaVersion: 'observatory-snapshot-v2', snapshotId: DATE, retrievedAt: new Date().toISOString(),
  source: 'Wave D1 + D2 + D2b high-confidence open sources (Indeed, TSA, Opportunity Insights, Treasury, Open-Meteo; ILOSTAT, AMECO, GGDC/PWT, UN WPP; OWID, Maddison Project Database 2023)',
  indicators: merged
};
fs.writeFileSync(snapPath, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
console.log(`WROTE ${indicators.length} Wave D2b indicators; snapshot total ${merged.length} -> ${snapPath}`);