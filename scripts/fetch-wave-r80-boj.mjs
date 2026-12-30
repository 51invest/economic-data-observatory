// R80 / Wave B (2026-12-30): Bank of Japan official Time-Series Data Search API (v1, no API key).
// 3 original indicators: Corporate Goods Price Index (CGPI, db PR01), Services Producer Price Index (SPPI, db PR02),
// Balance of Payments current account net balance (db BP01). The DBnomics BOJ mirror was found stale (indexed 2024-06,
// series ending 2024-05); the official BOJ API is current (CGPI/SPPI through 2026-11, BoP through 2026-10) and reachable (200).
// Licence (BOJ Copyright/Disclaimer page): non-commercial copying/reproduction permitted with explicit "Bank of Japan"
// credit; commercial reproduction requires prior permission; contents may not be altered without permission. Values are
// therefore kept unmodified (no rounding / no derived series) and the source is credited to the Bank of Japan.
// Run: node scripts/fetch-wave-r80-boj.mjs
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
const BASE = 'https://www.stat-search.boj.or.jp/api/v1/getDataCode';

async function fetchBuf(url, tries = 2) {
  if (PROXY) return execFileSync(CURL, ['-L', '-s', '--fail', '--compressed', '--retry', '3', '--retry-all-errors', '--max-time', '150', '-A', UA, '-x', PROXY, url], { maxBuffer: 128 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Encoding': 'gzip' }, signal: AbortSignal.timeout(120000), redirect: 'follow' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 100) throw new Error('empty response');
      return buf;
    } catch (e) { last = e; await new Promise((res) => setTimeout(res, 1500 * (i + 1))); }
  }
  return execFileSync(CURL, ['-L', '-s', '--fail', '--compressed', '--retry', '2', '--max-time', '150', '-A', UA, url], { maxBuffer: 128 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
}

const yyyymm = (n) => { const s = String(n); return `${s.slice(0, 4)}-${s.slice(4, 6)}`; };

function parseBoj(json, expectedCodes) {
  if (json?.STATUS !== 200) throw new Error(`BOJ API status ${json?.STATUS}: ${json?.MESSAGE}`);
  if (json.NEXTPOSITION) throw new Error(`BOJ API paginated response (NEXTPOSITION=${json.NEXTPOSITION}) — not handled`);
  const out = new Map();
  for (const r of json.RESULTSET || []) {
    const dates = r.VALUES?.SURVEY_DATES || []; const vals = r.VALUES?.VALUES || [];
    if (dates.length !== vals.length) throw new Error(`BOJ ${r.SERIES_CODE}: date/value length mismatch`);
    const pts = [];
    for (let i = 0; i < dates.length; i++) {
      const v = vals[i]; if (v === null || v === undefined || !Number.isFinite(Number(v))) continue;
      pts.push([yyyymm(dates[i]), Number(v)]);
    }
    pts.sort((a, b) => a[0].localeCompare(b[0]));
    out.set(r.SERIES_CODE, { meta: r, points: pts });
  }
  for (const c of expectedCodes) if (!out.has(c)) throw new Error(`BOJ response missing series ${c}`);
  return out;
}

const defs = [
  {
    id: 'boj-cgpi', db: 'PR01', rawName: 'boj-pr01-cgpi.json', frequency: 'monthly', chartType: 'line-area',
    codes: [['index', 'PRCG20_2200000000', '全部商品指数（2020 年均=100）', 'All commodities index (CY2020 avg=100)', '指数（2020 年均=100）', 'index (CY2020 avg=100)'], ['yoy', 'PRCG20_2200000000%', '全部商品同比', 'All commodities YoY', '%（同比）', '% YoY']],
    startDate: '196001',
    titleZh: '日本企业物价指数 CGPI：全部商品指数与同比（2020 年均=100，月度，1960–2026）',
    titleEn: 'Japan Corporate Goods Price Index (CGPI): all commodities index and YoY (CY2020 avg=100, monthly, 1960–2026)',
    shortZh: '日本企业物价指数 CGPI', shortEn: 'Japan CGPI', unitZh: '指数（2020 年均=100）/ %（同比）', unitEn: 'index (CY2020 avg=100) / % YoY',
    sourceZh: 'Bank of Japan — Corporate Goods Price Index（BOJ Time-Series Data Search API，db PR01）',
    sourceEn: 'Bank of Japan — Corporate Goods Price Index (BOJ Time-Series Data Search API, db PR01)',
    sourceUrl: 'https://www.stat-search.boj.or.jp/index_en.html',
    methodZh: '日本银行官方时序 API getDataCode（db=PR01，lang=en，format=json）：PRCG20_2200000000（全部商品指数，2020 年均=100）与 PRCG20_2200000000%（全部商品同比，%），月度，1960-01 起至 2026-11；原值保留、未修改、不插值、不做季调。',
    methodEn: 'Bank of Japan official Time-Series Data Search API getDataCode (db=PR01, lang=en, format=json): PRCG20_2200000000 (all commodities index, CY2020 avg=100) and PRCG20_2200000000% (all commodities YoY, %), monthly, 1960-01 to 2026-11; values unmodified, no interpolation or seasonal adjustment.',
    readZh: ['CGPI（企业物価指数）衡量日本企业间交易的商品批发价格，较 CPI 更早发布地反映上游成本压力；全部商品同比是日本上游通胀的主读数。', '可与 BOJ SPPI、CPI、能源进口价格、汇率与 GDP 对照，观察进口成本传导与通胀周期。'],
    readEn: ['CGPI measures prices of goods traded between Japanese firms and turns earlier than CPI for upstream cost pressure; the all-commodities YoY is Japan’s headline upstream inflation gauge.', 'Pair with BOJ SPPI, CPI, energy import prices, FX and GDP to study imported-cost pass-through and inflation cycles.'],
    limitsZh: ['以日元计价，受进口能源与汇率影响大；2020 年均基期意味着指数水平不可直接与旧基期（2015/2010）比较，历史链已按现基期重算；商品权重与调查项目会调整；数据依据 BOJ 版权条款仅非商业展示并署名 Bank of Japan，不得改动。'],
    limitsEn: ['Yen-denominated, heavily affected by imported energy and FX; the CY2020 base means index levels are not comparable with older bases (2015/2010), with the chain re-based; item weights change; under BOJ copyright terms only non-commercial display with Bank of Japan credit is permitted and no alteration is allowed.']
  },
  {
    id: 'boj-sppi', db: 'PR02', rawName: 'boj-pr02-sppi.json', frequency: 'monthly', chartType: 'line-area',
    codes: [['index', 'PRCS20_5200000000', '全项目指数（基础分组，2020 年均=100）', 'All items index (basic grouping, CY2020 avg=100)', '指数（2020 年均=100）', 'index (CY2020 avg=100)'], ['yoy', 'PRCS20_5200000000%', '全项目同比', 'All items YoY', '%（同比）', '% YoY']],
    startDate: '198501',
    titleZh: '日本企业服务价格指数 SPPI：全项目指数与同比（2020 年均=100，月度，1985–2026）',
    titleEn: 'Japan Services Producer Price Index (SPPI): all items index and YoY (CY2020 avg=100, monthly, 1985–2026)',
    shortZh: '日本企业服务价格 SPPI', shortEn: 'Japan SPPI', unitZh: '指数（2020 年均=100）/ %（同比）', unitEn: 'index (CY2020 avg=100) / % YoY',
    sourceZh: 'Bank of Japan — Services Producer Price Index（BOJ Time-Series Data Search API，db PR02）',
    sourceEn: 'Bank of Japan — Services Producer Price Index (BOJ Time-Series Data Search API, db PR02)',
    sourceUrl: 'https://www.stat-search.boj.or.jp/index_en.html',
    methodZh: '日本银行官方时序 API getDataCode（db=PR02，lang=en，format=json）：PRCS20_5200000000（基础分组指数/全项目，2020 年均=100）与 PRCS20_5200000000%（全项目同比，%），月度，1985-01 起至 2026-11；原值保留、未修改、不插值、不做季调。',
    methodEn: 'Bank of Japan official Time-Series Data Search API getDataCode (db=PR02, lang=en, format=json): PRCS20_5200000000 (basic grouping index, all items, CY2020 avg=100) and PRCS20_5200000000% (all items YoY, %), monthly, 1985-01 to 2026-11; values unmodified, no interpolation or seasonal adjustment.',
    readZh: ['SPPI 跟踪运输、信息通信、金融保险、房地产、广告与人力服务等企业间服务价格，是观察“服务通胀”的日本官方口径。', '与 CGPI 对照可区分商品通胀与服务通胀的不同周期；与 CPI 对照可观察服务价格的传导滞后。'],
    readEn: ['SPPI tracks prices of services traded between firms (transport, information, finance, real estate, advertising, labour services) — Japan’s official read on services inflation.', 'Compare with CGPI to separate goods vs services cycles, and with CPI to see pass-through lags.'],
    limitsZh: ['服务定价调查为样本企业报价，权重与样本会调整；2015→2020 基期切换后旧基期序列（2015=100）自 2024-04 起停止，本指标仅用 2020 基期链；数据依据 BOJ 版权条款仅非商业展示并署名 Bank of Japan，不得改动。'],
    limitsEn: ['Service-price surveys are sample-based quotations; weights and samples change; the old CY2015 base series ended in 2024-04 and this indicator uses only the CY2020 chain; under BOJ copyright terms only non-commercial display with Bank of Japan credit is permitted and no alteration is allowed.']
  },
  {
    id: 'boj-current-account', db: 'BP01', rawName: 'boj-bp01-current-account.json', frequency: 'monthly', chartType: 'line-area',
    codes: [['net', 'BPBP6JYNCB', '经常项目净额（原值）', 'Current account net balance (unadjusted)', '亿日元', '100 million yen'], ['net-sa', 'BPBP6JYACBX12', '经常项目净额（季调）', 'Current account net balance (seasonally adjusted)', '亿日元', '100 million yen']],
    startDate: '199601',
    titleZh: '日本国际收支：经常项目净额（原值 / 季调，月度，1996–2026，亿日元）',
    titleEn: 'Japan Balance of Payments: current account net balance (unadjusted / seasonally adjusted, monthly, 1996–2026, 100 million yen)',
    shortZh: '日本经常项目净额', shortEn: 'Japan current account balance', unitZh: '亿日元', unitEn: '100 million yen',
    sourceZh: 'Bank of Japan — Balance of Payments Statistics（BOJ Time-Series Data Search API，db BP01）',
    sourceEn: 'Bank of Japan — Balance of Payments Statistics (BOJ Time-Series Data Search API, db BP01)',
    sourceUrl: 'https://www.stat-search.boj.or.jp/index_en.html',
    methodZh: '日本银行官方时序 API getDataCode（db=BP01，lang=en，format=json）：BPBP6JYNCB（经常项目净额，原值）与 BPBP6JYACBX12（经常项目净额，季调），月度，1996-01 起至 2026-10；单位亿日元，原值保留、未修改、不插值。',
    methodEn: 'Bank of Japan official Time-Series Data Search API getDataCode (db=BP01, lang=en, format=json): BPBP6JYNCB (current account net balance, unadjusted) and BPBP6JYACBX12 (current account net balance, seasonally adjusted), monthly, 1996-01 to 2026-10; unit 100 million yen, values unmodified, no interpolation.',
    readZh: ['经常项目净额等于货物与服务贸易、初次收入和二次收入的总和：长期顺差反映日本对外净债权与出口竞争力，逆差或收窄可能受能源进口、汇率与海外投资收入影响（日本近年初次收入顺差较大）。', '可与日元汇率、CGPI/SPPI、能源价格、OECD 贸易与 GDP 数据对照，观察外需与汇率周期。'],
    readEn: ['The current account net balance sums goods and services trade, primary income and secondary income: a persistent surplus reflects Japan’s net external assets and export competitiveness, while swings can reflect energy imports, FX and overseas investment income.', 'Pair with JPY FX, CGPI/SPPI, energy prices and OECD trade/GDP data to track external and currency cycles.'],
    limitsZh: ['国际收支会随季度与年度修订更新；原值有显著季节波动，季调值由 BOJ 计算（季调因子会重估）；超大型海外并购与证券投资收益可令初次收入跳动；数据依据 BOJ 版权条款仅非商业展示并署名 Bank of Japan，不得改动。'],
    limitsEn: ['Balance of payments figures are revised quarterly and annually; unadjusted values are strongly seasonal and the SA series uses BOJ seasonal factors that are re-estimated; large M&A or portfolio income can swing primary income; under BOJ copyright terms only non-commercial display with Bank of Japan credit is permitted and no alteration is allowed.']
  }
];

const indicators = [];
for (const d of defs) {
  const codes = d.codes.map((c) => c[1]);
  const qs = new URLSearchParams({ format: 'json', lang: 'en', db: d.db, code: codes.join(','), startDate: d.startDate });
  const url = `${BASE}?${qs.toString()}`;
  console.log('BOJ query', d.db, codes.join(','));
  const buf = await fetchBuf(url);
  let json;
  try { json = JSON.parse(buf.toString('utf8')); } catch (e) { throw new Error(`BOJ ${d.id}: JSON parse failed (${buf.length} bytes): ${e.message}`); }
  const parsed = parseBoj(json, codes);
  fs.writeFileSync(path.join(RAW, d.rawName), buf);
  const series = [];
  for (const [key, code, nameZh, nameEn, sUnitZh, sUnitEn] of d.codes) {
    const { meta, points } = parsed.get(code);
    if (!points.length) throw new Error(`BOJ ${code}: no numeric observations`);
    console.log('  ', code, 'points', points.length, 'first', points[0], 'last', points.at(-1), 'unit', meta.UNIT, 'lastUpdate', meta.LAST_UPDATE);
    series.push({ key, nameZh, nameEn, unitZh: sUnitZh, unitEn: sUnitEn, points });
  }
  indicators.push({
    id: d.id, group: 'economy', frequency: d.frequency, chartType: d.chartType,
    titleZh: d.titleZh, titleEn: d.titleEn, shortZh: d.shortZh, shortEn: d.shortEn,
    unitZh: d.unitZh, unitEn: d.unitEn,
    sourceZh: d.sourceZh, sourceEn: d.sourceEn, sourceUrl: d.sourceUrl,
    licenseZh: 'Bank of Japan 版权条款（Copyright, Disclaimer, and Other Related Matters）：站内内容可复制/转载，但须明确注明来源为 Bank of Japan；商业目的复制、带“请联系广报部”提示的材料及图表/插图不在许可范围；未经许可不得改动或删除内容。本站仅作非商业展示与再分发并署名 Bank of Japan，原值未修改。',
    licenseEn: 'Bank of Japan copyright terms (Copyright, Disclaimer, and Other Related Matters): site content may be copied or reproduced provided the source, the Bank of Japan, is explicitly credited; reproduction for commercial purposes, materials marked with prior-contact notices, and graphics/illustrations/image data are excluded; content may not be altered or erased without prior permission. This site displays and redistributes for non-commercial purposes only, credits the Bank of Japan, and leaves values unmodified.',
    methodZh: d.methodZh, methodEn: d.methodEn,
    readZh: d.readZh, readEn: d.readEn, limitsZh: d.limitsZh, limitsEn: d.limitsEn,
    series, sourceId: 'boj', code: `BOJ/${d.db}/${codes.join(' + ')}`,
    rawFile: `data/raw/${DATE}/${d.rawName}`, rawSha256: sha256(buf),
    lastUpdated: series.length ? String(parsed.get(codes[0]).meta.LAST_UPDATE || '') : ''
  });
}

const snapPath = path.join(ROOT, 'data', 'snapshots', DATE, 'indicators.json');
const snap = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
const newIds = new Set(indicators.map((x) => x.id));
snap.indicators = [...snap.indicators.filter((x) => !newIds.has(x.id)), ...indicators];
snap.retrievedAt = new Date().toISOString();
if (!/R80 BOJ/.test(snap.source || '')) snap.source = `${snap.source}; R80 Bank of Japan official API (CGPI, SPPI, current account)`;
fs.writeFileSync(snapPath, JSON.stringify(snap, null, 2) + '\n', 'utf8');
console.log(`WROTE ${indicators.length} R80 BOJ indicators; snapshot total ${snap.indicators.length}`);