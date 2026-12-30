// R80 / Wave B (2026-12-30): Statistics Canada tables via the DBnomics STATCAN provider.
// www150.statcan.gc.ca / www.statcan.gc.ca return HTTP 403 to scripted requests (bot protection) — not bypassed;
// the DBnomics STATCAN mirror is used instead (readable, indexed 2026-12-01..12-12, latest: federal fiscal 2026-09,
// services trade 2026-10, real GDP 2026-Q3, general government debt 2026-Q3).
// Scope note: the DBnomics STATCAN provider carries 192 datasets (national accounts, government finance, trade in
// services); household surveys such as CPI (18-10-xxxx), Labour Force Survey (14-10-xxxx) and population estimates
// (17-10-xxxx) are not present in the mirror and are NOT fabricated/replaced here.
// Licence: Statistics Canada Open Licence (free use/reproduction/distribution incl. commercial; accurate reproduction;
// acknowledge “Adapted from Statistics Canada, name of product, reference date. This does not constitute an endorsement
// by Statistics Canada of this product.”). Verified from the official licence text on 2026-12-30 (search retrieval;
// direct curl to statcan.gc.ca is 403).
// Run: node scripts/fetch-wave-r80-statcan.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2026-12-30';
const RAW = path.join(ROOT, 'data', 'raw', DATE);
const PROXY = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '';
const UA = 'Mozilla/5.0 (51invest Data Observatory; research@51invest.com)';
const CURL = process.platform === 'win32' ? 'curl.exe' : 'curl';
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const BASE = 'https://api.db.nomics.world/v22/series/STATCAN';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url, tries = 2) {
  if (PROXY) return JSON.parse(execFileSync(CURL, ['-L', '-s', '--fail', '--compressed', '--max-time', '120', '-A', UA, '-x', PROXY, url], { maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8'));
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(90000), redirect: 'follow' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) { last = e; await sleep(1500 * (i + 1)); }
  }
  return JSON.parse(execFileSync(CURL, ['-L', '-s', '--fail', '--compressed', '--max-time', '120', '-A', UA, url], { maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8'));
}

function periodToDate(p) {
  const q = /^(\d{4})-Q([1-4])$/.exec(p);
  if (q) return `${q[1]}-${String((Number(q[2]) - 1) * 3 + 1).padStart(2, '0')}-01`;
  if (/^\d{4}-\d{2}$/.test(p)) return p;
  throw new Error(`unexpected period format: ${p}`);
}

const defs = [
  {
    id: 'statcan-federal-fiscal', dataset: '10100133', table: '10-10-0133-01', frequency: 'monthly', chartType: 'line-area',
    codes: [['balance', '1.1', '预算余额（赤字为负）', 'Budgetary balance (deficit negative)'], ['revenues', '1.2', '预算收入', 'Revenues'], ['expenses', '1.3', '预算支出', 'Expenses'], ['program-expenses', '1.4', '项目支出', 'Program expenses'], ['public-debt-charges', '1.5', '公共债务利息', 'Public debt charges']],
    titleZh: '加拿大联邦财政：预算余额、收入、支出与公共债务利息（月度，2009–2026，百万加元）',
    titleEn: 'Canada federal fiscal: budgetary balance, revenues, expenses and public debt charges (monthly, 2009–2026, CAD millions)',
    shortZh: '加拿大联邦财政收支', shortEn: 'Canada federal fiscal', unitZh: '百万加元（当月，未经审计，未季调）', unitEn: 'millions CAD (monthly, unaudited, not seasonally adjusted)',
    sourceZh: 'Statistics Canada 表 10-10-0133-01（来源：Department of Finance Canada；经 DBnomics STATCAN 镜像获取）',
    sourceEn: 'Statistics Canada Table 10-10-0133-01 (source: Department of Finance Canada; via DBnomics STATCAN mirror)',
    sourceUrl: 'https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1010013301',
    methodZh: '经 DBnomics STATCAN 数据集 10100133（正式表号 10-10-0133-01，数据源 Department of Finance Canada）单系列端点获取 series 1.1（预算余额）、1.2（收入）、1.3（支出）、1.4（项目支出）、1.5（公共债务利息），月度 2009-04 至 2026-09，各 210 点；单位百万加元，原值未修改、未季调、不插值；DBnomics 索引时间 2026-12-01。',
    methodEn: 'Retrieved via DBnomics STATCAN dataset 10100133 (official table 10-10-0133-01; source Department of Finance Canada) single-series endpoint: series 1.1 budgetary balance, 1.2 revenues, 1.3 expenses, 1.4 program expenses, 1.5 public debt charges; monthly 2009-04 to 2026-09, 210 points each; millions CAD, values unmodified, not seasonally adjusted, no interpolation; DBnomics indexed 2026-12-01.',
    readZh: ['月度财政监测：收入减支出为预算余额，赤字为负；项目支出与公共债务利息合计构成预算支出（差额为会计舍入）。', '可与加拿大政府债务、实际 GDP、BoC 政策利率及 OECD 财政指标对照，观察逆周期财政与利息负担。'],
    readEn: ['Monthly fiscal monitor: revenues minus expenses gives the budgetary balance (deficit negative); program expenses plus public debt charges make up expenses (small accounting rounding).', 'Pair with Canadian government debt, real GDP, BoC policy rates and OECD fiscal indicators to study counter-cyclical fiscal policy and interest burden.'],
    limitsZh: ['月度数据未经审计、未季调，单月波动大；会计政策、估算方法与分类变更会对上一财年追溯重述，不能替代年度审计公共账目；DBnomics 镜像元数据未单独列示单位，按数值量级与 StatCan 发布口径为百万加元（如 2026-10 服务贸易出口 20,517 ≈ 205 亿加元）；2026-09 后新月份可能因镜像更新而补齐，下次更新可直接重跑脚本覆盖。'],
    limitsEn: ['Monthly data are unaudited and not seasonally adjusted, so single months are volatile; accounting-policy, estimation and classification changes are retroactively applied within the prior fiscal year, and these figures do not replace audited annual Public Accounts; the DBnomics mirror metadata does not list a unit, but the scale matches millions CAD in Statistics Canada releases (e.g., services exports 20,517 ≈ C$20.5bn in Oct 2026); later months may appear as the mirror updates and the script can simply be re-run.']
  },
  {
    id: 'statcan-gov-debt', dataset: '36100467', table: '36-10-0467-01', frequency: 'quarterly', chartType: 'line-area',
    codes: [['total', '1.1', '一般政府债务总额', 'General government gross debt'], ['domestic', '1.2', '内债', 'Domestic debt'], ['foreign', '1.3', '外债', 'Foreign debt']],
    titleZh: '加拿大一般政府债务：总额、内债与外债（季度，1990–2026，百万加元）',
    titleEn: 'Canada general government gross debt: total, domestic and foreign (quarterly, 1990–2026, CAD millions)',
    shortZh: '加拿大政府债务', shortEn: 'Canada government debt', unitZh: '百万加元（名义值，季度）', unitEn: 'millions CAD (nominal, quarterly)',
    sourceZh: 'Statistics Canada 表 36-10-0467-01（经 DBnomics STATCAN 镜像获取）',
    sourceEn: 'Statistics Canada Table 36-10-0467-01 (via DBnomics STATCAN mirror)',
    sourceUrl: 'https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3610046701',
    methodZh: '经 DBnomics STATCAN 数据集 36100467（正式表号 36-10-0467-01）单系列端点获取 1.1（债务）、1.2（内债）、1.3（外债），季度 1990-Q1 至 2026-Q3，各 147 点；季度日期取该季首月 1 日（YYYY-MM-01），单位百万加元，原值未修改、不插值；DBnomics 索引时间 2026-12-12。',
    methodEn: 'Retrieved via DBnomics STATCAN dataset 36100467 (official table 36-10-0467-01) single-series endpoint: 1.1 Debt, 1.2 Domestic debt, 1.3 Foreign debt; quarterly 1990-Q1 to 2026-Q3, 147 points each; quarter mapped to the first day of its first month (YYYY-MM-01); millions CAD, values unmodified, no interpolation; DBnomics indexed 2026-12-12.',
    readZh: ['看一般政府总债务及其内/外债构成（加元债务与外币债务），外债占比上升意味着汇率与全球利率敏感性提高。', '与实际 GDP、联邦财政余额、BoC 利率及 IMF/OECD 债务口径对照，判断债务率与融资成本趋势。'],
    readEn: ['Track general government gross debt and its domestic/foreign composition (CAD vs foreign currency); a rising foreign share raises FX and global-rate sensitivity.', 'Pair with real GDP, federal fiscal balance, BoC rates and IMF/OECD debt measures to assess debt ratios and funding costs.'],
    limitsZh: ['按合并口径且仅含债务证券（不含养老金、保险等全部负债）；为名义加元金额而非占 GDP 比重（占 GDP 需自行以同季名义 GDP 计算，本站不派生）；季度数据会修订；历史始于 1990-Q1；DBnomics 元数据未列单位，按数值量级（2026-Q3 为 4,220,075 百万，即 4.22 万亿加元）确认百万加元。'],
    limitsEn: ['Consolidated basis covering debt securities only (not all liabilities such as pensions/insurance); nominal CAD amounts, not a debt-to-GDP ratio (that would require same-quarter nominal GDP and is not derived here); quarterly data are revised; history starts 1990-Q1; the DBnomics metadata omits the unit but the scale (4,220,075 = C$4.22 trillion in 2026-Q3) confirms millions CAD.']
  },
  {
    id: 'statcan-real-gdp', dataset: '36100123', table: '36-10-0123-01', frequency: 'quarterly', chartType: 'line-area',
    codes: [['gdp', '1.1.39', 'GDP（市场价格）', 'Gross domestic product at market prices'], ['household-consumption', '1.1.2', '家庭最终消费支出', 'Household final consumption expenditure'], ['gfcf', '1.1.13', '固定资本形成总额', 'Gross fixed capital formation']],
    titleZh: '加拿大实际 GDP（支出法）：GDP、家庭消费与固定资本形成（2017 年链式加元，季调年率，1961–2026）',
    titleEn: 'Canada real GDP (expenditure-based): GDP, household consumption and gross fixed capital formation (chained 2017 CAD, SAAR, 1961–2026)',
    shortZh: '加拿大实际 GDP', shortEn: 'Canada real GDP', unitZh: '百万 2017 年链式加元（季调年率）', unitEn: 'millions of chained 2017 CAD (SAAR)',
    sourceZh: 'Statistics Canada 表 36-10-0123-01（经 DBnomics STATCAN 镜像获取）',
    sourceEn: 'Statistics Canada Table 36-10-0123-01 (via DBnomics STATCAN mirror)',
    sourceUrl: 'https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3610012301',
    methodZh: '经 DBnomics STATCAN 数据集 36100123（正式表号 36-10-0123-01，2017 年不变价支出法 GDP）单系列端点获取 1.1.39（市场价格 GDP）、1.1.2（家庭最终消费支出）、1.1.13（固定资本形成总额），季度季调年率 1961-Q1 至 2026-Q3，各 263 点；季度日期取该季首月 1 日，数值为百万 2017 年链式加元，原值未修改、不插值；DBnomics 索引时间 2026-12-01。',
    methodEn: 'Retrieved via DBnomics STATCAN dataset 36100123 (official table 36-10-0123-01, expenditure-based GDP at 2017 constant prices) single-series endpoint: 1.1.39 GDP at market prices, 1.1.2 household final consumption expenditure, 1.1.13 gross fixed capital formation; quarterly SAAR 1961-Q1 to 2026-Q3, 263 points each; quarter mapped to first day of first month; millions of chained 2017 CAD, values unmodified, no interpolation; DBnomics indexed 2026-12-01.',
    readZh: ['支出法实际 GDP 及其两大内需分项：家庭消费占 GDP 约六成，固定资本形成（含住宅与设备投资）波动更大，是周期拐点的重要观察项。', '可与加拿大政府债务、联邦财政、BoC 政策利率、OECD 季度 GDP 对照，比较疫后复苏、地产投资与消费韧性。'],
    readEn: ['Expenditure-side real GDP and two main domestic demand components: household consumption is about 60% of GDP, while gross fixed capital formation (housing and equipment) is more cyclical and a key turning-point signal.', 'Pair with Canadian government debt, federal fiscal data, BoC policy rates and OECD quarterly GDP to compare the post-2020 recovery, housing investment and consumer resilience.'],
    limitsZh: ['以 2017 年为参考年，未来基准修订会重算历史；季调年率把季度水平折成年率，不可当作单季实际产出；为实际（剔除价格）口径，与名义值、人均值不同；季度数据会随国民账户年度修订更新；DBnomics 元数据未列单位，按表名/量级（2026-Q3 2,587,168 百万 ≈ 2.59 万亿 2017 年加元）确认。'],
    limitsEn: ['Reference year 2017 — future benchmark revisions re-base history; SAAR annualizes the quarterly level and is not a single-quarter output; real (price-adjusted) terms differ from nominal or per-capita values; quarterly figures are revised with national accounts; the DBnomics metadata omits the unit but table name and scale (2,587,168 million ≈ C$2.59tn 2017 dollars in 2026-Q3) confirm millions of chained 2017 CAD.']
  },
  {
    id: 'statcan-services-trade', dataset: '12100144', table: '12-10-0144-01', frequency: 'monthly', chartType: 'line-area',
    codes: [['exports', '1.1.1.1.2', '服务出口（季调）', 'Services exports (seasonally adjusted)'], ['imports', '1.2.1.1.2', '服务进口（季调）', 'Services imports (seasonally adjusted)'], ['balance', '1.3.1.1.2', '服务贸易差额（季调）', 'Services trade balance (seasonally adjusted)']],
    titleZh: '加拿大国际服务贸易：出口、进口与差额（季调，月度，2007–2026，百万加元）',
    titleEn: 'Canada international trade in services: exports, imports and balance (SA, monthly, 2007–2026, CAD millions)',
    shortZh: '加拿大服务贸易', shortEn: 'Canada services trade', unitZh: '百万加元（季调，名义值）', unitEn: 'millions CAD (SA, nominal)',
    sourceZh: 'Statistics Canada 表 12-10-0144-01（经 DBnomics STATCAN 镜像获取）',
    sourceEn: 'Statistics Canada Table 12-10-0144-01 (via DBnomics STATCAN mirror)',
    sourceUrl: 'https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1210014401',
    methodZh: '经 DBnomics STATCAN 数据集 12100144（正式表号 12-10-0144-01，月度国际服务贸易）单系列端点获取 1.1.1.1.2（全部国家、全部服务出口，季调）、1.2.1.1.2（进口，季调）、1.3.1.1.2（差额，季调），月度 2007-01 至 2026-10，各 238 点；单位百万加元，原值未修改、不插值；DBnomics 索引时间 2026-12-09。',
    methodEn: 'Retrieved via DBnomics STATCAN dataset 12100144 (official table 12-10-0144-01, monthly international trade in services) single-series endpoint: 1.1.1.1.2 exports of total services to all countries (SA), 1.2.1.1.2 imports (SA), 1.3.1.1.2 balance (SA); monthly 2007-01 to 2026-10, 238 points each; millions CAD, values unmodified, no interpolation; DBnomics indexed 2026-12-09.',
    readZh: ['服务贸易（商业服务、旅游、运输、政府服务）出口与进口及差额，差额为负代表服务贸易逆差（加拿大近年服务贸易多为逆差）。', '可与 BoJ 经常项目、OECD 贸易与加拿大联邦财政、实际 GDP 对照，观察外部失衡与旅游/运输周期。'],
    readEn: ['Services trade (commercial, travel, transportation, government services) exports, imports and balance; a negative balance is a services deficit (Canada has generally run services deficits recently).', 'Pair with Japan’s current account, OECD trade data, Canada federal fiscal data and real GDP to track external imbalances and travel/transport cycles.'],
    limitsZh: ['月度服务贸易为季度基准数据的 nowcast：近月用指标估算，回看月份用数学分解并在季度基准发布后修订；名义加元、季调值；不含货物贸易；DBnomics 元数据未列单位，按数值量级与 StatCan《The Daily》2026-10 发布（出口 20.5 十亿加元，即 205 亿加元）确认百万加元。'],
    limitsEn: ['Monthly services trade is a nowcast of quarterly benchmark data: current months use indicators and back months are mathematically disaggregated, then revised when quarterly benchmarks are published; nominal CAD, seasonally adjusted; goods trade excluded; the DBnomics metadata omits the unit but the scale matches Statistics Canada’s Daily release for Oct 2026 (exports C$20.5bn = 20,517 million).']
  }
];

const indicators = [];
for (const d of defs) {
  const rawRecords = [];
  const series = [];
  const indexedAts = new Set();
  for (const [key, code, nameZh, nameEn] of d.codes) {
    const url = `${BASE}/${d.dataset}/${code}?observations=1`;
    const j = await fetchJson(url);
    const doc = j.series?.docs?.[0];
    if (!doc) throw new Error(`STATCAN ${d.dataset}/${code}: no doc (${JSON.stringify(j).slice(0, 200)})`);
    indexedAts.add(doc.indexed_at || '');
    const dates = doc.period || []; const vals = doc.value || [];
    if (dates.length !== vals.length) throw new Error(`STATCAN ${d.dataset}/${code}: period/value length mismatch`);
    const points = [];
    for (let i = 0; i < dates.length; i++) {
      const v = vals[i]; if (v === null || v === undefined || !Number.isFinite(Number(v))) continue;
      points.push([periodToDate(dates[i]), Number(v)]);
    }
    points.sort((a, b) => a[0].localeCompare(b[0]));
    if (!points.length) throw new Error(`STATCAN ${d.dataset}/${code}: no numeric observations`);
    console.log(`  ${d.dataset}/${code} ${key}: ${points.length} pts, ${points[0][0]} → ${points.at(-1)[0]}, last ${points.at(-1)[1]}`);
    rawRecords.push({ requestUrl: url, response: j });
    series.push({ key, nameZh, nameEn, points });
    await sleep(350);
  }
  const rawObj = {
    provider: 'STATCAN', retrievedAt: new Date().toISOString(),
    note: 'Faithful concatenation of DBnomics v22 single-series API responses (one per series); values untouched. DBnomics STATCAN provider used because statcan.gc.ca returns HTTP 403 to scripted requests.',
    dataset: { code: d.dataset, officialTable: d.table }, records: rawRecords
  };
  const rawBuf = Buffer.from(JSON.stringify(rawObj, null, 2) + '\n', 'utf8');
  const rawName = `statcan-${d.dataset}.json`;
  fs.writeFileSync(path.join(RAW, rawName), rawBuf);
  indicators.push({
    id: d.id, group: 'economy', frequency: d.frequency, chartType: d.chartType,
    titleZh: d.titleZh, titleEn: d.titleEn, shortZh: d.shortZh, shortEn: d.shortEn,
    unitZh: d.unitZh, unitEn: d.unitEn,
    sourceZh: d.sourceZh, sourceEn: d.sourceEn, sourceUrl: d.sourceUrl,
    licenseZh: 'Statistics Canada Open Licence：全球、免版税、非独占许可，可用于使用、复制、发布、分发与销售（含商业用途）；须准确复制信息，不得暗示 Statistics Canada 认可本站，不得歪曲信息或来源。改编/增值产品须注明“Adapted from Statistics Canada, name of product, reference date. This does not constitute an endorsement by Statistics Canada of this product.” 本站经 DBnomics STATCAN 镜像获取并标注改编来源，数值未修改。',
    licenseEn: 'Statistics Canada Open Licence: worldwide, royalty-free, non-exclusive licence to use, reproduce, publish, distribute or sell the Information (including commercially); reproduce accurately, do not imply Statistics Canada endorsement, do not misrepresent the Information or its source. Value-added products must carry “Adapted from Statistics Canada, name of product, reference date. This does not constitute an endorsement by Statistics Canada of this product.” Retrieved via the DBnomics STATCAN mirror, source notice given, values unmodified.',
    methodZh: d.methodZh, methodEn: d.methodEn, readZh: d.readZh, readEn: d.readEn, limitsZh: d.limitsZh, limitsEn: d.limitsEn,
    series, sourceId: 'statcan', code: `STATCAN/${d.dataset} (${d.codes.map((c) => c[1]).join(' + ')})`,
    rawFile: `data/raw/${DATE}/${rawName}`, rawSha256: sha256(rawBuf),
    lastUpdated: [...indexedAts].filter(Boolean)[0] || ''
  });
}

const snapPath = path.join(ROOT, 'data', 'snapshots', DATE, 'indicators.json');
const snap = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
const newIds = new Set(indicators.map((x) => x.id));
snap.indicators = [...snap.indicators.filter((x) => !newIds.has(x.id)), ...indicators];
snap.retrievedAt = new Date().toISOString();
if (!/R80 STATCAN/.test(snap.source || '')) snap.source = `${snap.source}; R80 Statistics Canada via DBnomics STATCAN (federal fiscal, government debt, real GDP, services trade)`;
fs.writeFileSync(snapPath, JSON.stringify(snap, null, 2) + '\n', 'utf8');
console.log(`WROTE ${indicators.length} R80 STATCAN indicators; snapshot total ${snap.indicators.length}`);