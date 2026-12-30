// R81 / Wave C (2026-12-30): UNCTADstat via the DBnomics UNCTAD provider (76 datasets).
// Licence: UNCTAD Data Hub FAQ — all materials are copyrighted under Creative Commons Attribution 3.0 IGO (CC BY 3.0 IGO);
// data and metadata may be copied, duplicated and further distributed with attribution to “United Nations Trade and
// Development Data Hub (UNCTADstat)” (verified from official FAQ https://unctadstat.unctad.org/EN/FAQ.html on 2026-12-30).
// VINTAGE WARNING: the DBnomics UNCTAD mirror is indexed 2022-04-04 (data ends 2018/2019). The official UNCTADstat Data
// Centre is reachable (200) but its datamart API requires a Front-end-generated path and its bulk-download API is not
// publicly documented for scripted use; therefore this batch uses the readable DBnomics mirror and states the cutoff
// explicitly in every title/limits field. Do not present these as current-year readings.
// Run: node scripts/fetch-wave-r81-unctad.mjs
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
const BASE = 'https://api.db.nomics.world/v22/series/UNCTAD';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url, tries = 3) {
  if (PROXY) return JSON.parse(execFileSync(CURL, ['-L', '-s', '--fail', '--compressed', '--max-time', '120', '-A', UA, '-x', PROXY, url], { maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8'));
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(90000), redirect: 'follow' });
      if (r.status === 429) throw new Error('HTTP 429');
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json();
      if (j.error) throw new Error(j.error);
      return j;
    } catch (e) { last = e; await sleep(3000 * (i + 1)); }
  }
  return JSON.parse(execFileSync(CURL, ['-L', '-s', '--fail', '--compressed', '--max-time', '120', '-A', UA, url], { maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8'));
}

const defs = [
  {
    id: 'unctad-liner-shipping-index', dataset: 'LSCIA', rawName: 'unctad-lscia.json', frequency: 'annual', chartType: 'line-area',
    measure: 'A.index-maximum-2004-100',
    countries: [['australia', '澳大利亚', 'Australia'], ['brazil', '巴西', 'Brazil'], ['china', '中国', 'China'], ['germany', '德国', 'Germany'], ['india', '印度', 'India'], ['japan', '日本', 'Japan'], ['korea-republic-of', '韩国', 'Korea'], ['mexico', '墨西哥', 'Mexico'], ['netherlands', '荷兰', 'Netherlands'], ['singapore', '新加坡', 'Singapore'], ['united-states-of-america', '美国', 'United States'], ['viet-nam', '越南', 'Viet Nam']],
    titleZh: '联合国贸发会议班轮航运连通性指数 LSCI：12 个经济体（年度，2004–2018，2004 年最高值=100）',
    titleEn: 'UNCTAD Liner Shipping Connectivity Index (LSCI): 12 economies (annual, 2004–2018, max 2004=100)',
    shortZh: '班轮航运连通性指数', shortEn: 'Liner shipping connectivity', unitZh: '指数（2004 年最高值=100）', unitEn: 'index (max 2004=100)',
    methodZh: '经 DBnomics UNCTAD 数据集 LSCIA（UNCTADstat 班轮航运连通性指数，年度）单系列端点获取 12 个经济体 2004–2018 年指数（measure=index-maximum-2004-100），各 15 点；数值未修改、不插值。DBnomics 镜像索引时间 2022-04-04，数据止于 2018 年（非当年值）。',
    methodEn: 'DBnomics UNCTAD dataset LSCIA (UNCTADstat Liner Shipping Connectivity Index, annual) single-series endpoints, 12 economies 2004–2018, measure index-maximum-2004-100, 15 points each; values unmodified, no interpolation. DBnomics mirror indexed 2022-04-04, data ends 2018 (not current-year values).',
    readZh: ['LSCI 衡量一个经济体与全球班轮航运网络的连接程度（集装箱船运力、航线数、挂靠频率、港口效率等），是观察全球贸易物流与供应链位置的指路牌。', '可与 UNCTAD 集装箱港口吞吐量、世界贸易、制造业出口、IMF 贸易数据及运费/航道数据对照，比较中国、东南亚、欧洲与美洲的航运枢纽地位变化。'],
    readEn: ['LSCI measures how well an economy is connected to global liner shipping networks (container capacity, services, frequency, port efficiency), a signpost for trade logistics and supply-chain position.', 'Pair with UNCTAD container port throughput, world trade, manufacturing exports, IMF trade data, freight/chokepoint data to compare China, Southeast Asia, Europe and the Americas as shipping hubs.'],
    limitsZh: ['数据版本为 DBnomics 镜像（索引 2022-04-04），仅覆盖 2004–2018 年，不代表 2026 年最新值；UNCTAD 官方 Data Hub 已改版，当前批量/API 端点需前端路径参数且未对脚本公开文档化，本轮未绕过；指数单位为 2004 年最高值=100，不能与 2004=100 的旧版指数直接比较；12 个经济体为人工选取，非全球全集。'],
    limitsEn: ['Data vintage is the DBnomics mirror (indexed 2022-04-04), covering 2004–2018 only — not 2026 values; the official UNCTAD Data Hub has been revamped and its current bulk/API endpoints require a front-end path parameter without public script documentation, not bypassed here; index base is max 2004=100, not comparable with older 2004=100 series; the 12 economies are a curated subset, not the full 344-economy table.']
  },
  {
    id: 'unctad-commodity-price-indices', dataset: 'FMCPIA21', rawName: 'unctad-fmcpia21.json', frequency: 'annual', chartType: 'line-area',
    measure: 'A.index-base-2015',
    countries: [['all-groups', '全部商品', 'All groups'], ['all-food', '全部食品', 'All food'], ['fuels', '燃料', 'Fuels'], ['minerals-ores-and-metals', '矿石与金属', 'Minerals, ores and metals'], ['precious-metals', '贵金属', 'Precious metals'], ['agricultural-raw-materials', '农业原料', 'Agricultural raw materials']],
    titleZh: 'UNCTAD 初级商品价格指数：全部商品、食品、燃料、金属与贵金属（年度，1995–2019，2015=100）',
    titleEn: 'UNCTAD free-market commodity price indices: all groups, food, fuels, metals, precious metals, agricultural raw materials (annual, 1995–2019, 2015=100)',
    shortZh: 'UNCTAD 商品价格指数', shortEn: 'UNCTAD commodity prices', unitZh: '指数（2015=100）', unitEn: 'index (2015=100)',
    methodZh: '经 DBnomics UNCTAD 数据集 FMCPIA21（Free market commodity prices indices，annual，2015=100）单系列端点获取 all-groups、all-food、fuels、minerals-ores-and-metals、precious-metals、agricultural-raw-materials 六组指数，年度 1995–2019，各 25 点；数值未修改、不插值。DBnomics 镜像索引时间 2022-04-04。',
    methodEn: 'DBnomics UNCTAD dataset FMCPIA21 (free market commodity price indices, annual, 2015=100) single-series endpoints: all groups, all food, fuels, minerals ores and metals, precious metals, agricultural raw materials; annual 1995–2019, 25 points each; values unmodified, no interpolation. DBnomics mirror indexed 2022-04-04.',
    readZh: ['UNCTAD 初级商品价格指数按商品组追踪发展中国家出口相关的大宗商品价格，是观察输入型通胀、贸易条件与资源周期的重要对照。', '与 UNCTAD 商品价格单品种、OECD/各国 CPI、能源与航运指标对照，可观察 2008、2014–2016、2020 后等商品价格周期的差别。'],
    readEn: ['UNCTAD commodity price indices track commodity groups relevant to developing-country exports — a useful lens on imported inflation, terms of trade and resource cycles.', 'Pair with country CPI, energy and shipping data to compare the 2008, 2014–2016 and post-2020 commodity cycles.'],
    limitsZh: ['数据版本为 DBnomics 镜像（索引 2022-04-04），仅覆盖 1995–2019 年，不含 2020 年后商品周期；所有指数以 2015=100，指数不可跨基期直接比较；组指数为加权平均，不代表单一商品价格；官方 UNCTADstat Data Hub 已改版，本轮未绕过其 API。'],
    limitsEn: ['Data vintage is the DBnomics mirror (indexed 2022-04-04), covering 1995–2019 only and excluding the post-2020 commodity cycle; all indices are 2015=100 and cannot be compared across bases; group indices are weighted averages, not single commodity prices; the official UNCTAD Data Hub was revamped and its API was not bypassed.']
  },
  {
    id: 'unctad-container-throughput', dataset: 'CPTA', rawName: 'unctad-cpta.json', frequency: 'annual', chartType: 'line-area',
    measure: 'A.teu-twenty-foot-equivalent-unit',
    countries: [['brazil', '巴西', 'Brazil'], ['china', '中国', 'China'], ['germany', '德国', 'Germany'], ['india', '印度', 'India'], ['japan', '日本', 'Japan'], ['korea-republic-of', '韩国', 'Korea'], ['netherlands', '荷兰', 'Netherlands'], ['singapore', '新加坡', 'Singapore'], ['united-arab-emirates', '阿联酋', 'United Arab Emirates'], ['united-states-of-america', '美国', 'United States']],
    titleZh: 'UNCTAD 集装箱港口吞吐量：10 个经济体（年度，2010–2019，TEU）',
    titleEn: 'UNCTAD container port throughput: 10 economies (annual, 2010–2019, TEU)',
    shortZh: '集装箱港口吞吐量', shortEn: 'Container port throughput', unitZh: 'TEU（20 英尺标准箱）', unitEn: 'TEU (twenty-foot equivalent unit)',
    methodZh: '经 DBnomics UNCTAD 数据集 CPTA（Container port throughput，annual）单系列端点获取 10 个经济体 2010–2019 年 TEU 吞吐量，各 10 点；数值未修改、不插值。DBnomics 镜像索引时间 2022-04-04。',
    methodEn: 'DBnomics UNCTAD dataset CPTA (container port throughput, annual) single-series endpoints for 10 economies, 2010–2019, TEU, 10 points each; values unmodified, no interpolation. DBnomics mirror indexed 2022-04-04.',
    readZh: ['集装箱港口吞吐量直接映射一个经济体参与全球货物贸易的物理体量；中国、新加坡、韩国等枢纽与欧美日进口目的地的对照，可看制造业与消费的供应链重心。', '与 LSCI、世界贸易、港口拥堵/咽喉要道船舶数据、制造业 PMI 对照，观察贸易周期和供应链重构。'],
    readEn: ['Container port throughput maps an economy’s physical exposure to global goods trade; comparing Asian hubs (China, Singapore, Korea) with US, EU, Japan and Brazil shows where manufacturing and consumer supply chains sit.', 'Pair with LSCI, world trade, chokepoint shipping and manufacturing data to study trade cycles and supply-chain reconfiguration.'],
    limitsZh: ['数据版本为 DBnomics 镜像（索引 2022-04-04），仅覆盖 2010–2019 年；CPTA 的 TEU 按港口所在经济体汇总，转运港（新加坡、香港等）会重复计算转船货；不含散货、油轮与旅客；官方 UNCTADstat Data Hub 已改版，本轮未绕过其 API。'],
    limitsEn: ['Data vintage is the DBnomics mirror (indexed 2022-04-04), covering 2010–2019 only; CPTA TEU is summed by economy and transshipment hubs (Singapore, Hong Kong) double-count transshipped containers; bulk, tanker and passenger traffic is excluded; the official UNCTAD Data Hub was revamped and its API was not bypassed.']
  }
];

const indicators = [];
for (const d of defs) {
  const rawRecords = []; const series = []; const indexedAts = new Set();
  for (const [slug, nameZh, nameEn] of d.countries) {
    const code = `${d.measure}.${slug}`;
    const url = `${BASE}/${d.dataset}/${code}?observations=1`;
    const j = await fetchJson(url);
    const doc = j.series?.docs?.[0];
    if (!doc) throw new Error(`UNCTAD ${d.dataset}/${code}: no doc (${JSON.stringify(j).slice(0, 200)})`);
    indexedAts.add(doc.indexed_at || '');
    const dates = doc.period || []; const vals = doc.value || [];
    if (dates.length !== vals.length) throw new Error(`UNCTAD ${d.dataset}/${code}: length mismatch`);
    const points = [];
    let skipped = 0;
    for (let i = 0; i < dates.length; i++) {
      const v = vals[i];
      if (v === null || v === undefined || v === 'NA' || !Number.isFinite(Number(v))) { skipped++; continue; }
      const yr = String(dates[i]).slice(0, 4);
      if (!/^\d{4}$/.test(yr)) throw new Error(`UNCTAD ${d.dataset}/${code}: unexpected period ${dates[i]}`);
      points.push([yr, Number(v)]);
    }
    points.sort((a, b) => a[0].localeCompare(b[0]));
    if (!points.length) throw new Error(`UNCTAD ${d.dataset}/${code}: no numeric points`);
    console.log(`  ${d.dataset}/${code}: ${points.length} pts (${skipped} skipped), ${points[0][0]}→${points.at(-1)[0]}, last ${points.at(-1)[1]}`);
    rawRecords.push({ requestUrl: url, response: j });
    series.push({ key: slug, nameZh, nameEn, points });
    await sleep(1200);
  }
  const rawObj = { provider: 'UNCTAD', retrievedAt: new Date().toISOString(), note: 'Faithful concatenation of DBnomics v22 single-series API responses (one per series); values untouched.', dataset: { code: d.dataset }, records: rawRecords };
  const rawBuf = Buffer.from(JSON.stringify(rawObj, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(RAW, d.rawName), rawBuf);
  indicators.push({
    id: d.id, group: 'economy', frequency: d.frequency, chartType: d.chartType,
    titleZh: d.titleZh, titleEn: d.titleEn, shortZh: d.shortZh, shortEn: d.shortEn,
    unitZh: d.unitZh, unitEn: d.unitEn,
    sourceZh: `United Nations Trade and Development (UNCTAD) — UNCTADstat ${d.dataset}（经 DBnomics UNCTAD 镜像获取）`,
    sourceEn: `United Nations Trade and Development (UNCTAD) — UNCTADstat ${d.dataset} (via DBnomics UNCTAD mirror)`,
    sourceUrl: 'https://unctadstat.unctad.org/datacentre/',
    licenseZh: 'UNCTAD Data Hub 常见问题：本网站所有材料均采用 Creative Commons Attribution 3.0 IGO（CC BY 3.0 IGO）许可；数据与元数据可自由复制、重复与进一步分发，须注明来源为“United Nations Trade and Development Data Hub (UNCTADstat)”。本站经 DBnomics UNCTAD 镜像获取并保留原值，标注镜像版本。',
    licenseEn: 'UNCTAD Data Hub FAQ: all materials on the website are copyrighted under the Creative Commons Attribution 3.0 IGO licence; data and metadata may be copied, duplicated and further distributed provided the United Nations Trade and Development Data Hub (UNCTADstat) is cited as the source. Retrieved via the DBnomics UNCTAD mirror with values unchanged and vintage noted.',
    methodZh: d.methodZh, methodEn: d.methodEn, readZh: d.readZh, readEn: d.readEn, limitsZh: d.limitsZh, limitsEn: d.limitsEn,
    series, sourceId: 'unctadstat', code: `UNCTAD/${d.dataset} (${d.countries.length} series)`,
    rawFile: `data/raw/${DATE}/${d.rawName}`, rawSha256: sha256(rawBuf),
    lastUpdated: [...indexedAts].filter(Boolean)[0] || ''
  });
}

const snapPath = path.join(ROOT, 'data', 'snapshots', DATE, 'indicators.json');
const snap = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
const newIds = new Set(indicators.map((x) => x.id));
snap.indicators = [...snap.indicators.filter((x) => !newIds.has(x.id)), ...indicators];
snap.retrievedAt = new Date().toISOString();
if (!/R81 UNCTAD/.test(snap.source || '')) snap.source = `${snap.source}; R81 UNCTADstat via DBnomics (LSCI, commodity price indices, container throughput; mirror vintage 2018/2019)`;
fs.writeFileSync(snapPath, JSON.stringify(snap, null, 2) + '\n', 'utf8');
console.log(`WROTE ${indicators.length} R81 UNCTAD indicators; snapshot total ${snap.indicators.length}`);