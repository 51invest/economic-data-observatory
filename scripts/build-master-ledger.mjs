// Build the public master source ledger (JSON/CSV/Markdown) from registry + candidates + Q4 licence review.
// Run: node scripts/build-master-ledger.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2026-12-30';
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const reg = readJson(path.join(ROOT, 'data-sources', 'registry.json'));
const cand = readJson(path.join(ROOT, 'data-sources', 'candidates.json'));
const lic = readJson(path.join(ROOT, 'data-sources', 'license-review-2026-Q4.json'));

// Merge snapshots to compute per-source series/points/coverage.
const snapshots = fs.readdirSync(path.join(ROOT, 'data', 'snapshots'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(ROOT, 'data', 'snapshots', entry.name, 'indicators.json')))
  .map((entry) => entry.name)
  .sort();
const indMap = new Map();
for (const d of snapshots) {
  const sf = path.join(ROOT, 'data', 'snapshots', d, 'indicators.json');
  if (!fs.existsSync(sf)) continue;
  for (const ind of readJson(sf).indicators || []) indMap.set(ind.id, ind);
}
const licBySource = new Map(lic.sources.map((s) => [s.sourceId, s]));

// R101 (2027-01-01): freshness facts — date comparisons and counts only; values and snapshots untouched.
const DATE_RE = /^\d{4}(-\d{2}(-\d{2})?)?$/;
const FRESH_CAP = snapshots.length ? snapshots[snapshots.length - 1] : null; // ignore projection dates beyond the latest snapshot
const latestDateOf = (ind) => {
  let best = null;
  for (const se of ind?.series || []) {
    const pts = se.points || [];
    for (let i = pts.length - 1; i >= 0; i--) {
      const d = String(pts[i]?.[0] ?? '');
      const dEnd = /^\d{4}$/.test(d) ? `${d}-12-31` : d; // year-only annual values are dated at year-end for the freshness cap
      if (DATE_RE.test(d) && (!FRESH_CAP || dEnd <= FRESH_CAP)) { if (!best || d > best) best = d; break; }
    }
  }
  return best;
};
const medianOf = (arr) => {
  const a = arr.filter(Boolean).slice().sort();
  if (!a.length) return null;
  return a[Math.floor((a.length - 1) / 2)];
};
const FRESH_FREQ = ['daily', 'weekly', 'monthly', 'quarterly', 'annual'];
const indLatest = new Map();
for (const [id, ind] of indMap) indLatest.set(id, latestDateOf(ind));
const snapTimeline = [];
{
  const seenIds = new Set();
  for (const d of snapshots) {
    const sf = path.join(ROOT, 'data', 'snapshots', d, 'indicators.json');
    const sj = readJson(sf);
    const list = sj.indicators || [];
    let added = 0;
    for (const ind of list) { if (!seenIds.has(ind.id)) { seenIds.add(ind.id); added++; } }
    snapTimeline.push({ date: d, snapshotId: sj.snapshotId || d, retrievedAt: sj.retrievedAt || null, updated: list.length, added, total: seenIds.size });
  }
}

const REGION = {
  global: ['全球 / 多国', 'Global / multi-country'],
  us: ['美国', 'United States'],
  uk: ['英国', 'United Kingdom'],
  eu: ['欧元区 / 欧盟', 'Euro area / EU'],
  canada: ['加拿大', 'Canada'],
  china: ['中国 / 香港', 'China / Hong Kong'],
  japan: ['日本', 'Japan'],
  australia: ['澳大利亚', 'Australia'],
  netherlands: ['荷兰', 'Netherlands'],
  switzerland: ['瑞士', 'Switzerland']
};
const TYPE = {
  intl: ['国际组织与多边机构', 'International & multilateral organisations'],
  gov: ['政府统计与公共机构', 'Government statistics & public bodies'],
  cb: ['央行与金融监管', 'Central banks & financial authorities'],
  academic: ['学术与研究机构', 'Academic & research institutions'],
  market: ['市场与商业数据', 'Market & commercial data'],
  open: ['开放平台与社区', 'Open platforms & communities']
};
const THEME = {
  macro: ['宏观经济与国民账户', 'Macro & national accounts'],
  prices: ['价格、通胀与消费', 'Prices, inflation & consumption'],
  labor: ['就业、工资与劳动力', 'Jobs, wages & labour'],
  money: ['货币、利率与金融市场', 'Money, rates & financial markets'],
  fiscal: ['财政、债务与公共部门', 'Fiscal, debt & public sector'],
  housing: ['住房与房地产', 'Housing & real estate'],
  trade: ['贸易、航运与供应链', 'Trade, shipping & supply chains'],
  agri: ['农业与粮食', 'Agriculture & food'],
  energy: ['能源、气候与环境', 'Energy, climate & environment'],
  society: ['人口、健康、教育与社会', 'Population, health, education & society'],
  tech: ['科技、创新与研究', 'Science, innovation & research'],
  business: ['商业活力与创业', 'Business dynamism & entrepreneurship'],
  attention: ['公众注意力与文化', 'Public attention & culture'],
  disaster: ['灾害与基础设施', 'Disasters & infrastructure'],
  governance: ['治理与制度', 'Governance & institutions'],
  sdg: ['可持续发展与综合', 'Sustainable development & composite'],
  travel: ['交通、出行与旅游', 'Travel, mobility & tourism'],
  poverty: ['贫困、发展与不平等', 'Poverty, development & inequality']
};
const REVIEW = { 'verified-standard': ['标准', 'Standard'], watch: ['观察', 'Watch'], 'restricted-display': ['限展示', 'Display-only'] };
// R105 (2027-01-01): explicit, per-source licence-use verdict (based on reviewed licence fields; not legal advice).
function buildUseVerdict(reviewKey, s) {
  if (reviewKey === 'restricted-display') {
    return {
      usePermitted: 'display-only',
      useVerdictZh: `符合许可条款（限展示）：${s.licenseName} 仅允许页面展示、评论与署名；不提供原始批量下载、不批量再分发。`,
      useVerdictEn: `Compliant (display-only): ${s.licenseName} allows page display, commentary and attribution only; no raw bulk download or bulk redistribution.`
    };
  }
  if (reviewKey === 'watch') {
    return {
      usePermitted: 'conditional',
      useVerdictZh: `符合许可条款（有条件，观察级）：已按 ${s.licenseName} 署名并限定在非商业展示/评论范围；第三方原始序列不批量再分发，每季度复核条款。`,
      useVerdictEn: `Compliant (conditional, watch): attributed under ${s.licenseName} and limited to non-commercial display/commentary; no bulk redistribution of third-party series; terms reviewed quarterly.`
    };
  }
  return {
    usePermitted: 'yes',
    useVerdictZh: `符合许可条款：${s.licenseName} 允许本站展示、再分发与改编原始值；已署名并注明修改，未附加额外限制。`,
    useVerdictEn: `Compliant: ${s.licenseName} permits display, redistribution and adaptation of raw values; attributed with a modification notice and no additional restrictions.`
  };
}

// [region, type, theme]
const META = {
  'cbs-nl': ['netherlands', 'gov', 'prices'],
  snb: ['switzerland', 'cb', 'money'],
  altme: ['global', 'market', 'money'],
  ameco: ['eu', 'gov', 'macro'],
  arxiv: ['global', 'open', 'tech'],
  bankofcanada: ['canada', 'cb', 'money'],
  boj: ['japan', 'cb', 'macro'],
  statcan: ['canada', 'gov', 'macro'],
  rba: ['australia', 'cb', 'macro'],
  unctadstat: ['global', 'intl', 'trade'],
  'ember-electricity': ['global', 'open', 'energy'],
  bundesbank: ['eu', 'cb', 'macro'],
  bea: ['us', 'gov', 'macro'],
  bis: ['global', 'intl', 'money'],
  bls: ['us', 'gov', 'prices'],
  boe: ['uk', 'cb', 'money'],
  cboe: ['us', 'market', 'money'],
  census: ['us', 'gov', 'macro'],
  'census-bfs': ['us', 'gov', 'business'],
  chicagofed: ['us', 'cb', 'money'],
  clevelandfed: ['us', 'cb', 'prices'],
  dol: ['us', 'gov', 'labor'],
  ecb: ['eu', 'cb', 'money'],
  eia: ['us', 'gov', 'energy'],
  eurostat: ['eu', 'gov', 'society'],
  faostat: ['global', 'intl', 'agri'],
  fed: ['us', 'cb', 'money'],
  fema: ['us', 'gov', 'disaster'],
  fred: ['us', 'cb', 'money'],
  freddie: ['us', 'market', 'housing'],
  ggdc: ['global', 'academic', 'labor'],
  github: ['global', 'open', 'tech'],
  'hm-land-registry': ['uk', 'gov', 'housing'],
  'ice-bofa': ['us', 'market', 'money'],
  ilo: ['global', 'intl', 'labor'],
  imf: ['global', 'intl', 'prices'],
  'imf-datamapper': ['global', 'intl', 'macro'],
  indeed: ['global', 'market', 'labor'],
  maddison: ['global', 'academic', 'macro'],
  nar: ['us', 'market', 'housing'],
  nasa: ['global', 'gov', 'energy'],
  'nasa-power': ['global', 'gov', 'energy'],
  nasdaq: ['us', 'market', 'money'],
  nber: ['us', 'academic', 'macro'],
  noaa: ['global', 'gov', 'energy'],
  nyfed: ['us', 'cb', 'money'],
  oecd: ['global', 'intl', 'macro'],
  'oecd-sdmx': ['global', 'intl', 'macro'],
  ons: ['uk', 'gov', 'prices'],
  openalex: ['global', 'open', 'tech'],
  openmeteo: ['global', 'open', 'energy'],
  oppins: ['us', 'academic', 'labor'],
  owid: ['global', 'academic', 'society'],
  philadelphiafed: ['us', 'cb', 'macro'],
  portwatch: ['global', 'intl', 'trade'],
  prism: ['us', 'academic', 'energy'],
  spdj: ['us', 'market', 'housing'],
  stlouisfed: ['us', 'cb', 'money'],
  tencent: ['china', 'market', 'money'],
  treasury: ['us', 'gov', 'fiscal'],
  tsa: ['us', 'gov', 'travel'],
  umich: ['us', 'academic', 'prices'],
  uncomtrade: ['global', 'intl', 'trade'],
  unwpp: ['global', 'intl', 'society'],
  usgs: ['us', 'gov', 'disaster'],
  wikimedia: ['global', 'open', 'attention'],
  'undp-hdr': ['global', 'intl', 'society'],
  'fao-fpi': ['global', 'intl', 'agri'],
  unhcr: ['global', 'intl', 'society'],
  'harvard-atlas': ['global', 'academic', 'trade'],
  'gcp-carbon-budget': ['global', 'academic', 'energy'],
  'un-sdg': ['global', 'intl', 'sdg'],
  fdic: ['us', 'gov', 'money'],
  'noaa-ncei': ['global', 'gov', 'energy']
};
const WB_THEME = {
  wdi: 'macro', pink: 'prices', wgi: 'governance', ids: 'trade', eds: 'society', gds: 'society', hnp: 'society',
  job: 'macro', gep: 'macro', fdx: 'money', gfd: 'money', uhc: 'society', wac: 'macro', hci: 'society', lpi: 'trade',
  esg: 'energy', fpn: 'agri', id4d: 'society', snp: 'poverty', snt: 'society', wbi: 'governance', hpi: 'society',
  hpp: 'society', ccd: 'energy', cpi: 'governance', sdg: 'sdg', ef2: 'tech', eft: 'tech', wat: 'sdg', adi: 'agri',
  wda: 'agri', rws: 'money', rpwrecv: 'money', gem: 'macro', se4: 'energy', spi: 'governance', join: 'society', hed: 'society', gsp: 'poverty', qpsd: 'money', qeds: 'money', jedh: 'money', edb: 'trade'
};
for (const [k, theme] of Object.entries(WB_THEME)) META[`worldbank-${k}`] = ['global', 'intl', theme];

const USE_ZH = {
  tencent: '仅用于页面展示与评论（上证/恒生指数与 MA20）；不提供原始批量数据下载，不批量再分发。',
  altme: '仅页面展示并署名 Alternative.me；不批量再分发原始数据。',
  github: '仅展示按主题统计的公开仓库计数；不批量抓取代码，遵守 API 速率限制。',
  portwatch: '非商业展示与再分发，完整署名 Kpler / UN Global Platform / IMF PortWatch；商业再分发需 IMF 许可。',
  imf: '经 FRED 获取 IMF 大宗商品价格；非商业展示并署名 IMF/FRED，不批量再分发受限序列。',
  'imf-datamapper': '用于 IMF WEO 宏观指标页与国别对比；非商业展示并署名 IMF，数据为 1980–2025 历史值（不含预测）。',
  'oecd-sdmx': '用于 OECD 调和失业率、CPI 同比、长短期利率、综合领先指标 CLI 与 GDP 环比指标页、主题图室与 Terminal 数据画板；按 OECD 条款署名并注明访问日期，不暗示 OECD 背书。',
  bundesbank: '用于德国政策利率、CPI/HICP 同比、实际 GDP 链式指数与失业率指标页、图室与 Terminal 数据画板；经 DBnomics BUBA 获取并注明“Source: Deutsche Bundesbank statistics”，原值不改。',
  boj: '用于日本企业物价指数 CGPI、企业服务价格指数 SPPI 与经常项目净额指标页、图室与 Terminal 数据画板；依据 BOJ 版权条款仅非商业展示并署名 Bank of Japan，原值不改。',
  statcan: '用于加拿大联邦财政收支、一般政府债务、支出法实际 GDP 与服务贸易指标页、图室与 Terminal 数据画板；按 Statistics Canada Open Licence 标注“Adapted from Statistics Canada”。',
  rba: '用于澳大利亚现金利率、CPI 通胀与劳动力市场（失业率/参与率/就业）指标页、图室与 Terminal 数据画板；按 RBA 版权声明署名“Source: Reserve Bank of Australia”，ABS 来源数据另注 ABS。',
  unctadstat: '用于班轮航运连通性指数、初级商品价格指数与集装箱港口吞吐量指标页、图室与 Terminal 数据画板；按 CC BY 3.0 IGO 署名 UNCTADstat，并明示 DBnomics 镜像 2018/2019 年数据版本。',
  'ember-electricity': '用于全球电力结构、发电量（总/清洁/化石）与电力碳排放强度指标页、图室与 Terminal 数据画板；按 CC BY 4.0 署名 Ember（Yearly electricity data, Ember）。',
  fred: 'FRED 平台序列（TED 利差、穆迪 Aaa/Baa 企业债收益率、GDPNow 即时预测、WEI 每周经济指数）；非商业展示并署名 FRED/原始发布方，不批量再分发受限第三方序列。',
  prism: '用于气候指标页与“气候与粮仓”图室；署名 PRISM Group, Oregon State University, https://prism.oregonstate.edu, accessed 2026-12-30。',
  'hm-land-registry': '用于 UKHPI 指标页与“英国房价脉搏”图室；署名 HM Land Registry 并注明是否修改；非官方统计。',
  faostat: '用于主粮产量指标页与“气候与粮仓”图室；署名 FAO, FAOSTAT（CC BY 4.0）并注明修改。',
  openmeteo: '用于天气/气候指标页与主题图室；署名 Open-Meteo 与 ERA5/Copernicus（CC BY 4.0）。',
  tencent_en_note: ''
};
const USE_EN = {
  tencent: 'Display and commentary only (SSE/Hang Seng index & MA20); no raw bulk download or redistribution.',
  altme: 'Display only with Alternative.me attribution; no bulk redistribution of raw data.',
  github: 'Repository topic counts only; no bulk code harvesting; respects API rate limits.',
  portwatch: 'Non-commercial display and redistribution with full Kpler / UN Global Platform / IMF PortWatch attribution; commercial reuse requires IMF permission.',
  imf: 'IMF commodity prices via FRED; non-commercial display with IMF/FRED attribution; no bulk redistribution of restricted series.',
  'imf-datamapper': 'IMF WEO macro indicator pages and cross-country comparisons; non-commercial display with IMF attribution; 1980–2025 historical values only (no projections).',
  'oecd-sdmx': 'OECD harmonised unemployment, CPI YoY, long/short-term rates, composite leading indicators and GDP QoQ pages, theme rooms and Terminal data studio; OECD citation with access date; no OECD endorsement implied.',
  bundesbank: 'German policy rates, CPI/HICP YoY, real GDP chain-linked index and unemployment pages, theme rooms and Terminal data studio; via DBnomics BUBA with “Source: Deutsche Bundesbank statistics”, values unmodified.',
  boj: 'Japan CGPI, SPPI and current account balance pages, theme rooms and Terminal data studio; non-commercial display with Bank of Japan credit under BOJ copyright terms, values unmodified.',
  statcan: 'Canada federal fiscal, general government debt, real GDP and services trade pages, theme rooms and Terminal data studio; “Adapted from Statistics Canada” notice under the Open Licence.',
  rba: 'Australia cash rate, CPI inflation and labour market (unemployment/participation/employment) pages, theme rooms and Terminal data studio; RBA attribution, ABS-sourced data noted.',
  unctadstat: 'UNCTADstat liner shipping connectivity, commodity price indices and container port throughput pages, theme rooms and Terminal data studio; CC BY 3.0 IGO attribution to UNCTADstat with DBnomics 2018/2019 vintage disclosed.',
  'ember-electricity': 'Global electricity mix, generation (total/clean/fossil) and power emissions intensity pages, theme rooms and Terminal data studio; CC BY 4.0 attribution to Ember (Yearly electricity data, Ember).',
  fred: 'FRED platform series (TED spread, Moody’s Aaa/Baa yields, GDPNow nowcast, Weekly Economic Index); non-commercial display with FRED/publisher attribution; no bulk redistribution of restricted third-party series.',
  prism: 'Climate indicator pages and the Climate & Harvest room; attribution: PRISM Group, Oregon State University, https://prism.oregonstate.edu, accessed 2026-12-30.',
  'hm-land-registry': 'UKHPI indicator pages and the UK House Price Pulse room; attribute HM Land Registry and indicate changes; not an official statistic.',
  faostat: 'Staple crop production pages and the Climate & Harvest room; attribute FAO, FAOSTAT (CC BY 4.0) and indicate changes.',
  openmeteo: 'Weather/climate pages and theme rooms; attribute Open-Meteo and ERA5/Copernicus (CC BY 4.0).'
};

const FREQ_ZH = { daily: '日度', weekly: '周度', monthly: '月度', quarterly: '季度', annual: '年度' };
const FREQ_EN = { daily: 'daily', weekly: 'weekly', monthly: 'monthly', quarterly: 'quarterly', annual: 'annual' };

const srcInds = new Map();
for (const ind of reg.indicators) {
  if (!srcInds.has(ind.sourceId)) srcInds.set(ind.sourceId, []);
  srcInds.get(ind.sourceId).push(ind);
}
const sources = [];
for (const s of reg.sources) {
  const meta = META[s.sourceId];
  if (!meta) throw new Error(`missing META for ${s.sourceId}`);
  const [region, type, theme] = meta;
  const list = srcInds.get(s.sourceId) || [];
  let seriesCount = 0; let pointsCount = 0; let min = null; let max = null; const freqs = new Set(); const latestList = [];
  for (const ri of list) {
    freqs.add(ri.frequency);
    const ind = indMap.get(ri.id);
    if (!ind) continue;
    const ld = indLatest.get(ri.id);
    if (ld) latestList.push(ld);
    for (const se of ind.series || []) {
      seriesCount++;
      const pts = se.points || [];
      pointsCount += pts.length;
      if (pts.length) {
        const a = String(pts[0][0]); const b = String(pts[pts.length - 1][0]);
        if (!min || a < min) min = a;
        if (!max || b > max) max = b;
      }
    }
  }
  const reviewKey = licBySource.get(s.sourceId)?.reviewStatus || 'verified-standard';
  const verdict = buildUseVerdict(reviewKey, s);
  let useZh;
  let useEn;
  if (USE_ZH[s.sourceId]) { useZh = USE_ZH[s.sourceId]; useEn = USE_EN[s.sourceId]; }
  else if (s.sourceId.startsWith('worldbank-')) {
    useZh = '纳入全球国别面板（WDI 与专题库），用于指标页、主题/图室、奇趣对照与 Terminal 数据画板；原始值展示，署名 World Bank 并注明修改。';
    useEn = 'Part of the global country panel (WDI and thematic databases) used on indicator pages, themes/rooms, curiosity pairs and Terminal data studio; raw values with World Bank attribution and modification notice.';
  } else if (reviewKey === 'restricted-display') {
    useZh = '仅页面展示与评论并署名；不提供原始批量下载或再分发；每季度复核条款。';
    useEn = 'Display and commentary only with attribution; no raw bulk download or redistribution; quarterly licence review.';
  } else if (reviewKey === 'watch') {
    useZh = '经公开接口/FRED 获取；仅非商业展示与评论并署名，受限第三方原始序列不批量再分发；每季度复核条款。';
    useEn = 'Via public API/FRED; non-commercial display and commentary with attribution; no bulk redistribution of restricted third-party series; quarterly review.';
  } else {
    useZh = '用于图表站指标页、主题图室、奇趣对照与 Terminal 数据画板；展示原始值、来源与方法/限制，署名并注明修改。';
    useEn = 'Used on charts indicator pages, theme rooms, curiosity pairs and Terminal data studio; raw values with source, method, limits, attribution and modification notice.';
  }
  sources.push({
    sourceId: s.sourceId, publisher: s.publisher, datasetName: s.datasetName,
    region, regionZh: REGION[region][0], regionEn: REGION[region][1],
    type, typeZh: TYPE[type][0], typeEn: TYPE[type][1],
    theme, themeZh: THEME[theme][0], themeEn: THEME[theme][1],
    indicatorCount: s.indicatorCount, seriesCount, pointsCount,
    coverage: min && max ? (min === max ? min : `${min}–${max}`) : '—',
    latestObservation: latestList.length ? latestList.slice().sort().at(-1) : null,
    latestObservationMin: latestList.length ? latestList.slice().sort()[0] : null,
    latestObservationMedian: medianOf(latestList),
    frequencies: [...freqs].sort(), frequencyZh: [...freqs].sort().map((f) => FREQ_ZH[f] || f).join(' / '), frequencyEn: [...freqs].sort().map((f) => FREQ_EN[f] || f).join(' / '),
    sourceUrl: s.sourceUrl, apiEndpoint: s.apiEndpoint || s.sourceUrl,
    licenseName: s.licenseName, licenseUrl: s.licenseUrl, licenseZh: s.licenseZh, licenseEn: s.licenseEn,
    attribution: s.attribution, boundaryZh: s.boundaryZh, boundaryEn: s.boundaryEn,
    commercialUse: s.commercialUse, redistribution: s.redistribution, modification: s.modification, shareAlike: s.shareAlike,
    termsCheckedAt: s.termsCheckedAt || null,
    licenseReview: reviewKey, licenseReviewZh: REVIEW[reviewKey][0], licenseReviewEn: REVIEW[reviewKey][1],
    usePermitted: verdict.usePermitted, useVerdictZh: verdict.useVerdictZh, useVerdictEn: verdict.useVerdictEn,
    useZh, useEn
  });
}

const typeOrder = Object.keys(TYPE); const regionOrder = Object.keys(REGION); const themeOrder = Object.keys(THEME);
sources.sort((a, b) => typeOrder.indexOf(a.type) - typeOrder.indexOf(b.type) || regionOrder.indexOf(a.region) - regionOrder.indexOf(b.region) || b.indicatorCount - a.indicatorCount || a.sourceId.localeCompare(b.sourceId));

const summarize = (arr, key, labels) => {
  const m = new Map();
  for (const s of arr) {
    const k = s[key]; if (!m.has(k)) m.set(k, { key: k, zh: labels[k][0], en: labels[k][1], sources: 0, indicators: 0, series: 0, points: 0, names: [] });
    const o = m.get(k); o.sources++; o.indicators += s.indicatorCount; o.series += s.seriesCount; o.points += s.pointsCount; o.names.push(s.sourceId);
  }
  return [...m.values()].sort((a, b) => b.indicators - a.indicators || b.sources - a.sources);
};
const totals = { sources: sources.length, indicators: sources.reduce((a, s) => a + s.indicatorCount, 0), series: sources.reduce((a, s) => a + s.seriesCount, 0), points: sources.reduce((a, s) => a + s.pointsCount, 0) };
if (totals.indicators !== reg.indicators.length) throw new Error(`indicator total mismatch ${totals.indicators} vs ${reg.indicators.length}`);
const byType = summarize(sources, 'type', TYPE), byRegion = summarize(sources, 'region', REGION), byTheme = summarize(sources, 'theme', THEME);
const reviewCounts = sources.reduce((m, s) => { m[s.licenseReview] = (m[s.licenseReview] || 0) + 1; return m; }, {});
const useVerdictCounts = sources.reduce((m, s) => { m[s.usePermitted] = (m[s.usePermitted] || 0) + 1; return m; }, {});
const candidates = (cand.candidates || []).map((c) => ({ id: c.id, name: c.name, url: c.url, category: c.category, status: c.status, priority: c.priority, licenseVerdict: c.licenseVerdict || '', licenseName: c.licenseName || '', licenseUrl: c.licenseUrl || '', notes: c.notes || '' }));
const candidateCounts = candidates.reduce((m, c) => { m[c.status] = (m[c.status] || 0) + 1; return m; }, {});

// R101 (2027-01-01): global freshness summary + snapshot timeline (counts and dates only).
const allLatest = [...indLatest.values()].filter(Boolean).sort();
const freqCounts = {};
for (const ind of indMap.values()) { const k = ind.frequency || 'unknown'; freqCounts[k] = (freqCounts[k] || 0) + 1; }
const freqKeys = [...FRESH_FREQ, ...Object.keys(freqCounts).filter((k) => !FRESH_FREQ.includes(k))];
const freshness = {
  snapshotId: snapTimeline.length ? snapTimeline.at(-1).snapshotId : null,
  retrievedAt: snapTimeline.length ? snapTimeline.at(-1).retrievedAt : null,
  indicatorCount: indMap.size,
  sourceCount: sources.length,
  frequencies: freqKeys.filter((k) => freqCounts[k]).map((k) => ({ key: k, zh: FREQ_ZH[k] || k, en: FREQ_EN[k] || k, count: freqCounts[k] })),
  latestObservation: { min: allLatest[0] || null, median: medianOf(allLatest), max: allLatest.at(-1) || null },
  snapshots: snapTimeline
};

const payload = {
  schema: 'master-source-ledger/v1', generatedAt: new Date().toISOString(), asOf: DATE,
  scope: `公开数据来源总台账：${totals.sources} 个 cleared 来源；候选池 ${candidates.length} 条（含未接入原因）。全部指标为原始公开指标，无派生或合成。`,
  totals, byType, byRegion, byTheme, reviewCounts, useVerdictCounts, labels: { region: REGION, type: TYPE, theme: THEME, review: REVIEW },
  freshness,
  sources, candidateCounts, candidates,
  licenceReviewFile: 'data-sources/license-review-2026-Q4.json', licenceNextReview: '2027-03-31'
};
const esc = (v) => String(v ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const fmt = (n) => Number(n).toLocaleString('en-US');
const outJson = path.join(ROOT, 'data-sources', `master-ledger-${DATE}.json`);
const outCsv = path.join(ROOT, 'data-sources', `master-ledger-${DATE}.csv`);
const outMd = path.resolve(ROOT, '..', '..', 'core', 'docs', `103-data-sources-master-ledger-${DATE}.md`);
fs.writeFileSync(outJson, JSON.stringify(payload, null, 2) + '\n', 'utf8');

// CSV (UTF-8 BOM for Excel)
const csvCols = ['序号', '来源ID', '发布机构', '数据集/内容', '地区', '来源类型', '主题/行业', '指标数', '序列数', '观测点', '时间覆盖', '最新观测', '频率', '许可名称', '许可链接', '署名要求', '展示/再分发边界', '商用', '再分发', '修改', '相同方式共享', '复核状态', '许可使用判断', '条款核对日期', '本站如何使用', '来源链接', 'API/下载入口'];
const csvEsc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const csvLines = [csvCols.map(csvEsc).join(',')];
sources.forEach((s, i) => {
  const row = [i + 1, s.sourceId, s.publisher, s.datasetName, s.regionZh, s.typeZh, s.themeZh, s.indicatorCount, s.seriesCount, s.pointsCount, s.coverage, s.latestObservation || '', s.frequencyZh, s.licenseName, s.licenseUrl, s.publisher + ' — ' + s.attribution, s.boundaryZh, s.commercialUse, s.redistribution, s.modification, s.shareAlike, s.licenseReviewZh, s.useVerdictZh, s.termsCheckedAt || '', s.useZh, s.sourceUrl, s.apiEndpoint];
  csvLines.push(row.map(csvEsc).join(','));
});
fs.writeFileSync(outCsv, '\uFEFF' + csvLines.join('\r\n') + '\r\n', 'utf8');

// Markdown report
let md = `# 51invest 数据来源总台账（2026-12-30）\n\n`;
md += `> 本表由 \`content/economic-data-observatory/scripts/build-master-ledger.mjs\` 从 \`data-sources/registry.json\`、\`candidates.json\` 与 \`license-review-2026-Q4.json\` 自动生成；机器可读版本为 \`data-sources/master-ledger-${DATE}.json\` 与 \`.csv\`。全部为原始公开指标，不做派生或合成；本表不构成法律意见，许可最终确认以各权利人条款为准。\n\n`;
md += `## 一、总览\n\n`;
md += `- **已清权并接入来源：${totals.sources} 个**（cleared + integrated），覆盖 **${fmt(totals.indicators)} 项原始指标 / ${fmt(totals.series)} 条序列 / ${fmt(totals.points)} 个观测点**。\n`;
md += `- **许可复核（2026-Q4）**：标准 ${reviewCounts['verified-standard'] || 0} 个 / 观察 ${reviewCounts.watch || 0} 个 / 限展示 ${reviewCounts['restricted-display'] || 0} 个；下一次复核 **2027-03-31**。\n`;
md += `- **许可使用判断（逐源）**：符合许可且可展示再分发 ${useVerdictCounts.yes || 0} 个 / 有条件（观察级）${useVerdictCounts.conditional || 0} 个 / 仅限展示 ${useVerdictCounts['display-only'] || 0} 个；${totals.sources}/${totals.sources} 源均登记许可名称、许可链接、署名要求、使用边界、商用/再分发/修改结论与条款核对日期（详见第三节逐源“许可使用判断”；本表不构成法律意见）。\n`;
md += `- **候选池 ${candidates.length} 条**：cleared ${candidateCounts.cleared || 0} / review-needed ${candidateCounts['review-needed'] || 0} / link-only ${candidateCounts['link-only'] || 0} / rejected ${candidateCounts.rejected || 0}；未接入来源与原因见第四节。\n`;
md += `- **数据有多新（截至快照 ${freshness.snapshotId}）**：各指标最新观测日最早 ${freshness.latestObservation.min || '—'}、中位 ${freshness.latestObservation.median || '—'}、最晚 ${freshness.latestObservation.max || '—'}；快照时间线：${freshness.snapshots.map((x) => `${x.date}（本期 ${x.updated} / 累计 ${x.total}）`).join(' → ')}。快照制、非实时行情。\n`;
md += `- **采集原则**：只接入许可明确允许展示与再分发（或明确标注仅展示边界）的公开来源；优先官方 API / 官方 bulk 文件 / 官方 SPARQL；官方站点受限时仅在已 cleared 的官方数据平台（如 FRED）获取并保留原始发布方署名；不绕过登录、付费、验证码或 403/429 限制；不做公司微观数据。\n\n`;

md += `## 二、分门别类汇总\n\n### 2.1 按来源类型\n\n| 类型 | 来源数 | 指标数 | 序列数 | 观测点 | 代表来源 |\n| --- | ---: | ---: | ---: | ---: | --- |\n`;
for (const r of byType) md += `| ${r.zh} | ${r.sources} | ${fmt(r.indicators)} | ${fmt(r.series)} | ${fmt(r.points)} | ${esc(r.names.slice(0, 8).join('、'))}${r.names.length > 8 ? ' 等' : ''} |\n`;
md += `\n### 2.2 按国家 / 地区\n\n| 地区 | 来源数 | 指标数 | 序列数 | 观测点 | 说明 / 代表来源 |\n| --- | ---: | ---: | ---: | ---: | --- |\n`;
const regionNote = { global: '世界银行、IMF、BIS、OECD、UN、ILO、FAO、OWID、Maddison、GHG/气候、开放平台等', us: '美国联邦统计与央行、FRED 第三方美国序列、亚特兰大联储 GDPNow、达拉斯联储 WEI、PRISM、美国高校与市场数据', uk: 'Bank of England、ONS、HM Land Registry', eu: 'ECB、Eurostat、EC AMECO、Deutsche Bundesbank', canada: 'Bank of Canada、Statistics Canada（经 DBnomics STATCAN：财政、债务、GDP、服务贸易）', china: '腾讯财经公开日 K（原始：上交所/港交所）', japan: 'Bank of Japan（CGPI、SPPI、国际收支）', australia: 'Reserve Bank of Australia（现金利率、CPI、劳动力）', netherlands: 'Statistics Netherlands (CBS)（消费者信心月度调查）', switzerland: 'Swiss National Bank (SNB)（主要央行政策利率）' };
for (const r of byRegion) md += `| ${r.zh} | ${r.sources} | ${fmt(r.indicators)} | ${fmt(r.series)} | ${fmt(r.points)} | ${esc(regionNote[r.key] || '')} |\n`;
md += `\n### 2.3 按主题 / 行业\n\n| 主题 / 行业 | 来源数 | 指标数 | 序列数 | 观测点 | 代表来源 |\n| --- | ---: | ---: | ---: | ---: | --- |\n`;
for (const r of byTheme) md += `| ${r.zh} | ${r.sources} | ${fmt(r.indicators)} | ${fmt(r.series)} | ${fmt(r.points)} | ${esc(r.names.slice(0, 6).join('、'))}${r.names.length > 6 ? ' 等' : ''} |\n`;

md += `\n## 三、详细来源总表（${sources.length} 个 cleared 来源）\n\n`;
md += `> 排序：来源类型 → 地区 → 指标数。每个来源的完整字段（含商用/再分发/修改/相同方式共享、许可中文全文、英文版、API 入口等）见同目录 JSON/CSV。\n\n`;
md += `| # | 来源 ID | 来源 / 发布机构（链接） | 地区 | 类型 | 主题 / 行业 | 指标 / 系列 / 点 | 时间覆盖 | 最新观测 | 授权与使用边界 | 许可使用判断 | 本站如何使用 | 复核 |\n| ---: | --- | --- | --- | --- | --- | ---: | --- | --- | --- | --- | --- | --- |\n`;
sources.forEach((s, i) => {
  const licText = `${s.licenseName}${s.licenseUrl ? `（[许可](${s.licenseUrl})）` : ''}<br>边界：${s.boundaryZh}`;
  md += `| ${i + 1} | \`${s.sourceId}\` | [${esc(s.publisher)}](${s.sourceUrl})<br>${esc(s.datasetName)} | ${s.regionZh} | ${s.typeZh} | ${s.themeZh} | ${s.indicatorCount} / ${fmt(s.seriesCount)} / ${fmt(s.pointsCount)} | ${esc(s.coverage)}（${s.frequencyZh}） | ${esc(s.latestObservation || '—')} | ${licText} | ${esc(s.useVerdictZh)} | ${esc(s.useZh)} | ${s.licenseReviewZh} |\n`;
});

md += `\n## 四、候选池与未接入来源（${candidates.length} 条）\n\n`;
md += `| 状态 | 数量 | 含义 |\n| --- | ---: | --- |\n| cleared | ${candidateCounts.cleared || 0} | 已清权并接入（见第三节 ${totals.sources} 源中的 ${candidateCounts.cleared || 0} 条） |\n| review-needed | ${candidateCounts['review-needed'] || 0} | 访问受限或授权未核清，暂不接入 |\n| link-only | ${candidateCounts['link-only'] || 0} | 仅作外链/灵感或未来素材，不进入构建 |\n| rejected | ${candidateCounts.rejected || 0} | 许可不兼容或按既定范围不接入 |\n\n`;
md += `| 状态 | 来源 ID | 名称（链接） | 许可判定 | 说明 / 原因 |\n| --- | --- | --- | --- | --- |\n`;
const statusOrder = ['review-needed', 'link-only', 'rejected', 'cleared'];
candidates.sort((a, b) => statusOrder.indexOf(a.status) - statusOrder.indexOf(b.status) || a.id.localeCompare(b.id));
for (const c of candidates) {
  if (c.status === 'cleared' && !c.id) continue;
  md += `| ${c.status} | \`${c.id}\` | [${esc(c.name)}](${c.url}) | ${esc(c.licenseVerdict || c.licenseName || '—')} | ${esc(c.notes)} |\n`;
}

md += `\n## 五、授权类型速查（如何使用与署名）\n\n`;
md += `| 授权类型 | 涉及来源示例 | 本站怎么用 | 必须注意 |\n| --- | --- | --- | --- |\n`;
md += `| CC BY 4.0 / CC BY 3.0 IGO | World Bank 32 库、OWID、Maddison/GGDC、Penn World Table、Eurostat、EC AMECO、ILOSTAT、FAOSTAT、FAO Food Price Index、Ember、UNHCR、UNDP HDR、Open-Meteo、Indeed Hiring Lab、PRISM（自定义条款接近 CC BY） | 原始值展示、图表、主题图室、奇趣对照、Terminal 数据画板；可再分发 | 署名发布方及原始提供方；注明是否修改；不暗示背书 |\n`;
md += `| 美国政府作品（公有领域）+ FRED 引用条款 | BLS、BEA、Census/BFS、DOL、EIA、Treasury、Fed 理事会、地区联储、DOL、FEMA、USGS、TSA、NASA/NOAA 等 | 展示与再分发；经 FRED 获取的序列同时署名原始发布方和 FRED | 第三方经 FRED 的序列（S&P、ICE BofA、Nasdaq、Cboe、NAR、UMich、NBER 等）标注为观察，非商业展示、不批量再分发 |\n`;
md += `| 英国 Open Government Licence v3.0 | Bank of England、ONS、HM Land Registry | 展示与再分发；用于英国房价/通胀/利率指标页与新图室 | 署名机构与 OGL v3.0；注明是否修改；UKHPI 非官方统计 |\n`;
md += `| 央行/国际组织自定义开放条款 | BIS、ECB、BoC、NY Fed、OECD、UN Comtrade、IMF PortWatch（非商业）、IMF 大宗商品（经 FRED）、World Bank 等 | 署名展示；PortWatch 仅在非商业范围再分发 | IMF PortWatch 商业再分发需 copyright@imf.org；其他机构以各自条款为准 |\n`;
md += `| CC0 1.0 | Wikimedia Pageviews、OpenAlex | 自由展示、再分发与修改 | 无强制署名，本站仍列来源 |\n`;
md += `| 仅展示 / 评论（受限） | 腾讯财经公开日 K、Alternative.me、GitHub API 元数据 | 仅网页展示与评论 | 不提供原始批量下载、不批量再分发；腾讯与 Alternative.me 为限展示复核项 |\n`;
md += `| 学术/机构自定义条款 | PRISM、Opportunity Insights、arXiv | 展示与再分发（附署名/引用） | PRISM 署 PRISM Group, OSU, URL, 访问日期；Opportunity Insights 列出数据伙伴并引用论文；arXiv 仅元数据计数 |\n\n`;
md += `## 六、维护与复现\n\n`;
md += `- 数据文件：\`content/economic-data-observatory/data-sources/registry.json\`（${fmt(totals.indicators)} 项指标 / ${totals.sources} 源）、\`candidates.json\`（${candidates.length} 条）、\`license-review-2026-Q4.json\`（${lic.sources.length} 源季度复核）、\`master-ledger-${DATE}.json\` 与 \`.csv\`（本表）、\`core/docs/103-data-sources-master-ledger-${DATE}.md\`（本报告）。\n`;
md += `- 重新生成：\`cd content/economic-data-observatory && node scripts/build-master-ledger.mjs\`。\n`;
md += `- 公开页面（如已构建）：图表站 \`/ledger/\`（中文）与 \`/en/ledger/\`（英文），与 \`/sources/\` 指标级来源页互补；本表按来源汇总，\`/sources/\` 按指标逐项列出。\n`;
md += `- 许可复核节奏：每季度复核全部 cleared 来源（下一次 2027-03-31）；如许可变化或来源不可用，先更新台账并在页面标记/替换，不以旧快照冒充最新。\n`;

fs.writeFileSync(outMd, md, 'utf8');
fs.writeFileSync(path.resolve(ROOT, '..', '..', 'core', 'src', 'modules', 'charts', 'sourceLedger.generated.json'), JSON.stringify(payload, null, 2) + '\n', 'utf8');
const sha = crypto.createHash('sha256').update(fs.readFileSync(outJson)).digest('hex').slice(0, 12);
console.log(`master ledger: sources=${totals.sources} indicators=${totals.indicators} series=${totals.series} points=${totals.points}`);
console.log('byType:', byType.map((x) => `${x.key}:${x.sources}`).join(', '));
console.log('byRegion:', byRegion.map((x) => `${x.key}:${x.sources}`).join(', '));
console.log('byTheme:', byTheme.map((x) => `${x.key}:${x.sources}`).join(', '));
console.log('review:', JSON.stringify(reviewCounts), 'sha256', sha);
console.log(`wrote ${outJson}\nwrote ${outCsv}\nwrote ${outMd}`);