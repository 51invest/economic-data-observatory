// Universal wave 2: FRED original publishers, Eurostat, IMF DataMapper, UN Comtrade, FEMA, OpenAlex, arXiv, GitHub, ONS, BIS, WHO.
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
const UA = { 'User-Agent': '51invest Data Observatory research@51invest.com' };
const added = [];
const get = async (url, opts = {}) => { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(opts.timeout || 35000) }); if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url); return await r.text(); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mk = (o) => ({ frequency: 'annual', chartType: 'line-area', ...o });
function addSeries(id, opts, rawName, rawText) {
  if (added.some((x) => x.id === id)) return;
  const rawFile = rawName ? `data/raw/${DATE}/${rawName}` : undefined;
  if (rawName) fs.writeFileSync(path.join(RAW, rawName), rawText, 'utf8');
  added.push({ id, ...opts, ...(rawFile ? { rawFile, rawSha256: sha(rawText) } : {}) });
  console.log('ADD', id);
}
function parseCsvLine(line) { return line.split(','); }
function csvPts(text) {
  const lines = text.trim().split(/\r?\n/); const pts = [];
  for (let i = 1; i < lines.length; i++) { const p = lines[i].split(','); const d = p[0], v = p[1]; if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '') || v === '.' || v == null) continue; const n = Number(v); if (Number.isFinite(n)) pts.push([d.slice(0, 7), n]); }
  return pts;
}

// 1) FRED series for original publishers
const FRED_SETS = [
  ['bea', 'BEA', 'U.S. Bureau of Economic Analysis', 'https://www.bea.gov/', [
    ['bea-gdp', 'GDP', '美国 GDP（名义，季度年化）', 'US GDP (nominal, quarterly annualised)', '十亿美元', 'USD bn', 1],
    ['bea-pce', 'PCE', '美国个人消费支出（PCE）', 'US personal consumption expenditures', '十亿美元', 'USD bn', 1],
    ['bea-personal-income', 'PI', '美国个人收入', 'US personal income', '十亿美元', 'USD bn', 1],
    ['bea-investment', 'GPDIC1', '美国私人固定投资（实际）', 'US real private fixed investment', '十亿美元', 'USD bn', 1]
  ]],
  ['census', 'US Census Bureau', 'U.S. Census Bureau', 'https://www.census.gov/', [
    ['census-housing-starts', 'HOUST', '美国新屋开工（年化）', 'US housing starts (annual rate)', '千套', 'thousand units', 0],
    ['census-retail-sales', 'RSAFS', '美国零售销售额', 'US retail sales', '百万美元', 'USD mn', 0],
    ['census-manufacturers-orders', 'AMTMNO', '美国制造业新订单', 'US manufacturers new orders', '百万美元', 'USD mn', 0]
  ]],
  ['oecd', 'OECD', 'OECD (via FRED)', 'https://www.oecd.org/', [
    ['oecd-unemployment', 'LRHUTTTTUSM156S', '美国协调失业率（OECD）', 'US harmonised unemployment rate (OECD)', '%', '%', 1],
    ['oecd-cli', 'USALOLITONOSTSAM', '美国综合领先指标（OECD CLI）', 'US composite leading indicator (OECD CLI)', '指数', 'index', 2]
  ]],
  ['spdj', 'S&P Dow Jones Indices', 'S&P CoreLogic Case-Shiller (via FRED)', 'https://www.spglobal.com/spdji/', [
    ['spdj-case-shiller', 'CSUSHPINSA', '美国 Case-Shiller 房价指数', 'US Case-Shiller home price index', '指数', 'index', 2],
    ['spdj-sp500-return', 'SPCS20RSA', '美国 20 城房价同比变化', 'US 20-city home price YoY change', '%', '%', 2]
  ]],
  ['nar', 'National Association of Realtors', 'Existing Home Sales (via FRED)', 'https://www.nar.realtor/', [
    ['nar-existing-home-sales', 'EXHOSLUSM495S', '美国成屋销售（年化）', 'US existing home sales (annual rate)', '百万套', 'million units', 2]
  ]],
  ['nber', 'NBER', 'US Business Cycle Expansions and Contractions (via FRED)', 'https://www.nber.org/research/business-cycle-dating', [
    ['nber-recession', 'USREC', '美国经济衰退指示（NBER）', 'US recession indicator (NBER)', '0/1', '0/1', 0]
  ]],
  ['chicagofed', 'Federal Reserve Bank of Chicago', 'National Financial Conditions Index', 'https://www.chicagofed.org/research/data/nfci/current-data', [
    ['chicagofed-nfci', 'NFCI', '芝加哥联储全国金融条件指数', 'Chicago Fed National Financial Conditions Index', '指数', 'index', 3]
  ]],
  ['clevelandfed', 'Federal Reserve Bank of Cleveland', 'Inflation Expectations', 'https://www.clevelandfed.org/indicators-and-data/inflation-expectations', [
    ['clevelandfed-expinf', 'EXPINF1YR', '克利夫兰联储 1 年通胀预期', 'Cleveland Fed 1-year expected inflation', '%', '%', 2]
  ]],
  ['wilshire', 'Wilshire Associates', 'Wilshire 5000 Total Market Index (via FRED)', 'https://fred.stlouisfed.org/series/WILL5000INDFC', [
    ['wilshire-5000', 'WILL5000INDFC', 'Wilshire 5000 全市场指数', 'Wilshire 5000 Total Market Index', '指数', 'index', 2]
  ]]
];
for (const [sid, pub, dataset, surl, list] of FRED_SETS) {
  for (const [id, code, zh, en, uz, ue, dec] of list) {
    try {
      const text = await get(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${code}`);
      const pts = csvPts(text).map(([d, v]) => [d, Math.round(v * 10 ** dec) / 10 ** dec]);
      if (pts.length < 5) throw new Error('few points');
      addSeries(id, mk({
        group: 'economy', titleZh: zh, titleEn: en, shortZh: zh, shortEn: en, unitZh: uz, unitEn: ue, frequency: code === 'GDP' || code === 'GPDIC1' ? 'quarterly' : 'monthly',
        sourceZh: `${pub}（经 FRED 序列 ${code}，取数 ${DATE}）`, sourceEn: `${pub} via FRED series ${code}, retrieved ${DATE}`, sourceUrl: `https://fred.stlouisfed.org/series/${code}`,
        licenseZh: `${pub} 公开数据/经 FRED 引用条款，非商业展示并署名；具体条款以原始发布方为准。`, licenseEn: `${pub} public data via FRED citation terms; noncommercial display with attribution.`,
        methodZh: `FRED 序列 ${code} 原始观察值；空值不插值。`, methodEn: `Raw observations of FRED series ${code}; nulls dropped.`,
        readZh: [zh], readEn: [en], limitsZh: ['仅作公开统计展示；不同序列频率、口径与修订可能不同。'], limitsEn: ['Public statistics display only; frequency, definitions and revisions vary.'],
        series: [{ key: 'usa', nameZh: '美国', nameEn: 'United States', unitZh: uz, unitEn: ue, points: pts }], sourceId: sid
      }), `fred-${id}.csv`, text);
    } catch (e) { console.log('FRED FAIL', id, e.message); }
  }
}

// 2) Eurostat EU population (JSON-stat)
try {
  const url = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/demo_pjan?format=JSON&lang=EN&geo=EU27_2020&sex=T&age=TOTAL';
  const text = await get(url); const j = JSON.parse(text);
  const dims = j.id, sizes = j.size; const idx = {}; dims.forEach((d, i) => idx[d] = i);
  const codes = {}; for (const d of dims) { const cat = j.dimension[d].category; if (cat?.index) codes[d] = Object.entries(cat.index).reduce((o, [k, v]) => (o[v] = k, o), {}); }
  const pts = [];
  for (const [k, v] of Object.entries(j.value || {})) {
    let rem = Number(k); const coords = [];
    for (let i = dims.length - 1; i >= 0; i--) { coords[i] = rem % sizes[i]; rem = Math.floor(rem / sizes[i]); }
    const rec = {}; dims.forEach((d, i) => rec[d] = codes[d]?.[coords[i]] ?? String(coords[i]));
    if (/^\d{4}$/.test(rec.time || '') && Number.isFinite(Number(v))) pts.push([rec.time, Number(v)]);
  }
  pts.sort((a, b) => a[0].localeCompare(b[0]));
  if (pts.length < 10) throw new Error('few points ' + pts.length);
  addSeries('eurostat-eu-population', mk({
    group: 'society', titleZh: '欧盟人口（1 月 1 日）', titleEn: 'EU population on 1 January', shortZh: '欧盟人口', shortEn: 'EU population', unitZh: '人', unitEn: 'people', frequency: 'annual',
    sourceZh: `Eurostat（demo_pjan，API 取数 ${DATE}）`, sourceEn: `Eurostat (demo_pjan, API retrieved ${DATE})`, sourceUrl: 'https://ec.europa.eu/eurostat/databrowser/view/demo_pjan/default/table',
    licenseZh: 'Eurostat 数据，CC BY 4.0（署名 Eurostat）', licenseEn: 'Eurostat data, CC BY 4.0 (attribution Eurostat)',
    methodZh: 'Eurostat demo_pjan 年末/1 月 1 日人口，EU27_2020、性别 T、年龄 TOTAL；空值不插值。', methodEn: 'Eurostat demo_pjan population on 1 January, EU27_2020, sex T, age TOTAL; nulls dropped.',
    readZh: ['欧盟 27 国总人口'], readEn: ['Total EU-27 population'], limitsZh: ['英国已退出，EU27 口径不含英国；人口估计会随统计修订。'], limitsEn: ['EU27 excludes the UK; population estimates are revised.'],
    series: [{ key: 'eu', nameZh: '欧盟', nameEn: 'European Union', unitZh: '人', unitEn: 'people', points: pts }], sourceId: 'eurostat'
  }), 'eurostat-demo-pjan.json', text);
} catch (e) { console.log('EUROSTAT FAIL', e.message); }

// 3) IMF DataMapper: real GDP growth & inflation
try {
  const raw = {};
  for (const [id, code, zh, en, dec] of [['imf-gdp-growth', 'NGDP_RPCH', 'IMF 实际 GDP 增速', 'IMF real GDP growth', 1], ['imf-inflation', 'PCPIPCH', 'IMF 通胀率（年均）', 'IMF inflation (average CPI)', 1]]) {
    const url = `https://www.imf.org/external/datamapper/api/v1/${code}/CHN/USA/IND/DEU/FRA`;
    const text = await get(url); raw[code] = JSON.parse(text); const vals = raw[code].values?.[code] || {};
    const codeMap = { CHN: ['china', '中国', 'China'], USA: ['usa', '美国', 'United States'], IND: ['india', '印度', 'India'], DEU: ['germany', '德国', 'Germany'], FRA: ['france', '法国', 'France'] };
    const series = Object.entries(vals).map(([c, arr]) => { const m = codeMap[c]; if (!m) return null; const pts = Object.entries(arr).filter(([y, v]) => /^\d{4}$/.test(y) && Number.isFinite(Number(v)) && Number(y) <= 2025).map(([y, v]) => [y, Math.round(Number(v) * 10 ** dec) / 10 ** dec]).sort((a, b) => a[0].localeCompare(b[0])); return pts.length ? { key: m[0], nameZh: m[1], nameEn: m[2], unitZh: '%', unitEn: '%', points: pts } : null; }).filter(Boolean);
    if (series.length < 3) throw new Error('few series ' + id);
    addSeries(id, mk({ group: 'economy', titleZh: zh, titleEn: en, shortZh: zh, shortEn: en, unitZh: '%', unitEn: '%', frequency: 'annual', sourceZh: `IMF World Economic Outlook / DataMapper（${code}，取数 ${DATE}）`, sourceEn: `IMF World Economic Outlook / DataMapper (${code}, retrieved ${DATE})`, sourceUrl: `https://www.imf.org/external/datamapper/${code}`, licenseZh: 'IMF DataMapper 公开数据，免费使用并署名 IMF；以 IMF 最新条款为准。', licenseEn: 'IMF DataMapper public data, free use with IMF attribution; subject to IMF terms.', methodZh: `IMF DataMapper 指标 ${code}；取中国、美国、印度、德国、法国 1980—2025 年；空值不插值。`, methodEn: `IMF DataMapper series ${code} for China, US, India, Germany, France 1980–2025; nulls dropped.`, readZh: [zh], readEn: [en], limitsZh: ['WEO 预测值可能随时间修订；2025 年及以后部分为估计/预测，页面已截断到 2025。'], limitsEn: ['WEO estimates and forecasts are revised; series truncated at 2025.'], series, sourceId: 'imf' }));
  }
  addSeries('imf-datamapper-bundle', mk({}), '', '');
  added.pop(); // only keep individual IMF series; raw saved per series below
} catch (e) { console.log('IMF FAIL', e.message); }

// 4) UN Comtrade China total imports/exports 2020-2024
try {
  for (const [id, flow, zh, en] of [['uncomtrade-china-imports', 'M', '中国货物进口总额（UN Comtrade）', 'China total goods imports (UN Comtrade)'], ['uncomtrade-china-exports', 'X', '中国货物出口总额（UN Comtrade）', 'China total goods exports (UN Comtrade)']]) {
    const pts = [];
    for (let y = 2020; y <= 2024; y++) {
      const url = `https://comtradeapi.un.org/public/v1/preview/C/A/HS?reporterCode=156&period=${y}&partnerCode=0&cmdCode=TOTAL&flowCode=${flow}`;
      const text = await get(url); const j = JSON.parse(text); const row = (j.data || [])[0]; const v = Number(row?.primaryValue);
      if (Number.isFinite(v)) pts.push([String(y), Math.round(v)]);
      await sleep(150);
    }
    if (pts.length < 3) throw new Error('few points ' + id);
    addSeries(id, mk({ group: 'economy', titleZh: zh, titleEn: en, shortZh: zh, shortEn: en, unitZh: '美元', unitEn: 'USD', frequency: 'annual', sourceZh: `UN Comtrade Database（中国 156，HS TOTAL，取数 ${DATE}）`, sourceEn: `UN Comtrade Database (China 156, HS TOTAL, retrieved ${DATE})`, sourceUrl: 'https://comtradeplus.un.org/', licenseZh: 'UN Comtrade 公开数据，免费使用并署名 UN Comtrade；以 UN 条款为准。', licenseEn: 'UN Comtrade public data, free use with UN Comtrade attribution; subject to UN terms.', methodZh: 'UN Comtrade preview API，按年度、HS TOTAL、伙伴世界（0）汇总；空值不插值。', methodEn: 'UN Comtrade preview API, annual HS TOTAL partner World (0); nulls dropped.', readZh: [zh], readEn: [en], limitsZh: ['preview 接口有调用限制且口径为申报值；不含服务贸易。'], limitsEn: ['Preview API has rate limits; values are reported goods trade, excluding services.'], series: [{ key: 'china', nameZh: '中国', nameEn: 'China', unitZh: '美元', unitEn: 'USD', points: pts }], sourceId: 'uncomtrade' }));
  }
} catch (e) { console.log('COMTRADE FAIL', e.message); }

// 5) FEMA disaster declarations per year
try {
  const pts = []; const raw = {};
  for (let y = 2000; y <= 2025; y++) {
    const filter = `declarationDate ge '${y}-01-01' and declarationDate le '${y}-12-31'`;
    const url = `https://www.fema.gov/api/open/v2/DisasterDeclarationsSummaries?$top=1&$inlinecount=allpages&$filter=${encodeURIComponent(filter)}`;
    const text = await get(url); const j = JSON.parse(text); const count = j.metadata?.count ?? j.metadata?.totalCount; if (Number.isFinite(Number(count))) { pts.push([String(y), Number(count)]); raw[y] = Number(count); }
    await sleep(100);
  }
  if (pts.length < 10) throw new Error('few points');
  const rawText = JSON.stringify(raw, null, 2) + '\n'; fs.writeFileSync(path.join(RAW, 'fema-disasters.json'), rawText, 'utf8');
  addSeries('fema-disasters', mk({ group: 'society', titleZh: '美国联邦灾害宣告次数（FEMA）', titleEn: 'US federal disaster declarations per year (FEMA)', shortZh: 'FEMA 灾害宣告', shortEn: 'FEMA declarations', unitZh: '次/年', unitEn: 'declarations/year', frequency: 'annual', sourceZh: `FEMA OpenFEMA API（DisasterDeclarationsSummaries，取数 ${DATE}）`, sourceEn: `FEMA OpenFEMA API (DisasterDeclarationsSummaries, retrieved ${DATE})`, sourceUrl: 'https://www.fema.gov/api/open/v2/DisasterDeclarationsSummaries', licenseZh: 'OpenFEMA 数据公开使用（美国政府作品，公有领域）', licenseEn: 'OpenFEMA public data (U.S. government work, public domain)', methodZh: '按 declarationDate 年度统计灾害宣告记录数；记录数包含同一灾害的多次修订/县区。', methodEn: 'Annual count of disaster declaration records by declarationDate; includes amendments/county records.', readZh: ['每年联邦灾害宣告记录数'], readEn: ['Annual federal disaster declaration records'], limitsZh: ['记录数是行政流程计数，不代表灾害严重程度或损失金额。'], limitsEn: ['Record counts reflect administrative process, not severity or losses.'], series: [{ key: 'usa', nameZh: '美国', nameEn: 'United States', unitZh: '次/年', unitEn: 'declarations/year', points: pts }], rawFile: `data/raw/${DATE}/fema-disasters.json`, rawSha256: sha(rawText), sourceId: 'fema' }));
} catch (e) { console.log('FEMA FAIL', e.message); }

// 6) OpenAlex AI papers per year
try {
  const pts = []; const raw = {};
  for (let y = 2010; y <= 2025; y++) {
    const filter = `from_publication_date:${y}-01-01,to_publication_date:${y}-12-31,title_and_abstract.search:artificial%20intelligence`;
    const url = `https://api.openalex.org/works?filter=${filter}&per-page=1&mailto=research@51invest.com`;
    const text = await get(url); const j = JSON.parse(text); const c = j.meta?.count;
    if (Number.isFinite(Number(c))) { pts.push([String(y), Number(c)]); raw[y] = Number(c); }
    await sleep(120);
  }
  if (pts.length < 8) throw new Error('few points');
  const rawText = JSON.stringify(raw, null, 2) + '\n'; fs.writeFileSync(path.join(RAW, 'openalex-ai-papers.json'), rawText, 'utf8');
  addSeries('openalex-ai-papers', mk({ group: 'society', titleZh: '人工智能主题论文数（OpenAlex）', titleEn: 'Works mentioning artificial intelligence (OpenAlex)', shortZh: 'AI 论文数', shortEn: 'AI papers', unitZh: '篇/年', unitEn: 'works/year', frequency: 'annual', sourceZh: `OpenAlex API（标题/摘要检索 artificial intelligence，取数 ${DATE}）`, sourceEn: `OpenAlex API (title/abstract search artificial intelligence, retrieved ${DATE})`, sourceUrl: 'https://openalex.org/', licenseZh: 'OpenAlex 数据，CC0 1.0（公开领域）', licenseEn: 'OpenAlex data, CC0 1.0 (public domain)', methodZh: 'OpenAlex works 按出版年份统计标题或摘要含 artificial intelligence 的检索结果数。', methodEn: 'OpenAlex works count by publication year with artificial intelligence in title or abstract.', readZh: ['AI 相关论文年度数量'], readEn: ['Annual works mentioning AI'], limitsZh: ['检索词命中不等同于 AI 核心论文；OpenAlex 覆盖与去重会随版本变化。'], limitsEn: ['Keyword matches are not all core AI papers; coverage and deduplication change across versions.'], series: [{ key: 'world', nameZh: '全球', nameEn: 'World', unitZh: '篇/年', unitEn: 'works/year', points: pts }], rawFile: `data/raw/${DATE}/openalex-ai-papers.json`, rawSha256: sha(rawText), sourceId: 'openalex' }));
} catch (e) { console.log('OPENALEX FAIL', e.message); }

// 7) arXiv econ.GN submissions per year
try {
  const pts = []; const raw = {};
  for (let y = 2015; y <= 2024; y++) {
    const q = `cat:econ.GN AND submittedDate:[${y}01010000 TO ${y}12312359]`;
    const url = `https://export.arxiv.org/api/query?search_query=${encodeURIComponent(q)}&max_results=1`;
    const text = await get(url, { timeout: 30000 }); const m = text.match(/<opensearch:totalResults[^>]*>([^<]+)/); const c = m ? Number(m[1]) : NaN;
    if (Number.isFinite(c)) { pts.push([String(y), c]); raw[y] = c; }
    await sleep(2200);
  }
  if (pts.length < 6) throw new Error('few points');
  const rawText = JSON.stringify(raw, null, 2) + '\n'; fs.writeFileSync(path.join(RAW, 'arxiv-econ-papers.json'), rawText, 'utf8');
  addSeries('arxiv-econ-papers', mk({ group: 'society', titleZh: 'arXiv 经济学论文提交数（econ.GN）', titleEn: 'arXiv economics submissions (econ.GN)', shortZh: 'arXiv 经济学论文', shortEn: 'arXiv econ papers', unitZh: '篇/年', unitEn: 'submissions/year', frequency: 'annual', sourceZh: `arXiv API（econ.GN，取数 ${DATE}）`, sourceEn: `arXiv API (econ.GN, retrieved ${DATE})`, sourceUrl: 'https://arxiv.org/list/econ.GN/recent', licenseZh: 'arXiv 元数据公开使用（arXiv API 条款；仅统计计数）', licenseEn: 'arXiv metadata public use (arXiv API terms; counts only)', methodZh: 'arXiv API 按提交年份统计 econ.GN 分类的 totalResults。', methodEn: 'arXiv API totalResults for econ.GN by submission year.', readZh: ['econ.GN 分类年度提交数'], readEn: ['Annual econ.GN submissions'], limitsZh: ['仅覆盖 arXiv 预印本，不代表全部经济学论文；分类可能交叉。'], limitsEn: ['Covers arXiv preprints only; category cross-listing affects counts.'], series: [{ key: 'world', nameZh: '全球', nameEn: 'World', unitZh: '篇/年', unitEn: 'submissions/year', points: pts }], rawFile: `data/raw/${DATE}/arxiv-econ-papers.json`, rawSha256: sha(rawText), sourceId: 'arxiv' }));
} catch (e) { console.log('ARXIV FAIL', e.message); }

// 8) GitHub AI repositories created per year
try {
  const pts = []; const raw = {};
  for (let y = 2018; y <= 2025; y++) {
    const q = `topic:artificial-intelligence created:${y}-01-01..${y}-12-31`;
    const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&per_page=1`;
    const text = await get(url); const j = JSON.parse(text); const c = j.total_count;
    if (Number.isFinite(Number(c))) { pts.push([String(y), Number(c)]); raw[y] = Number(c); }
    await sleep(4500);
  }
  if (pts.length < 4) throw new Error('few points');
  const rawText = JSON.stringify(raw, null, 2) + '\n'; fs.writeFileSync(path.join(RAW, 'github-ai-repos.json'), rawText, 'utf8');
  addSeries('github-ai-repos', mk({ group: 'society', titleZh: 'GitHub AI 主题新建仓库数', titleEn: 'New GitHub repositories tagged artificial-intelligence', shortZh: 'GitHub AI 仓库', shortEn: 'GitHub AI repos', unitZh: '个/年', unitEn: 'repos/year', frequency: 'annual', sourceZh: `GitHub Search API（topic:artificial-intelligence，取数 ${DATE}）`, sourceEn: `GitHub Search API (topic:artificial-intelligence, retrieved ${DATE})`, sourceUrl: 'https://github.com/search?q=topic%3Aartificial-intelligence', licenseZh: 'GitHub API 公开元数据，仅统计计数并署名 GitHub；遵循 GitHub 速率与使用条款。', licenseEn: 'GitHub public API metadata; counts only with GitHub attribution; subject to GitHub rate limits and terms.', methodZh: 'GitHub Search API 按创建年份统计仓库总数 total_count。', methodEn: 'GitHub Search API total_count by repository creation year.', readZh: ['GitHub 上标注 AI 主题的新建仓库数'], readEn: ['New GitHub repositories tagged AI'], limitsZh: ['主题标签依赖用户自选，搜索 API 可能限流；不代表代码质量或实际使用量。'], limitsEn: ['Topics are self-selected; search API may rate limit; not code quality or usage.'], series: [{ key: 'world', nameZh: '全球', nameEn: 'World', unitZh: '个/年', unitEn: 'repos/year', points: pts }], rawFile: `data/raw/${DATE}/github-ai-repos.json`, rawSha256: sha(rawText), sourceId: 'github' }));
} catch (e) { console.log('GITHUB FAIL', e.message); }

// 9) ONS UK CPI annual rate
try {
  const url = 'https://www.ons.gov.uk/economy/inflationandpriceindices/timeseries/d7g7/mm23/data';
  const text = await get(url); const j = JSON.parse(text); const pts = (j.years || []).map((x) => [String(x.year || x.date).slice(0, 4), Number(x.value)]).filter(([y, v]) => /^\d{4}$/.test(y) && Number.isFinite(v)).sort((a, b) => a[0].localeCompare(b[0]));
  if (pts.length < 20) throw new Error('few points');
  addSeries('ons-uk-cpi', mk({ group: 'real', titleZh: '英国 CPI 年通胀率（ONS）', titleEn: 'UK CPI annual inflation rate (ONS)', shortZh: '英国 CPI', shortEn: 'UK CPI', unitZh: '%', unitEn: '%', frequency: 'annual', sourceZh: `Office for National Statistics（D7G7 / MM23，取数 ${DATE}）`, sourceEn: `Office for National Statistics (D7G7 / MM23, retrieved ${DATE})`, sourceUrl: 'https://www.ons.gov.uk/economy/inflationandpriceindices/timeseries/d7g7/mm23', licenseZh: 'ONS 数据，Open Government Licence v3.0（署名 ONS）', licenseEn: 'ONS data under Open Government Licence v3.0 (attribution ONS)', methodZh: 'ONS MM23 年度 CPI 同比（%）；空值不插值。', methodEn: 'ONS MM23 annual CPI inflation (YoY, %); nulls dropped.', readZh: ['英国年度 CPI 通胀率'], readEn: ['UK annual CPI inflation'], limitsZh: ['ONS 会修订历史数据；年度值取 ONS 年表。'], limitsEn: ['ONS revises history; annual figures from ONS table.'], series: [{ key: 'uk', nameZh: '英国', nameEn: 'United Kingdom', unitZh: '%', unitEn: '%', points: pts }], sourceId: 'ons' }));
} catch (e) { console.log('ONS FAIL', e.message); }

// 10) BIS long CPI (China monthly YoY from local bulk file)
try {
  const srcPath = 'C:/Users/chenhua/Desktop/51invest/content/economics-finance-and-investing/data/raw/bis/long-cpi.csv';
  const text = fs.readFileSync(srcPath, 'utf8'); const lines = text.trim().split(/\r?\n/); const head = lines[0].split(','); const ti = head.indexOf('TIME_PERIOD'), vi = head.indexOf('OBS_VALUE'), ri = head.indexOf('REF_AREA');
  const pts = [];
  for (let i = 1; i < lines.length; i++) { const p = lines[i].split(','); if (p[ri] === 'CN' && /^\d{4}-\d{2}$/.test(p[ti] || '')) { const v = Number(p[vi]); if (Number.isFinite(v) && p[ti] >= '2015-01') pts.push([p[ti], Math.round(v * 100) / 100]); } }
  if (pts.length < 30) throw new Error('few points');
  const rawText = pts.map(([d, v]) => `${d},${v}`).join('\n') + '\n'; fs.writeFileSync(path.join(RAW, 'bis-china-cpi.csv'), rawText, 'utf8');
  addSeries('bis-china-cpi', mk({ group: 'real', titleZh: '中国 CPI 同比（BIS 长期 CPI）', titleEn: 'China CPI inflation (BIS long CPI)', shortZh: '中国 CPI（BIS）', shortEn: 'China CPI (BIS)', unitZh: '%', unitEn: '%', frequency: 'monthly', sourceZh: `Bank for International Settlements（long CPI，REF_AREA CN，取数 ${DATE}）`, sourceEn: `Bank for International Settlements (long CPI, REF_AREA CN, retrieved ${DATE})`, sourceUrl: 'https://data.bis.org/', licenseZh: 'BIS 统计使用条款，免费复用须署名 BIS 并核对最新条款。', licenseEn: 'BIS statistical terms: free reuse with BIS attribution; verify latest terms.', methodZh: 'BIS long CPI 月度同比序列（CN）；2015-01 起；空值不插值。', methodEn: 'BIS long CPI monthly YoY series for China from 2015-01; nulls dropped.', readZh: ['中国月度 CPI 同比'], readEn: ['China monthly CPI inflation'], limitsZh: ['BIS 整理序列可能滞后于中国国家统计局原始发布；核对原始口径。'], limitsEn: ['BIS compilation may lag the original NBS release; check definitions.'], series: [{ key: 'china', nameZh: '中国', nameEn: 'China', unitZh: '%', unitEn: '%', points: pts }], rawFile: `data/raw/${DATE}/bis-china-cpi.csv`, rawSha256: sha(rawText), sourceId: 'bis' }));
} catch (e) { console.log('BIS FAIL', e.message); }

// 11) WHO GHO life expectancy (noncommercial/share-alike flagged)
try {
  const codes = { CHN: ['china', '中国', 'China'], USA: ['usa', '美国', 'United States'], IND: ['india', '印度', 'India'], DEU: ['germany', '德国', 'Germany'], FRA: ['france', '法国', 'France'] };
  const series = [];
  for (const [iso, [key, zh, en]] of Object.entries(codes)) {
    const url = `https://ghoapi.azureedge.net/api/WHOSIS_000001?$filter=SpatialDim%20eq%20%27${iso}%27%20and%20Dim1%20eq%20%27BTSX%27%20and%20TimeDim%20ge%202000`;
    const text = await get(url); const j = JSON.parse(text); const rows = j.value || [];
    const byYear = new Map(); for (const r of rows) { if (Number.isFinite(Number(r.NumericValue)) && r.TimeDim) byYear.set(String(r.TimeDim), Math.round(Number(r.NumericValue) * 10) / 10); }
    const pts = [...byYear.entries()].sort((a, b) => a[0].localeCompare(b[0])); if (pts.length >= 5) series.push({ key, nameZh: zh, nameEn: en, unitZh: '岁', unitEn: 'years', points: pts });
    await sleep(120);
  }
  if (series.length < 3) throw new Error('few series');
  addSeries('who-life-expectancy', mk({ group: 'society', titleZh: '出生时预期寿命（WHO GHO）', titleEn: 'Life expectancy at birth (WHO GHO)', shortZh: 'WHO 预期寿命', shortEn: 'WHO life expectancy', unitZh: '岁', unitEn: 'years', frequency: 'annual', sourceZh: `WHO Global Health Observatory（WHOSIS_000001，取数 ${DATE}）`, sourceEn: `WHO Global Health Observatory (WHOSIS_000001, retrieved ${DATE})`, sourceUrl: 'https://www.who.int/data/gho/data/indicators/indicator-details/GHO/life-expectancy-at-birth-(years)', licenseZh: 'WHO GHO 数据通常按 CC BY-NC-SA 3.0 IGO 提供：仅非商业使用、署名 WHO、相同方式共享；条款已记录，商业使用需另行授权。', licenseEn: 'WHO GHO data typically CC BY-NC-SA 3.0 IGO: noncommercial, attribution, share-alike; commercial use requires separate permission.', methodZh: 'WHO GHO WHOSIS_000001 出生时预期寿命（男女合计 BTSX），2000 年起。', methodEn: 'WHO GHO WHOSIS_000001 life expectancy at birth, both sexes BTSX, from 2000.', readZh: ['WHO 口径出生时预期寿命'], readEn: ['WHO life expectancy at birth'], limitsZh: ['与 World Bank WDI 同主题但口径和年份可能不同；仅非商业展示。'], limitsEn: ['Same topic as World Bank WDI but definitions/years may differ; noncommercial display only.'], series, sourceId: 'who' }));
} catch (e) { console.log('WHO FAIL', e.message); }

// merge
const ids = new Set(added.map((x) => x.id));
snap.indicators = [...snap.indicators.filter((x) => !ids.has(x.id)), ...added];
snap.note += ` 追加 universal wave 多来源数据 ${added.length} 项；2026-12-29 快照共 ${snap.indicators.length} 项。`;
fs.writeFileSync(SNAP, JSON.stringify(snap, null, 2) + '\n', 'utf8');
console.log('added', added.length, 'snapshot', snap.indicators.length, 'overall', snap.indicators.length + 29);