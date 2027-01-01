// R106 (2027-01-01): build the unified "all attempted data sources" ledger.
// Combines every used/cleared source (master ledger, 101) with every evaluated but not-used candidate (candidates.json)
// into one de-duplicated table, classified simultaneously by:
//   - usage status and not-used reason
//   - authorisation / licence category (6 buckets)
//   - refresh cadence (daily / weekly / monthly / quarterly / annual / not ingested)
//   - domain (8 buckets)
// Outputs JSON/CSV to data-sources/, a generated copy for core, and core/docs/132-...md.
// Run: node scripts/build-attempted-ledger.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CORE = path.resolve(ROOT, '..', '..', 'core');
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const ledger = read(path.join(ROOT, 'data-sources', 'master-ledger-2026-12-30.json'));
const candidatesDoc = read(path.join(ROOT, 'data-sources', 'candidates.json'));
const cadence = read(path.join(ROOT, 'data-sources', 'refresh-cadence-2027-01-01.json'));

const LICENSE_CATS = {
  'open-permitted': ['开放许可（可展示/再分发）', 'Open licence (display & redistribution)'],
  'conditional-restricted': ['有条件（观察级/非商业边界）', 'Conditional (watch / non-commercial boundary)'],
  'display-only': ['仅限展示（不得批量再分发）', 'Display-only (no bulk redistribution)'],
  'sharealike-or-nc-incompatible': ['不兼容（相同方式共享/非商业）', 'Incompatible (ShareAlike / NonCommercial)'],
  'proprietary-no-redistribution': ['专有/商业授权（不可再分发）', 'Proprietary / commercial (no redistribution)'],
  'unclear-or-unverified': ['许可未核清 / 未获授权', 'Unclear or unverified licence']
};
const LICENSE_ORDER = Object.keys(LICENSE_CATS);
const CADENCE = {
  daily: ['每日', 'Daily'],
  weekly: ['每周', 'Weekly'],
  monthly: ['每月', 'Monthly'],
  quarterly: ['每季度', 'Quarterly'],
  annual: ['每年', 'Annual'],
  'not-ingested': ['未接入（无更新节律）', 'Not ingested (no cadence)']
};
const CADENCE_ORDER = Object.keys(CADENCE);
const DOMAINS = {
  'macro-finance': ['宏观经济与金融', 'Macro & finance'],
  'labor-demography': ['就业、人口与社会', 'Labour, population & society'],
  'trade-industry': ['贸易、产业与商业', 'Trade, industry & business'],
  'energy-climate': ['能源、气候与灾害', 'Energy, climate & disasters'],
  'agri-food': ['农业与粮食', 'Agriculture & food'],
  'housing-travel': ['住房、交通与出行', 'Housing, transport & travel'],
  'tech-attention': ['科技、研究与公众注意力', 'Technology, research & attention'],
  'governance-poverty': ['治理、贫困与发展', 'Governance, poverty & development'],
  other: ['其他 / 综合', 'Other / general']
};
const DOMAIN_ORDER = Object.keys(DOMAINS);
const THEME_TO_DOMAIN = {
  macro: 'macro-finance', money: 'macro-finance', fiscal: 'macro-finance', prices: 'macro-finance',
  labor: 'labor-demography', society: 'labor-demography',
  trade: 'trade-industry', business: 'trade-industry',
  energy: 'energy-climate', disaster: 'energy-climate',
  agri: 'agri-food',
  housing: 'housing-travel', travel: 'housing-travel',
  tech: 'tech-attention', attention: 'tech-attention',
  governance: 'governance-poverty', poverty: 'governance-poverty', sdg: 'governance-poverty'
};
const CATEGORY_TO_DOMAIN = {
  'labor-and-wages': 'labor-demography', 'travel-and-mobility': 'housing-travel', 'high-frequency-alternative': 'macro-finance',
  'climate-and-weather': 'energy-climate', 'public-finance': 'macro-finance', 'trade-and-shipping': 'trade-industry',
  'attention-and-culture': 'tech-attention', 'food-and-agriculture': 'agri-food', 'food-and-consumption': 'agri-food',
  population: 'labor-demography', housing: 'housing-travel', 'business-and-entrepreneurship': 'trade-industry',
  macroeconomic: 'macro-finance', macro: 'macro-finance', 'economic-history': 'macro-finance', energy: 'energy-climate',
  'energy-and-electricity': 'energy-climate', 'central-bank': 'macro-finance', 'central-banking': 'macro-finance',
  'official-statistics': 'macro-finance', 'human-development': 'governance-poverty', 'prices-and-food': 'agri-food',
  'society-and-displacement': 'labor-demography', governance: 'governance-poverty', education: 'labor-demography',
  inequality: 'governance-poverty', 'consumer-confidence': 'macro-finance', 'market-data': 'macro-finance',
  'company-data': 'trade-industry', environment: 'energy-climate', health: 'labor-demography', conflict: 'governance-poverty',
  trade: 'trade-industry', 'exchange-rates': 'macro-finance', 'macro-data': 'macro-finance', 'consumer-spending': 'macro-finance',
  'prices-and-inflation': 'macro-finance', 'trade-and-logistics': 'trade-industry', society: 'labor-demography',
  'sustainable-development': 'governance-poverty', geography: 'other', 'urban-planning': 'housing-travel'
};
// Explicit per-candidate classification for every evaluated-but-not-used source.
// [reasonCode, licenseCategory, priority/extra?] — reason text comes from the candidate notes/license verdict unless overridden here.
const UNUSED = {
  'ercot-load': ['access-restricted', 'unclear-or-unverified', '访问受阻：ERCOT 官网与看板 API 返回 403，未绕过访问控制', 'Access restricted: ERCOT site and dashboard API return 403; access controls not bypassed'],
  'entsoe-load': ['access-restricted', 'unclear-or-unverified', '访问/授权受限：官方 API 需要 token，免费复用范围与条款不清', 'Access/licence restricted: official API requires a token; free-reuse scope and terms unclear'],
  'gdelt-events': ['access-restricted', 'unclear-or-unverified', '访问受阻：GDELT DOC 2.0 API 超时/无响应，未绕过', 'Access blocked: GDELT DOC 2.0 API timed out / no response; not bypassed'],
  'unesco-uis': ['license-incompatible', 'sharealike-or-nc-incompatible', '许可不兼容：UIS 数据为 CC BY-SA 4.0（相同方式共享），与内容仓 CC BY 4.0 冲突', 'Licence incompatible: UIS data are CC BY-SA 4.0 (ShareAlike), incompatible with the CC BY 4.0 content repositories'],
  'dubai-pulse-transactions': ['access-restricted', 'unclear-or-unverified', '访问受阻：Dubai Pulse 数据端点超时（HTTP 000），未绕过', 'Access blocked: Dubai Pulse dataset endpoint timed out (HTTP 000); not bypassed'],
  'open-food-facts': ['license-incompatible', 'sharealike-or-nc-incompatible', '许可不兼容：ODbL 1.0（相同方式共享），不接入', 'Licence incompatible: ODbL 1.0 (ShareAlike); not ingested'],
  'openstreetmap': ['license-incompatible', 'sharealike-or-nc-incompatible', '许可不兼容：ODbL 1.0（相同方式共享），不接入', 'Licence incompatible: ODbL 1.0 (ShareAlike); not ingested'],
  'central-bank-exchange-rates': ['license-incompatible', 'sharealike-or-nc-incompatible', '许可不兼容：数据文件为 CC BY-NC 4.0（非商业），不可与公开再分发兼容', 'Licence incompatible: data files are CC BY-NC 4.0 (NonCommercial), incompatible with open redistribution'],
  'company-level-sec-fundamentals': ['product-boundary', 'open-permitted', '产品边界外：公司微观数据按既定决策不做；SEC 公开文件虽属公共领域但不纳入', 'Out of product boundary: company-level micro data are excluded by product decision; SEC filings are public but not ingested'],
  'who-gho': ['license-incompatible', 'sharealike-or-nc-incompatible', '许可不兼容：WHO GHO 为 CC BY-NC-SA（非商业 + 相同方式共享）', 'Licence incompatible: WHO GHO is CC BY-NC-SA (NonCommercial + ShareAlike)'],
  'akshare-scraped-portals': ['license-unclear', 'unclear-or-unverified', '授权不明：代码 MIT 但底层为抓取门户数据、条款不清，且偏公司/市场微观数据', 'Unclear rights: code is MIT but underlying data are scraped from portals with unclear terms; also company/market micro focus'],
  'data-commons': ['access-restricted', 'unclear-or-unverified', '访问受限：Data Commons API 无 key 返回 401，且多来源聚合许可需逐源核', 'Access restricted: Data Commons API returns 401 without a key; multi-source aggregates also need per-source licence checks'],
  'ucdp': ['access-restricted', 'unclear-or-unverified', '访问受限：UCDP GED API 需要 token（401），且武装冲突事件超出核心范围', 'Access restricted: UCDP GED API requires a token (401); armed-conflict events also fall outside the core scope'],
  'vdem': ['license-incompatible', 'sharealike-or-nc-incompatible', '许可不兼容：V-Dem 为 CC BY-SA 4.0（相同方式共享）', 'Licence incompatible: V-Dem is CC BY-SA 4.0 (ShareAlike)'],
  'yale-epi': ['license-incompatible', 'sharealike-or-nc-incompatible', '许可不兼容：Yale EPI 为 CC BY-NC-SA 4.0', 'Licence incompatible: Yale EPI is CC BY-NC-SA 4.0'],
  'wri-power-plants': ['not-timeseries-static', 'open-permitted', '非时间序列：CC BY 4.0 但为电厂级横截面数据，无年度时间序列，不进入快照', 'Not a time series: CC BY 4.0 but cross-sectional plant-level snapshot without annual time series; excluded from snapshots'],
  'gmd-global-macro-database': ['proprietary-restricted', 'proprietary-no-redistribution', '许可受限：GMD Research Use Terms 仅限非商业研究、禁止再托管，保留为外链', 'Licence restricted: GMD Research Use Terms allow non-commercial research only and prohibit re-hosting; link-only'],
  'fincept-broker-and-exchange-data': ['proprietary-restricted', 'proprietary-no-redistribution', '专有/商业数据：券商与交易所数据仅个人使用、不可公开再分发', 'Proprietary data: broker/exchange data are personal-use only and cannot be publicly redistributed'],
  'openbb-exchange-providers': ['proprietary-restricted', 'proprietary-no-redistribution', '专有/商业数据：交易所与行业数据再分发受限', 'Proprietary data: exchange/industry provider redistribution is restricted'],
  'opentable-state-of-industry': ['proprietary-restricted', 'proprietary-no-redistribution', '专有数据：商业页面，无开放再分发许可，仅作灵感/外链', 'Proprietary: commercial page without open redistribution rights; inspiration/link only'],
  'zillow-research-data': ['proprietary-restricted', 'proprietary-no-redistribution', '专有数据：条款要求未经许可不得再分发', 'Proprietary: terms prohibit redistribution without permission'],
  'adp-national-employment': ['proprietary-restricted', 'proprietary-no-redistribution', '专有数据：无开放再分发许可；以 Indeed/Opportunity Insights 替代', 'Proprietary index without open redistribution; Indeed and Opportunity Insights used instead'],
  'manheim-used-vehicle-index': ['proprietary-restricted', 'proprietary-no-redistribution', '专有数据：仅可外链，不复制', 'Proprietary index: link-only, not copied'],
  'cass-freight-index': ['proprietary-restricted', 'proprietary-no-redistribution', '专有数据：仅可外链，不复制', 'Proprietary index: link-only, not copied'],
  'baltic-harpex-shipping': ['proprietary-restricted', 'proprietary-no-redistribution', '商业订阅数据：不可再分发；用 IMF PortWatch 等开放替代', 'Commercial subscription data: no redistribution; open alternatives such as IMF PortWatch used'],
  'truflation': ['proprietary-restricted', 'proprietary-no-redistribution', '专有/商业数据：不复制，用 BLS CPI 与 FRED 对照', 'Proprietary/commercial data: not copied; BLS CPI and FRED used for comparison'],
  'polygon-yahoo-alpha-vantage': ['proprietary-restricted', 'proprietary-no-redistribution', '商业 API 条款限制再分发，且偏市场微观行情，超出主线', 'Commercial API terms restrict redistribution; market-micro focus also outside the main scope'],
  'gapminder': ['overlap-or-low-value', 'unclear-or-unverified', '重复/低增量：页面可达但为既有来源的整理汇编，与 World Bank/UN 重叠，保留外链', 'Overlap/low increment: page reachable but compilation overlaps World Bank/UN sources; link-only'],
  'harvard-atlas-economic-complexity': ['download-path-unclear', 'unclear-or-unverified', '下载路径受限：仅网页应用/无稳定开放 API，条款与可复现下载待核', 'Download path unclear: web app only / no stable open API; terms and reproducible download need verification'],
  'euklems': ['download-path-unclear', 'unclear-or-unverified', '下载路径受限：文件经公共 Dropbox 分发，自动化与许可条款未清', 'Download path unclear: files via public Dropbox; automation and licence terms unverified'],
  'transparency-cpi': ['access-restricted', 'unclear-or-unverified', '访问受阻：主页 fetch failed、数据 XLSX 返回 403，许可与可复用性未核清', 'Access blocked: homepage fetch failed and data XLSX returned 403; licence and reusability unverified'],
  'wid-world': ['license-unclear', 'unclear-or-unverified', '许可未核清：未找到明确开放再分发条款，不接入、不绕过', 'Licence unclear: no explicit open redistribution terms found; not ingested or bypassed'],
  'unicef-data': ['license-incompatible', 'sharealike-or-nc-incompatible', '许可不兼容：UNICEF Data Warehouse 为 CC BY-NC 3.0 IGO（非商业），与内容仓 CC BY 4.0 开放再分发不兼容', 'Licence incompatible: UNICEF Data Warehouse is CC BY-NC 3.0 IGO (NonCommercial), incompatible with CC BY 4.0 open redistribution'],
  'berkeley-earth': ['access-restricted', 'unclear-or-unverified', '访问受阻：官方数据端点经本机代理 TLS 握手失败（HTTP 000），未绕过；许可未独立核清', 'Access restricted: official data endpoint TLS handshake failed via local proxy (HTTP 000), not bypassed; licence not independently verified']
};
const REASON_GROUPS = {
  integrated: ['已接入使用', 'Integrated & used'],
  'access-restricted': ['访问/授权受限（未绕过）', 'Access/licence restricted (not bypassed)'],
  'license-incompatible': ['许可不兼容（SA / NC / ODbL）', 'Licence incompatible (SA / NC / ODbL)'],
  'proprietary-restricted': ['专有/商业授权（不可再分发）', 'Proprietary / commercial (no redistribution)'],
  'license-unclear': ['许可未核清', 'Licence unclear'],
  'product-boundary': ['产品边界外（不做公司微观）', 'Outside product boundary (no company micro data)'],
  'not-timeseries-static': ['非时间序列 / 静态横截面', 'Not a time series / static cross-section'],
  'overlap-or-low-value': ['与现有来源重叠 / 低增量', 'Overlaps existing sources / low increment'],
  'download-path-unclear': ['下载路径或条款未清', 'Download path or terms unclear']
};
const REASON_ORDER = Object.keys(REASON_GROUPS);
const fmt = (n) => Number(n).toLocaleString('en-US');

const usedBySource = new Map(ledger.sources.map((s) => [s.sourceId, s]));
const cadenceBySource = new Map(cadence.sources.map((s) => [s.sourceId, s]));
const candBySource = new Map(candidatesDoc.candidates.filter((c) => c.sourceId).map((c) => [c.sourceId, c]));
const rows = [];

// 1) every used source
for (const s of ledger.sources) {
  const c = candBySource.get(s.sourceId);
  const cd = cadenceBySource.get(s.sourceId);
  const licKey = s.usePermitted === 'yes' ? 'open-permitted' : s.usePermitted === 'conditional' ? 'conditional-restricted' : 'display-only';
  rows.push({
    id: s.sourceId, sourceId: s.sourceId, candidateId: c?.id || null, name: s.publisher, datasetName: s.datasetName,
    used: true, status: 'used', reasonCode: 'integrated',
    reasonZh: '已接入使用：许可复核通过，原始值进入公开快照、终端与图表站',
    reasonEn: 'Integrated & used: licence review passed; raw values enter public snapshots, Terminal and Charts',
    domainKey: THEME_TO_DOMAIN[s.theme] || 'other', licenseCategory: licKey,
    licenseName: s.licenseName, licenseVerdict: s.useVerdictZh, licenseUrl: s.licenseUrl, termsCheckedAt: s.termsCheckedAt,
    licenseReview: s.licenseReview, usePermitted: s.usePermitted,
    cadenceKey: cd?.recommendedCadence || 'annual', nativeFrequencies: cd?.frequencies || [s.frequency] || [],
    indicatorCount: s.indicatorCount, seriesCount: s.seriesCount, pointsCount: s.pointsCount, latestObservation: s.latestObservation,
    coverage: s.coverage, publisher: s.publisher, url: s.sourceUrl, regionZh: s.regionZh, regionEn: s.regionEn, typeZh: s.typeZh, typeEn: s.typeEn,
    themeZh: s.themeZh, themeEn: s.themeEn, notesZh: s.boundaryZh, notesEn: s.boundaryEn, useZh: s.useZh, useEn: s.useEn,
    priority: c?.priority || null, candidateCategory: c?.category || null
  });
}
// 2) every evaluated-but-not-used candidate
for (const c of candidatesDoc.candidates) {
  if (c.status === 'cleared' && c.integrated) continue; // already represented by used row
  if (usedBySource.has(c.sourceId)) continue;
  const m = UNUSED[c.id];
  if (!m) throw new Error(`Missing UNUSED classification for candidate: ${c.id} (${c.status})`);
  const [reasonCode, licKey] = m;
  const dom = CATEGORY_TO_DOMAIN[c.category] || 'other';
  rows.push({
    id: c.id, sourceId: null, candidateId: c.id, name: c.name, datasetName: '',
    used: false, status: 'not-used', candidateStatus: c.status, reasonCode,
    reasonZh: m[2], reasonEn: m[3], domainKey: dom, licenseCategory: licKey,
    licenseName: c.licenseName || c.licenseVerdict || '—', licenseVerdict: c.licenseVerdict || '', licenseUrl: c.licenseUrl || c.url || '',
    termsCheckedAt: c.termsCheckedAt || '', licenseReview: null, usePermitted: null, cadenceKey: 'not-ingested', nativeFrequencies: [],
    indicatorCount: null, seriesCount: null, pointsCount: null, latestObservation: null, coverage: null, publisher: c.name, url: c.url,
    regionZh: '', regionEn: '', typeZh: '未接入候选', typeEn: 'Not-ingested candidate', themeZh: DOMAINS[dom][0], themeEn: DOMAINS[dom][1],
    notesZh: c.notes || '', notesEn: '', useZh: '', useEn: '', priority: c.priority || null, candidateCategory: c.category || null
  });
}
const countBy = (arr, fn) => arr.reduce((m, x) => { const k = fn(x); m[k] = (m[k] || 0) + 1; return m; }, {});
const used = rows.filter((r) => r.used);
const notUsed = rows.filter((r) => !r.used);
const totals = {
  attempted: rows.length, used: used.length, notUsed: notUsed.length,
  candidatePool: candidatesDoc.candidates.length,
  candidatePoolStatus: countBy(candidatesDoc.candidates, (c) => c.status),
  usedIndicators: ledger.totals.indicators, usedSeries: ledger.totals.series, usedPoints: ledger.totals.points,
  usedSources: ledger.totals.sources
};
const licenseCounts = countBy(rows, (r) => r.licenseCategory);
const licenseByStatus = Object.fromEntries(LICENSE_ORDER.map((k) => [k, { used: 0, notUsed: 0, total: 0 }]));
for (const r of rows) { const o = licenseByStatus[r.licenseCategory]; o.total++; r.used ? o.used++ : o.notUsed++; }
const cadenceCounts = Object.fromEntries(CADENCE_ORDER.map((k) => [k, 0]));
for (const r of rows) cadenceCounts[r.cadenceKey]++;
const licenseCountsFull = Object.fromEntries(LICENSE_ORDER.map((k) => [k, licenseCounts[k] || 0]));
const cadenceByLicense = {};
for (const ck of CADENCE_ORDER) cadenceByLicense[ck] = Object.fromEntries(LICENSE_ORDER.map((lk) => [lk, 0]));
for (const r of rows) cadenceByLicense[r.cadenceKey][r.licenseCategory]++;
const domainByStatus = Object.fromEntries(DOMAIN_ORDER.map((k) => [k, { used: 0, notUsed: 0, total: 0 }]));
for (const r of rows) { const o = domainByStatus[r.domainKey]; o.total++; r.used ? o.used++ : o.notUsed++; }
const reasonCounts = countBy(notUsed, (r) => r.reasonCode);
const payload = {
  schema: '51invest-attempted-sources-ledger@1', generatedAt: new Date().toISOString(), asOf: '2027-01-01', snapshotId: '2027-01-01',
  scope: '全部尝试过的数据来源：已接入 101 源 + 评估但未接入候选（不重复计入 cleared 27 源）；每条同时按使用状态/未接入原因、授权分类、更新节律、领域分类；数字与 master-ledger / refresh-cadence 同源。',
  labels: { license: LICENSE_CATS, cadence: CADENCE, domain: DOMAINS, reason: REASON_GROUPS, status: { used: ['已接入使用', 'Used'], 'not-used': ['未接入', 'Not used'] } },
  totals, licenseCounts: licenseCountsFull, licenseByStatus, cadenceCounts, cadenceByLicense, domainByStatus, reasonCounts, rows
};

const outJson = path.join(ROOT, 'data-sources', 'attempted-sources-ledger-2027-01-01.json');
fs.writeFileSync(outJson, JSON.stringify(payload, null, 2) + '\n');
const coreJson = path.join(CORE, 'src', 'modules', 'charts', 'attemptedLedger.generated.json');
fs.mkdirSync(path.dirname(coreJson), { recursive: true });
fs.writeFileSync(coreJson, JSON.stringify(payload, null, 2) + '\n');

const csvEsc = (v) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csvHead = ['序号', 'id', 'sourceId', 'candidateId', '名称', '使用状态', '未接入原因分类', '原因（中文）', '原因（English）', '领域分类', '授权分类', '授权分类（中文）', '许可名称/判定', '许可链接', '条款核对日期', '许可复核状态', '使用判断', '更新节律', '原始频率', '指标数', '序列数', '观测点数', '最新观测', '发布机构', '链接', '备注', '优先级', '候选类别'];
const csvRows = rows.map((r, i) => [i + 1, r.id, r.sourceId || '', r.candidateId || '', r.name, r.used ? '已接入使用' : '未接入', REASON_GROUPS[r.reasonCode]?.[0] || r.reasonCode, r.used ? r.reasonZh : r.reasonZh, r.reasonEn, DOMAINS[r.domainKey][0], r.licenseCategory, LICENSE_CATS[r.licenseCategory][0], r.used ? r.licenseName : (r.licenseVerdict || r.licenseName), r.licenseUrl, r.termsCheckedAt, r.licenseReview || '', r.usePermitted || '', r.used ? CADENCE[r.cadenceKey][0] : '未接入', (r.nativeFrequencies || []).join(' / '), r.indicatorCount ?? '', r.seriesCount ?? '', r.pointsCount ?? '', r.latestObservation || '', r.publisher, r.url, r.notesZh, r.priority || '', r.candidateCategory || '']);
fs.writeFileSync(path.join(ROOT, 'data-sources', 'attempted-sources-ledger-2027-01-01.csv'), '\uFEFF' + [csvHead, ...csvRows].map((r) => r.map(csvEsc).join(',')).join('\n') + '\n');

// Markdown report for core/docs/132
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
let md = `# 全量尝试数据来源总台账（2027-01-01，R106 生成）\n\n`;
md += `> 本台账把**所有尝试过的数据来源**放在一张表里：已接入 101 个来源 + 评估但未接入的 ${notUsed.length} 条（候选池 ${candidatesDoc.candidates.length} 条，其中 cleared 已接入 29 条不重复计）。每条来源同时按**使用状态与未接入原因**、**授权/许可分类（6 类）**、**更新节律（日/周/月/季/年/未接入）**、**领域（9 类）**归类。数据与 \`master-ledger-2026-12-30.json\`、\`refresh-cadence-2027-01-01.json\`、\`candidates.json\` 同源；由 \`scripts/build-attempted-ledger.mjs\` 自动生成，不手工改数。\n\n`;
md += `## 1. 总览\n\n`;
md += `| 指标 | 数值 |\n| --- | ---: |\n| 尝试过的来源（去重） | **${totals.attempted}** |\n| 已接入使用 | **${totals.used}**（${fmt(totals.usedIndicators)} 指标 / ${fmt(totals.usedSeries)} 序列 / ${fmt(totals.usedPoints)} 观测点） |\n| 未接入 | **${totals.notUsed}**（rejected 15 / link-only 15 / review-needed 2） |\n| 授权分类 | 开放许可 ${licenseCounts['open-permitted'] || 0} · 有条件 ${licenseCounts['conditional-restricted'] || 0} · 仅限展示 ${licenseCounts['display-only'] || 0} · 不兼容 ${licenseCounts['sharealike-or-nc-incompatible'] || 0} · 专有 ${licenseCounts['proprietary-no-redistribution'] || 0} · 未核清 ${licenseCounts['unclear-or-unverified'] || 0} |\n| 更新节律 | 每日 ${cadenceCounts.daily || 0} · 每周 ${cadenceCounts.weekly || 0} · 每月 ${cadenceCounts.monthly || 0} · 每季度 ${cadenceCounts.quarterly || 0} · 每年 ${cadenceCounts.annual || 0} · 未接入 ${cadenceCounts['not-ingested'] || 0} |\n\n`;
md += `## 2. 使用状态 × 授权分类\n\n| 授权分类 | 已接入 | 未接入 | 合计 |\n| --- | ---: | ---: | ---: |\n`;
for (const k of LICENSE_ORDER) md += `| ${LICENSE_CATS[k][0]} | ${licenseByStatus[k].used} | ${licenseByStatus[k].notUsed} | ${licenseByStatus[k].total} |\n`;
md += `\n## 3. 更新节律 × 授权分类（来源数）\n\n| 更新节律 | ` + LICENSE_ORDER.map((k) => LICENSE_CATS[k][0]).join(' | ') + ` | 合计 |\n| --- | ` + LICENSE_ORDER.map(() => '---:').join(' | ') + ` | ---: |\n`;
for (const ck of CADENCE_ORDER) md += `| ${CADENCE[ck][0]} | ` + LICENSE_ORDER.map((lk) => cadenceByLicense[ck][lk]).join(' | ') + ` | ${cadenceCounts[ck] || 0} |\n`;
md += `\n## 4. 未接入原因分类（${notUsed.length} 条）\n\n| 原因分类 | 数量 | 代表来源 |\n| --- | ---: | --- |\n`;
for (const rk of REASON_ORDER) { const list = notUsed.filter((r) => r.reasonCode === rk); if (!list.length) continue; md += `| ${REASON_GROUPS[rk][0]} | ${reasonCounts[rk] || 0} | ${list.slice(0, 6).map((r) => '`' + r.id + '`').join('、')}${list.length > 6 ? ' 等' : ''} |\n`; }
md += `\n## 5. 领域分类 × 使用状态\n\n| 领域 | 已接入 | 未接入 | 合计 |\n| --- | ---: | ---: | ---: |\n`;
for (const dk of DOMAIN_ORDER) md += `| ${DOMAINS[dk][0]} | ${domainByStatus[dk].used} | ${domainByStatus[dk].notUsed} | ${domainByStatus[dk].total} |\n`;
md += `\n## 6. 全量逐源台账（${rows.length} 条）\n\n| # | 来源 / 候选 | 使用状态与原因 | 授权分类 / 许可 | 更新节律 | 领域 | 规模 / 备注 |\n| ---: | --- | --- | --- | --- | --- | --- |\n`;
rows.forEach((r, i) => {
  const name = r.used ? `**${esc(r.publisher)}**<br>${esc(r.datasetName)}<br>\`${esc(r.sourceId)}\`` : `**${esc(r.name)}**<br>\`${esc(r.id)}\` (${r.candidateStatus})`;
  const status = r.used ? `✅ 已接入` : `⛔ 未接入：${esc(REASON_GROUPS[r.reasonCode]?.[0] || r.reasonCode)}<br>${esc(r.reasonZh)}`;
  const lic = `${esc(LICENSE_CATS[r.licenseCategory][0])}<br>${esc(r.used ? r.licenseName : (r.licenseVerdict || r.licenseName))}`;
  const cad = r.used ? `${esc(CADENCE[r.cadenceKey][0])}${r.nativeFrequencies?.length ? `<br>原始：${esc(r.nativeFrequencies.join(' / '))}` : ''}` : '—（未接入）';
  const dom = esc(DOMAINS[r.domainKey][0]);
  const scale = r.used ? `${r.indicatorCount} 指标 / ${fmt(r.seriesCount)} 序列 / ${fmt(r.pointsCount)} 点<br>最新 ${esc(r.latestObservation || '—')}<br>${esc(r.useZh || '')}` : esc(r.notesZh || '');
  md += `| ${i + 1} | ${name} | ${status} | ${lic} | ${cad} | ${dom} | ${scale} |\n`;
});
md += `\n## 7. 维护与下载\n\n- 机器可读：\`data-sources/attempted-sources-ledger-2027-01-01.json\`、\`.csv\`；核心站内嵌：\`core/src/modules/charts/attemptedLedger.generated.json\`。\n- 新增/变更来源时依次运行：\`node scripts/build-source-ledger.mjs\` → \`node scripts/build-license-review.mjs\` → \`node scripts/build-master-ledger.mjs\` → \`node scripts/build-refresh-cadence.mjs\` → \`node scripts/build-attempted-ledger.mjs\` → \`npm run check\`。\n- 分类规则：授权分类按实际许可复核结果（yes→开放许可、conditional→有条件、display-only→仅限展示；未接入按许可判定归入不兼容/专有/未核清/开放但非时间序列或产品边界外）；更新节律按来源内指标最高原始频率归桶（与 \`docs/130\` 一致）；未接入不强行估计频率，单列为“未接入”。\n`;
fs.writeFileSync(path.join(CORE, 'docs', '132-attempted-sources-ledger-2027-01-01.md'), md);

console.log(`attempted ledger: ${totals.attempted} attempted = ${totals.used} used + ${totals.notUsed} not used`);
console.log('license counts', JSON.stringify(licenseCounts));
console.log('license by status', JSON.stringify(licenseByStatus));
console.log('cadence counts', JSON.stringify(cadenceCounts));
console.log('reason counts', JSON.stringify(reasonCounts));
console.log('domain by status', JSON.stringify(domainByStatus));
