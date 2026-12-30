// Wave D3 (2026-12-30): IMF PortWatch chokepoints (daily vessel transits + estimated trade volume) and Wikimedia Pageviews (English/Chinese Wikipedia economic topics).
// Network: uses Node fetch normally; if HTTPS_PROXY/HTTP_PROXY is set (e.g. http://127.0.0.1:7890), uses curl with that proxy.
// Fetches raw files and appends 4 indicators to snapshot 2026-12-30. Run: node scripts/fetch-wave-d3.mjs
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
const PROXY = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '';
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const writeRaw = (name, buf) => { fs.writeFileSync(path.join(RAW, name), buf); return { rawFile: `data/raw/${DATE}/${name}`, rawSha256: sha256(buf) }; };
const curl = (url) => {
  const args = ['-L', '--fail', '-s', '--max-time', '150', '-A', UA['User-Agent']];
  if (PROXY) args.push('-x', PROXY);
  args.push(url);
  return execFileSync(process.platform === 'win32' ? 'curl.exe' : 'curl', args, { maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
};
const fetchBuf = async (url, tries = 2) => {
  if (PROXY) return curl(url);
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(120000), redirect: 'follow' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) { last = e; await new Promise((res) => setTimeout(res, 1000 * (i + 1))); }
  }
  try { return curl(url); } catch (e) { throw new Error(`${url}: ${last?.message || e.message}`); }
};
const round = (v, d = 3) => Math.round(v * 10 ** d) / 10 ** d;
const base = (o) => ({
  id: o.id, group: o.group, frequency: o.frequency, chartType: o.chartType || 'line-area',
  titleZh: o.titleZh, titleEn: o.titleEn, shortZh: o.shortZh || o.titleZh, shortEn: o.shortEn || o.titleEn,
  unitZh: o.unitZh, unitEn: o.unitEn, sourceZh: o.sourceZh, sourceEn: o.sourceEn, sourceUrl: o.sourceUrl,
  licenseZh: o.licenseZh, licenseEn: o.licenseEn, methodZh: o.methodZh, methodEn: o.methodEn,
  readZh: o.readZh || [o.titleZh], readEn: o.readEn || [o.titleEn], limitsZh: o.limitsZh, limitsEn: o.limitsEn,
  series: o.series, sourceId: o.sourceId, code: o.code, rawFile: o.rawFile, rawSha256: o.rawSha256
});
const indicators = [];

// ---------- 1) IMF PortWatch — Daily_Chokepoints_Data ----------
{
  const service = 'https://services9.arcgis.com/weJ1QsnbMYJlCHdG/arcgis/rest/services/Daily_Chokepoints_Data/FeatureServer/0/query';
  const chokes = [
    ['Suez Canal', '苏伊士运河', 'Suez Canal'],
    ['Panama Canal', '巴拿马运河', 'Panama Canal'],
    ['Strait of Hormuz', '霍尔木兹海峡', 'Strait of Hormuz'],
    ['Malacca Strait', '马六甲海峡', 'Malacca Strait'],
    ['Bab el-Mandeb Strait', '曼德海峡', 'Bab el-Mandeb Strait'],
    ['Taiwan Strait', '台湾海峡', 'Taiwan Strait'],
    ['Cape of Good Hope', '好望角', 'Cape of Good Hope'],
    ['Dover Strait', '多佛尔海峡', 'Dover Strait']
  ];
  const features = [];
  for (const [name] of chokes) {
    let offset = 0;
    for (let page = 0; page < 6; page++) {
      const where = encodeURIComponent(`portname='${name.replace(/'/g, "''")}'`);
      const url = `${service}?where=${where}&outFields=date,portname,portid,n_total,capacity&returnGeometry=false&orderByFields=date%20ASC&resultRecordCount=5000&resultOffset=${offset}&f=json`;
      const json = JSON.parse((await fetchBuf(url)).toString('utf8'));
      if (json.error) throw new Error(`PortWatch ${name}: ${JSON.stringify(json.error)}`);
      const batch = json.features || [];
      features.push(...batch);
      if (batch.length < 5000) break;
      offset += batch.length;
    }
    console.log('PortWatch', name, features.filter((f) => f.attributes?.portname === name).length);
  }
  const rawObj = { source: 'IMF PortWatch Daily_Chokepoints_Data', service: 'https://services9.arcgis.com/weJ1QsnbMYJlCHdG/arcgis/rest/services/Daily_Chokepoints_Data/FeatureServer/0', retrievedAt: new Date().toISOString(), chokepoints: chokes.map((c) => c[0]), features };
  const raw = writeRaw('portwatch-chokepoints-daily.json', Buffer.from(JSON.stringify(rawObj)));
  const vessels = chokes.map(([en, zh]) => ({ key: en.toLowerCase().replace(/[^a-z0-9]+/g, '-'), nameZh: zh, nameEn: en, unitZh: '艘/日', unitEn: 'vessels/day', points: [] }));
  const trade = chokes.map(([en, zh]) => ({ key: en.toLowerCase().replace(/[^a-z0-9]+/g, '-'), nameZh: zh, nameEn: en, unitZh: '百万吨/日', unitEn: 'million tonnes/day', points: [] }));
  for (const f of features) {
    const a = f.attributes || {}; const idx = chokes.findIndex((c) => c[0] === a.portname); const d = String(a.date || ''); if (idx < 0 || !/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
    if (Number.isFinite(Number(a.n_total)) && a.n_total != null) vessels[idx].points.push([d, Number(a.n_total)]);
    if (Number.isFinite(Number(a.capacity)) && a.capacity != null) trade[idx].points.push([d, round(Number(a.capacity) / 1e6, 4)]);
  }
  for (const s of [...vessels, ...trade]) s.points.sort((a, b) => a[0].localeCompare(b[0]));
  const vCounts = vessels.map((s) => [s.key, s.points.length, s.points.at(-1)]);
  console.log('PortWatch vessel series', JSON.stringify(vCounts));
  const common = {
    group: 'economy', frequency: 'daily', chartType: 'line-area', sourceId: 'portwatch',
    sourceZh: 'IMF PortWatch — Daily Chokepoints Data（AIS 船舶信号估计；Kpler / UN Global Platform / IMF PortWatch；IMF Data Terms）',
    sourceEn: 'IMF PortWatch — Daily Chokepoints Data (AIS-based estimates; Kpler / UN Global Platform / IMF PortWatch; IMF Data Terms)',
    sourceUrl: 'https://portwatch.imf.org/pages/data-and-methodology',
    licenseZh: 'IMF Data Terms：可免费下载/再利用并署名 IMF（非商业）；商业再分发须联系 copyright@imf.org。推荐署名：Sources: Kpler; UN Global Platform; IMF PortWatch (portwatch.imf.org)。',
    licenseEn: 'IMF Data Terms: free reuse with IMF attribution (non-commercial); commercial redistribution requires contacting copyright@imf.org. Citation: Sources: Kpler; UN Global Platform; IMF PortWatch (portwatch.imf.org).',
    readZh: ['把海峡与运河的每日通航量当作全球贸易与地缘风险的“脉搏”：与运价、通胀、原油和股市波动对照。'],
    readEn: ['Read daily chokepoint transits as a pulse of global trade and geopolitical risk; pair with freight costs, inflation, oil and volatility.'],
    limitsZh: ['基于 AIS 信号与模型估计，非海关统计；同一船舶跨日只计一次并设 48 小时阈值；地缘冲突、天气与数据修订都会造成跳变；2019 年起。'],
    limitsEn: ['AIS-based model estimates, not customs statistics; multi-day transits counted once with a 48-hour threshold; geopolitical shocks, weather and revisions cause jumps; starts 2019.'],
    ...raw
  };
  indicators.push(base({
    ...common, id: 'portwatch-chokepoint-vessels', code: 'IMF PortWatch/Daily_Chokepoints_Data/n_total',
    titleZh: '全球 8 大咽喉要道每日通航船舶（艘/日）', titleEn: 'Daily vessel transits through 8 global chokepoints',
    unitZh: '艘/日', unitEn: 'vessels/day',
    methodZh: 'IMF PortWatch 每日咽喉要道数据 n_total：每个海峡/运河边界每 24 小时内的通航船舶次数（按 UTC 日期）；取 8 个主要咽喉要道原始值；不插值。',
    methodEn: 'IMF PortWatch daily chokepoints n_total: transit calls through each chokepoint boundary per UTC day; 8 major chokepoints; raw values, no interpolation.',
    series: vessels
  }));
  indicators.push(base({
    ...common, id: 'portwatch-chokepoint-trade-volume', code: 'IMF PortWatch/Daily_Chokepoints_Data/capacity',
    titleZh: '全球 8 大咽喉要道每日估计贸易量（百万吨/日）', titleEn: 'Estimated daily trade volume through 8 global chokepoints (million tonnes/day)',
    unitZh: '百万吨/日', unitEn: 'million tonnes/day',
    methodZh: 'IMF PortWatch 字段 capacity 实为估计贸易量（船舶载重吨×模型估计载荷率，单位公吨）；本页÷1e6 转百万吨/日；取 8 个咽喉要道原始值，不插值。',
    methodEn: 'PortWatch field capacity is estimated trade volume (ship DWT × modelled payload utilization, metric tons); divided by 1e6 to million tonnes/day; 8 chokepoints, raw values, no interpolation.',
    series: trade
  }));
}

// ---------- 2) Wikimedia Pageviews API — economic topics, English & Chinese Wikipedia ----------
{
  const topics = [
    ['inflation', 'Inflation', '通货膨胀', '通货膨胀', 'Inflation'],
    ['recession', 'Recession', '经济衰退', '经济衰退', 'Recession'],
    ['unemployment', 'Unemployment', '失业', '失业', 'Unemployment'],
    ['tariff', 'Tariff', '关税', '关税', 'Tariff'],
    ['bitcoin', 'Bitcoin', '比特币', '比特币', 'Bitcoin'],
    ['gold', 'Gold', '黄金', '黄金', 'Gold']
  ];
  const defs = [
    { lang: 'en', project: 'en.wikipedia', titleIdx: 1, seriesZhIdx: 2, labelZh: '英文维基', labelEn: 'English Wikipedia' },
    { lang: 'zh', project: 'zh.wikipedia', titleIdx: 2, seriesZhIdx: 3, labelZh: '中文维基', labelEn: 'Chinese Wikipedia' }
  ];
  for (const d of defs) {
    const rawObj = { source: 'Wikimedia Pageviews REST API', project: d.project, granularity: 'monthly', start: '2015-07', end: '2026-11', retrievedAt: new Date().toISOString(), articles: [] };
    const series = [];
    for (const t of topics) {
      const title = t[d.titleIdx];
      const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/${d.project}/all-access/user/${encodeURIComponent(title)}/monthly/20150701/20261201`;
      const json = JSON.parse((await fetchBuf(url)).toString('utf8'));
      const items = json.items || [];
      rawObj.articles.push({ title, items });
      const pts = items.map((it) => [String(it.timestamp).slice(0, 4) + '-' + String(it.timestamp).slice(4, 6), Number(it.views)]).filter(([m, v]) => m >= '2015-07' && m <= '2026-11' && Number.isFinite(v)).sort((a, b) => a[0].localeCompare(b[0]));
      series.push({ key: t[0], nameZh: d.lang === 'en' ? `${t[2]}（${d.labelZh}）` : t[3], nameEn: d.lang === 'en' ? t[4] : `${t[4]} (zh)`, unitZh: '次/月', unitEn: 'views/month', points: pts });
      console.log('Wikimedia', d.lang, title, pts.length, pts.at(-1));
    }
    const raw = writeRaw(`wikimedia-${d.lang}-economic-pageviews-monthly.json`, Buffer.from(JSON.stringify(rawObj)));
    const row = base({
      id: d.lang === 'en' ? 'wikimedia-econ-attention-en' : 'wikimedia-econ-attention-zh', group: 'society', frequency: 'monthly', chartType: 'line-area',
      titleZh: `维基百科经济金融词条月浏览量（${d.labelZh}，2015–2026）`, titleEn: `Monthly Wikipedia pageviews for economic topics (${d.labelEn}, 2015–2026)`,
      unitZh: '次/月', unitEn: 'views/month', sourceId: 'wikimedia', code: `Wikimedia Pageviews/${d.project}/user/monthly`,
      sourceZh: `Wikimedia Foundation — Pageviews REST API（${d.project}，all-access，user，monthly；CC0 1.0）`,
      sourceEn: `Wikimedia Foundation — Pageviews REST API (${d.project}, all-access, user, monthly; CC0 1.0)`,
      sourceUrl: 'https://api.wikimedia.org/wiki/API:Pageviews',
      licenseZh: 'CC0 1.0（Wikimedia Pageviews API 数据；无强制署名，本站署名 Wikimedia Foundation 为来源）', licenseEn: 'CC0 1.0 (Wikimedia Pageviews API data; attribution not required, Wikimedia Foundation credited as source)',
      methodZh: `Wikimedia Pageviews REST API per-article 月度量（project=${d.project}，access=all-access，agent=user），2015-07 至 2026-11；每个词条取全部月度完整值，剔除 2026-12 不完整月；不插值。`,
      methodEn: `Wikimedia Pageviews REST API per-article monthly views (project=${d.project}, access=all-access, agent=user), 2015-07 to 2026-11; complete months only, partial 2026-12 dropped; no interpolation.`,
      readZh: ['维基百科词条浏览量是公众“主动搜索/阅读”经济金融概念的注意力代理，可观察关税、通胀、衰退、比特币等话题的公众关注高峰。'],
      readEn: ['Wikipedia pageviews proxy public attention to economic concepts—watch spikes in tariffs, inflation, recession and Bitcoin attention.'],
      limitsZh: ['浏览量不等于民意或实际经济行为；只计人类用户（agent=user，排除爬虫）；页面改名、重定向与统计口径会变化；中文与英文维基受众不同，不可直接当作同一人群。'],
      limitsEn: ['Pageviews are not public opinion or economic behaviour; human users only (agent=user, bots excluded); renames/redirects and methodology changes matter; English and Chinese audiences differ.'],
      series, ...raw
    });
    indicators.push(row);
  }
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
  source: 'Wave D1 + D2 + D2b + D3 high-confidence open sources (Indeed, TSA, Opportunity Insights, Treasury, Open-Meteo; ILOSTAT, AMECO, GGDC/PWT, UN WPP; OWID, Maddison 2023; IMF PortWatch, Wikimedia Pageviews)',
  indicators: merged
};
fs.writeFileSync(snapPath, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
console.log(`WROTE ${indicators.length} Wave D3 indicators; snapshot total ${merged.length} -> ${snapPath}`);