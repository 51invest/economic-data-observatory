// R80 / Wave B (2026-12-30): Deutsche Bundesbank statistics via DBnomics BUBA provider (original publisher: Bundesbank).
// 4 original indicators: ECB key policy rates (Bundesbank dataset BBIN1), Germany CPI & HICP YoY (BBDP1),
// real GDP chain-linked index (BBNZ1), registered unemployment rate + EU-standardised rate (BBDL1).
// Licence: ESCB statistics reuse policy (Deutsche Bundesbank) — free reuse incl. commercial, source must be quoted
// ("Source: Deutsche Bundesbank statistics") and statistics incl. metadata must NOT be modified. Values are therefore
// kept exactly as returned by DBnomics (no rounding, no derived series). DBnomics BUBA provider was indexed 2026-07-01;
// monthly series run through 2026-06 and quarterly GDP through 2026-Q1 (mirror lag recorded in limits).
// Run: node scripts/fetch-wave-r80-buba.mjs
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

async function fetchBuf(url, tries = 2) {
  if (PROXY) return execFileSync(CURL, ['-L', '-s', '--fail', '--retry', '3', '--retry-all-errors', '--max-time', '180', '-A', UA, '-x', PROXY, url], { maxBuffer: 128 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(120000), redirect: 'follow' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 100) throw new Error('empty response');
      return buf;
    } catch (e) { last = e; await new Promise((res) => setTimeout(res, 1500 * (i + 1))); }
  }
  return execFileSync(CURL, ['-L', '-s', '--fail', '--retry', '2', '--max-time', '180', '-A', UA, url], { maxBuffer: 128 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
}

function normPeriod(p) {
  const s = String(p);
  const q = /^(\d{4})-?Q([1-4])$/.exec(s);
  if (q) return `${q[1]}-${String((Number(q[2]) - 1) * 3 + 1).padStart(2, '0')}-01`;
  return s;
}

function parseSeriesDoc(json, code) {
  const d = json?.series?.docs?.[0];
  if (!d) throw new Error(`DBnomics series not found: ${code}`);
  if (d.series_code !== code) throw new Error(`DBnomics series code mismatch: ${d.series_code} vs ${code}`);
  const periods = d.period || []; const values = d.value || [];
  if (periods.length !== values.length || !periods.length) throw new Error(`DBnomics length mismatch for ${code}: ${periods.length}/${values.length}`);
  const pts = [];
  for (let i = 0; i < periods.length; i++) {
    const v = values[i];
    if (v === null || v === undefined || !Number.isFinite(Number(v))) continue;
    pts.push([normPeriod(periods[i]), Number(v)]);
  }
  pts.sort((a, b) => a[0].localeCompare(b[0]));
  return { doc: d, points: pts };
}

const defs = [
  {
    id: 'bundesbank-policy-rates', frequency: 'monthly', chartType: 'step-line', group: 'economy',
    titleZh: '欧洲央行关键政策利率（经德国央行统计）：存款便利 / 主要再融资 / 边际贷款，月末（月度，1999–2026）',
    titleEn: 'ECB key policy rates via Deutsche Bundesbank: deposit facility / main refinancing / marginal lending, month-end (monthly, 1999–2026)',
    shortZh: '欧洲央行政策利率（Bundesbank）', shortEn: 'ECB policy rates (Bundesbank)',
    unitZh: '%（年化，月末）', unitEn: '% p.a. (month-end)',
    sourceZh: 'Deutsche Bundesbank — Central bank rates（DSD BBIN1；经 DBnomics BUBA 获取）',
    sourceEn: 'Deutsche Bundesbank — Central bank rates (dataset BBIN1; via DBnomics BUBA)',
    sourceUrl: 'https://www.bundesbank.de/en/statistics',
    methodZh: 'Deutsche Bundesbank 数据集 BBIN1（Central bank rates）月末值：M.D0.ECB.ECBFAC.EUR.ME（存款便利利率）、M.D0.ECB.ECBMIN.EUR.ME（主要再融资操作利率）、M.D0.ECB.ECBREF.EUR.ME（边际贷款便利利率），1999-01–2026-06；经 DBnomics BUBA provider 获取，数值原样保留、未修改、不插值。',
    methodEn: 'Deutsche Bundesbank dataset BBIN1 (Central bank rates), month-end values: M.D0.ECB.ECBFAC.EUR.ME (deposit facility), M.D0.ECB.ECBMIN.EUR.ME (main refinancing operations), M.D0.ECB.ECBREF.EUR.ME (marginal lending facility), 1999-01–2026-06; via DBnomics BUBA provider, values kept as published, unmodified, no interpolation.',
    readZh: ['三大政策利率构成欧元区利率走廊：存款便利是商业银行存款于央行的利率（走廊下限），边际贷款是上限，主要再融资是中间的操作利率。', '可与 OECD 短期/长期利率、CPI 同比和 GDP 环比对照，观察政策周期与通胀、增长的联动（不是预测）。'],
    readEn: ['The three rates form the euro-area corridor: deposit facility (floor), marginal lending facility (ceiling) and main refinancing operations (middle).', 'Pair with OECD short/long rates, CPI YoY and GDP QoQ to study policy cycles against inflation and growth (not a forecast).'],
    limitsZh: ['月末快照不反映月内决议变动；三大利率自 1999 年欧元启动起；存款便利等工具在 2010 年代后角色变化（如负利率时期）；数据来自 Bundesbank 经 DBnomics 镜像，镜像索引日为 2026-07-01、序列止于 2026-06，较官方实时数据可能滞后；按 ESCB 复用政策须注明来源且不得修改统计值。'],
    limitsEn: ['Month-end snapshots do not capture intra-month decisions; series start with the euro in 1999; the role of facilities changed over time (e.g. negative rates); accessed via the DBnomics mirror indexed 2026-07-01 with series ending 2026-06, possibly lagging official real-time data; ESCB reuse policy requires quoting the source and not modifying the statistics.'],
    series: [
      ['deposit-facility', '存款便利利率', 'Deposit facility rate', 'BBIN1', 'M.D0.ECB.ECBFAC.EUR.ME', 'buba-bbin1-deposit.json'],
      ['main-refinancing', '主要再融资操作利率', 'Main refinancing operations rate', 'BBIN1', 'M.D0.ECB.ECBMIN.EUR.ME', 'buba-bbin1-mro.json'],
      ['marginal-lending', '边际贷款便利利率', 'Marginal lending facility rate', 'BBIN1', 'M.D0.ECB.ECBREF.EUR.ME', 'buba-bbin1-mlf.json']
    ]
  },
  {
    id: 'bundesbank-cpi-yoy', frequency: 'monthly', chartType: 'line-area', group: 'economy',
    titleZh: '德国消费者价格同比：CPI 与 HICP（月度，1949–2026）',
    titleEn: 'Germany consumer price inflation YoY: CPI and HICP (monthly, 1949–2026)',
    shortZh: '德国 CPI / HICP 同比', shortEn: 'Germany CPI / HICP YoY',
    unitZh: '%（同比）', unitEn: '% YoY',
    sourceZh: 'Deutsche Bundesbank — Price statistics（DSD BBDP1；经 DBnomics BUBA 获取）',
    sourceEn: 'Deutsche Bundesbank — Price statistics (dataset BBDP1; via DBnomics BUBA)',
    sourceUrl: 'https://www.bundesbank.de/en/statistics',
    methodZh: 'Deutsche Bundesbank 数据集 BBDP1（Price statistics）：M.DE.N.VPI.C.A00000.VGJ.LV（德国 CPI 总体指数同比变化率，1949-06 起）与 M.DE.N.HVPI.C.A00000.VGJ.LV（德国 HICP 调和指数同比变化率，1997-01 起）；月度未季调原值，经 DBnomics BUBA 获取，数值原样保留、未修改、不插值。',
    methodEn: 'Deutsche Bundesbank dataset BBDP1 (Price statistics): M.DE.N.VPI.C.A00000.VGJ.LV (Germany CPI overall index, % change on same month a year earlier, from 1949-06) and M.DE.N.HVPI.C.A00000.VGJ.LV (Germany HICP overall index YoY, from 1997-01); monthly unadjusted original values via DBnomics BUBA, unmodified, no interpolation.',
    readZh: ['CPI 与 HICP 同比是德国通胀的双口径读数：CPI 为国内消费价格口径，HICP 为欧盟统一比较口径（ECB 政策以 HICP 为参考）。', '可与 ECB 政策利率、OECD 失业率、德国实际 GDP 与能源价格对照，观察通胀周期与政策反应。'],
    readEn: ['CPI and HICP YoY give two German inflation reads: CPI is the national consumption-price measure; HICP is the EU-harmonised measure (the ECB’s reference).', 'Pair with ECB policy rates, OECD unemployment, German real GDP and energy prices to track inflation cycles and policy responses.'],
    limitsZh: ['同比受基期效应与能源/食品价格影响；CPI 与 HICP 权重及租金口径不同，水平可有差异；德国统一口径在 1991 年后有统计断点（本序列沿用 Bundesbank 长期链）；数据来自 DBnomics 镜像（索引 2026-07-01，止于 2026-06），可能滞后于官方实时发布。'],
    limitsEn: ['YoY is base-dependent and sensitive to energy/food prices; CPI and HICP weights and shelter treatment differ, so levels can diverge; German series carry a statistical break around reunification in 1991 (long chains as published by Bundesbank); data via DBnomics mirror indexed 2026-07-01 ending 2026-06, possibly lagging official releases.']
    , series: [
      ['cpi-yoy', '德国 CPI 同比（总体指数）', 'Germany CPI YoY (overall index)', 'BBDP1', 'M.DE.N.VPI.C.A00000.VGJ.LV', 'buba-bbdp1-cpi-yoy.json'],
      ['hicp-yoy', '德国 HICP 同比（调和口径）', 'Germany HICP YoY (harmonised)', 'BBDP1', 'M.DE.N.HVPI.C.A00000.VGJ.LV', 'buba-bbdp1-hicp-yoy.json']
    ]
  },
  {
    id: 'bundesbank-real-gdp', frequency: 'quarterly', chartType: 'line-area', group: 'economy',
    titleZh: '德国实际 GDP 链式指数（价格调整，季度，1970–2026）',
    titleEn: 'Germany real GDP chain-linked index (price-adjusted, quarterly, 1970–2026)',
    shortZh: '德国实际 GDP 链式指数', shortEn: 'Germany real GDP chain-linked index',
    unitZh: '指数（链式，价格调整）', unitEn: 'chain-linked index (price-adjusted)',
    sourceZh: 'Deutsche Bundesbank — National Accounts ESA 2010（DSD BBNZ1；经 DBnomics BUBA 获取）',
    sourceEn: 'Deutsche Bundesbank — National Accounts ESA 2010 (dataset BBNZ1; via DBnomics BUBA)',
    sourceUrl: 'https://www.bundesbank.de/en/statistics',
    methodZh: 'Deutsche Bundesbank 数据集 BBNZ1（National Accounts ESA 2010, revision 2024）：Q.DE.N.H.0000.L（Overall economy / GDP；H=Chain-linked index，价格调整，未季调），1970-Q1–2026-Q1；季度观测以季度首日 YYYY-MM-DD 记录；经 DBnomics BUBA 获取，数值原样保留、未修改、不插值、不做季调或年化。',
    methodEn: 'Deutsche Bundesbank dataset BBNZ1 (National Accounts ESA 2010, revision 2024): Q.DE.N.H.0000.L (Overall economy / GDP; chain-linked index, price-adjusted, unadjusted), 1970-Q1–2026-Q1; quarterly observations dated at quarter start YYYY-MM-DD; via DBnomics BUBA, unmodified, no interpolation, no seasonal adjustment or annualisation.',
    readZh: ['链式指数剔除价格变动，反映德国实际产出的长期路径；可与 OECD 实际 GDP 环比增速、工业产出、失业率与出口对照。', '长期序列适合观察 reunification 后东德转型、2008–09 危机、2020 疫情与能源冲击等结构变化。'],
    readEn: ['The chain-linked price-adjusted index tracks Germany’s long-run real output; pair with OECD real GDP QoQ growth, industrial output, unemployment and exports.', 'The long series frames structural episodes such as post-reunification adjustment, the 2008–09 crisis, the 2020 pandemic and energy shocks.'],
    limitsZh: ['未季调季度指数会有明显季节波动，不宜逐季直接比较；链式指数基期与年度重权会改变历史水平；国民账户会随基准修订回溯调整；数据来自 DBnomics 镜像（索引 2026-07-01，止于 2026-Q1），可能滞后于官方发布。'],
    limitsEn: ['The unadjusted quarterly index has strong seasonal patterns and is not meant for naive quarter-by-quarter level comparison; chain-link rescaling and annual re-weighting change historical levels; national accounts are revised with benchmarks; via DBnomics mirror indexed 2026-07-01 ending 2026-Q1, possibly lagging official releases.']
    , series: [
      ['germany', '德国实际 GDP（链式指数）', 'Germany real GDP (chain-linked index)', 'BBNZ1', 'Q.DE.N.H.0000.L', 'buba-bbnz1-gdp.json']
    ]
  },
  {
    id: 'bundesbank-unemployment-rate', frequency: 'monthly', chartType: 'line-area', group: 'economy',
    titleZh: '德国失业率：登记失业率（日历调整）与欧盟标准化口径（月度，1991–2026）',
    titleEn: 'Germany unemployment rate: registered rate (calendar-adjusted) and EU-standardised rate (monthly, 1991–2026)',
    shortZh: '德国失业率（Bundesbank）', shortEn: 'Germany unemployment rate (Bundesbank)',
    unitZh: '%', unitEn: '%',
    sourceZh: 'Deutsche Bundesbank — Labour market Germany（DSD BBDL1；经 DBnomics BUBA 获取）',
    sourceEn: 'Deutsche Bundesbank — Labour market Germany (dataset BBDL1; via DBnomics BUBA)',
    sourceUrl: 'https://www.bundesbank.de/en/statistics',
    methodZh: 'Deutsche Bundesbank 数据集 BBDL1（Labour market – Germany）：M.DE.Y.UNE.UBA000.A0000.A01.D00.0.R00.A（登记失业率，依 Social Code III/II，日历调整，1991-12 起）与 M.DE.N.UNE.UMZ001.A0000.A00.D11.0.R00.A（欧盟标准化失业率，居住地口径，未季调，2007-01 起）；月度值经 DBnomics BUBA 获取，原样保留、未修改、不插值。',
    methodEn: 'Deutsche Bundesbank dataset BBDL1 (Labour market – Germany): M.DE.Y.UNE.UBA000.A0000.A01.D00.0.R00.A (registered unemployment rate under Social Code III/II, calendar-adjusted, from 1991-12) and M.DE.N.UNE.UMZ001.A0000.A00.D11.0.R00.A (EU-standardised unemployment rate, residence concept, unadjusted, from 2007-01); monthly values via DBnomics BUBA, unmodified, no interpolation.',
    readZh: ['登记失业率是德国劳动力市场最及时的国内口径；欧盟标准化（ILO 概念）口径便于与 OECD 失业率做跨国比较。', '可与德国 GDP、CPI、ECB 政策利率对照，观察就业—通胀—政策的周期关系。'],
    readEn: ['The registered unemployment rate is Germany’s most timely national gauge; the EU-standardised (ILO concept) rate allows cross-country comparison with OECD unemployment rates.', 'Pair with German GDP, CPI and ECB policy rates to study employment–inflation–policy cycles.'],
    limitsZh: ['登记口径与 ILO/EU 标准化口径定义不同，水平不可直接比较；登记率受社保改革（Hartz 改革）与政策变化影响；EU 标准化序列为未季调、自 2007 年才有；数据来自 DBnomics 镜像（索引 2026-07-01，止于 2026-06/2026-05），可能滞后于官方发布。'],
    limitsEn: ['Registered and EU-standardised rates use different definitions and levels are not directly comparable; the registered rate is affected by social-code reforms (Hartz) and policy changes; the EU series is unadjusted and starts only in 2007; via DBnomics mirror indexed 2026-07-01 ending 2026-06/2026-05, possibly lagging official releases.']
    , series: [
      ['registered-calendar-adj', '登记失业率（日历调整）', 'Registered unemployment rate (calendar-adjusted)', 'BBDL1', 'M.DE.Y.UNE.UBA000.A0000.A01.D00.0.R00.A', 'buba-bbdl1-registered.json'],
      ['eu-standardised', '欧盟标准化失业率（未季调）', 'EU-standardised unemployment rate (unadjusted)', 'BBDL1', 'M.DE.N.UNE.UMZ001.A0000.A00.D11.0.R00.A', 'buba-bbdl1-eu-standardised.json']
    ]
  }
];

const indicators = [];
for (const d of defs) {
  const series = [];
  for (const [key, nameZh, nameEn, dataset, code, rawName] of d.series) {
    const url = `https://api.db.nomics.world/v22/series/BUBA/${dataset}/${code}?observations=1`;
    console.log('BUBA query', dataset, code);
    const buf = await fetchBuf(url);
    let json;
    try { json = JSON.parse(buf.toString('utf8')); } catch (e) { throw new Error(`BUBA ${code}: JSON parse failed (${buf.length} bytes): ${e.message}`); }
    const { doc, points } = parseSeriesDoc(json, code);
    if (!points.length) throw new Error(`BUBA ${code}: no numeric observations`);
    fs.writeFileSync(path.join(RAW, rawName), buf);
    series.push({ key, nameZh, nameEn, unitZh: d.unitZh, unitEn: d.unitEn, points });
    console.log('  ', code, 'points', points.length, 'first', points[0], 'last', points.at(-1), 'indexedAt', doc.indexed_at);
  }
  const rawBytes = d.series.map(([, , , , , rawName]) => fs.readFileSync(path.join(RAW, rawName)));
  // Combined raw sha256 over the ordered raw response bytes (each individual file also exists for inspection).
  const combined = Buffer.concat(rawBytes);
  indicators.push({
    id: d.id, group: d.group, frequency: d.frequency, chartType: d.chartType,
    titleZh: d.titleZh, titleEn: d.titleEn, shortZh: d.shortZh, shortEn: d.shortEn,
    unitZh: d.unitZh, unitEn: d.unitEn,
    sourceZh: d.sourceZh, sourceEn: d.sourceEn, sourceUrl: d.sourceUrl,
    licenseZh: 'ESCB statistics reuse policy（Deutsche Bundesbank）：ESCB 公开统计可免费复用（含商业用途），但须注明来源（如“Source: Deutsche Bundesbank statistics”），且不得修改统计值及元数据（含元数据）；本站经 DBnomics BUBA 镜像获取并保留原值，同时注明经 DBnomics 获取。',
    licenseEn: 'ESCB statistics reuse policy (Deutsche Bundesbank): publicly available ESCB statistics may be reused free of charge (including commercial use) provided the source is quoted (e.g. “Source: Deutsche Bundesbank statistics”) and the statistics incl. metadata are NOT modified; this site retrieves them via the DBnomics BUBA mirror, keeps values unmodified and notes the DBnomics route.',
    methodZh: d.methodZh, methodEn: d.methodEn,
    readZh: d.readZh, readEn: d.readEn, limitsZh: d.limitsZh, limitsEn: d.limitsEn,
    series, sourceId: 'bundesbank', code: `DBnomics/BUBA/${d.series.map((s) => s[3] + '/' + s[4]).join(' + ')}`,
    rawFile: `data/raw/${DATE}/${d.series[0][5]}`, rawSha256: sha256(rawBytes[0]),
    rawFiles: d.series.map(([, , , , , rawName]) => `data/raw/${DATE}/${rawName}`),
    rawBundleSha256: sha256(combined)
  });
}

const snapPath = path.join(ROOT, 'data', 'snapshots', DATE, 'indicators.json');
const snap = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
const newIds = new Set(indicators.map((x) => x.id));
snap.indicators = [...snap.indicators.filter((x) => !newIds.has(x.id)), ...indicators];
snap.retrievedAt = new Date().toISOString();
if (!/R80 Bundesbank/.test(snap.source || '')) snap.source = `${snap.source}; R80 Deutsche Bundesbank via DBnomics (policy rates, CPI/HICP YoY, real GDP index, unemployment)`;
fs.writeFileSync(snapPath, JSON.stringify(snap, null, 2) + '\n', 'utf8');
console.log(`WROTE ${indicators.length} R80 Bundesbank indicators; snapshot total ${snap.indicators.length}`);