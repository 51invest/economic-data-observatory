// Wave R106 (2027-01-01): further open-source expansion + one existing-source deepening.
// New sources: Statistics Netherlands (CBS) consumer confidence (CC BY 4.0);
//              Swiss National Bank (SNB) key interest rates (non-commercial reuse with attribution).
// Existing source expansion: Eurostat monthly harmonised unemployment rate (une_rt_m) for EU27 + 9 countries.
// 只收录原始公开值；不插值、不做派生。R106 合并写入同日快照 2027-01-01（保留 R105 的 18 项）。
// Run: node scripts/fetch-wave-r106.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2027-01-01';
const RAW = path.join(ROOT, 'data', 'raw', DATE);
fs.mkdirSync(RAW, { recursive: true });
const UA = 'Mozilla/5.0 (51invest Data Observatory; research@51invest.com)';
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const curlFetch = (url) => execFileSync(process.platform === 'win32' ? 'curl.exe' : 'curl', ['-L', '--fail', '-s', '--compressed', '--max-time', '180', '-A', UA, url], { maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
async function fetchBuf(url, tries = 3) {
  let last;
  for (let i = 1; i <= tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: '*/*' }, signal: AbortSignal.timeout(90000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) { last = e; if (i < tries) await sleep(900 * i); }
  }
  try { return curlFetch(url); } catch (e) { throw new Error(`${url}: ${last?.message || e.message}`); }
}
const writeRaw = (name, buf) => { fs.writeFileSync(path.join(RAW, name), buf); return { rawFile: `data/raw/${DATE}/${name}`, rawSha256: sha256(buf) }; };
const base = (o) => ({
  id: o.id, group: o.group, frequency: o.frequency, chartType: o.chartType || 'line-area',
  titleZh: o.titleZh, titleEn: o.titleEn, shortZh: o.shortZh || o.titleZh, shortEn: o.shortEn || o.titleEn,
  unitZh: o.unitZh, unitEn: o.unitEn, sourceZh: o.sourceZh, sourceEn: o.sourceEn, sourceUrl: o.sourceUrl,
  licenseZh: o.licenseZh, licenseEn: o.licenseEn, methodZh: o.methodZh, methodEn: o.methodEn,
  readZh: o.readZh || [o.titleZh], readEn: o.readEn || [o.titleEn], limitsZh: o.limitsZh, limitsEn: o.limitsEn,
  series: o.series, sourceId: o.sourceId, code: o.code, rawFile: o.rawFile, rawSha256: o.rawSha256
});
const pathRound = (a, d = 2) => a.slice().sort((x, y) => String(x[0]).localeCompare(String(y[0]))).map(([k, v]) => [k, Math.round(v * 10 ** d) / 10 ** d]);
const indicators = [];

// ========== 1) Statistics Netherlands (CBS) — consumer confidence (83693NED) ==========
{
  const url = 'https://opendata.cbs.nl/ODataApi/odata/83693NED/TypedDataSet';
  const buf = await fetchBuf(url);
  const rawInfo = writeRaw('cbs-83693NED-consumer-confidence.json', buf);
  const json = JSON.parse(buf.toString('utf8'));
  const rows = json.value || [];
  const mk = (col, key, zh, en) => {
    const pts = rows.filter((r) => r[col] !== null && r[col] !== undefined).map((r) => {
      const m = String(r.Perioden).match(/^(\d{4})MM(\d{2})$/);
      return m ? [`${m[1]}-${m[2]}`, Number(r[col])] : null;
    }).filter(Boolean);
    return { key, nameZh: zh, nameEn: en, unitZh: '平衡值（-100 至 +100）', unitEn: 'balance (-100 to +100)', points: pathRound(pts, 0) };
  };
  indicators.push(base({
    id: 'cbs-consumer-confidence', group: 'economy', frequency: 'monthly', chartType: 'line', sourceId: 'cbs-nl',
    titleZh: '荷兰消费者信心：总体信心、经济景气与购买意愿（1986-04–2026-12，月度）',
    titleEn: 'Netherlands consumer confidence: overall confidence, economic climate and willingness to buy (Apr 1986–Dec 2026, monthly)',
    shortZh: '荷兰消费者信心', shortEn: 'Netherlands consumer confidence',
    unitZh: '平衡值（-100 至 +100）', unitEn: 'balance (-100 to +100)',
    sourceZh: 'Statistics Netherlands (CBS) — Consumentenvertrouwen, economisch klimaat en koopbereidheid; gecorrigeerd (83693NED)',
    sourceEn: 'Statistics Netherlands (CBS) — Consumer confidence, economic climate and willingness to buy; adjusted (83693NED)',
    sourceUrl: 'https://opendata.cbs.nl/ODataApi/odata/83693NED',
    licenseZh: 'CC BY 4.0（CBS 开放数据许可：署名 CBS，须注明是否修改，不得暗示 CBS 认可本站）；原始 JSON 归档并记录 sha256。',
    licenseEn: 'CC BY 4.0 (CBS open data licence: attribute CBS, indicate modifications, do not imply CBS endorsement); raw JSON archived with sha256.',
    methodZh: 'CBS StatLine 表 83693NED 的月度（季节）校正后消费者信心平衡值原始值：总体消费者信心、经济景气、购买意愿三项；保留整数，不插值；周期键 1986MM04 规范化为 1986-04。',
    methodEn: 'Monthly (seasonally) adjusted consumer confidence balance values from CBS StatLine table 83693NED: overall consumer confidence, economic climate and willingness to buy; integers preserved, no interpolation; period keys 1986MM04 normalised to 1986-04.',
    readZh: ['平衡值大于 0 表示乐观者多于悲观者，小于 0 表示悲观者更多；与零售销售、GDP 消费分项和失业率并读，观察家庭部门的预期拐点。'],
    readEn: ['A balance above 0 means optimists outnumber pessimists; below 0 the reverse. Read with retail sales, household consumption and unemployment to spot turning points in household expectations.'],
    limitsZh: ['仅覆盖荷兰；调查口径为（季节）校正后的意见平衡值，不等于实际消费；年度会回溯修订最近两年，个别月份可能调整；2024 年前与之后修订状态不同（见 CBS 表说明）。'],
    limitsEn: ['Netherlands only; survey balance values, not actual spending; annual revisions cover the latest two years; historical vs provisional vintages differ (see CBS table notes).'],
    code: 'CBS StatLine 83693NED', rawFile: rawInfo.rawFile, rawSha256: rawInfo.rawSha256,
    series: [
      mk('Consumentenvertrouwen_1', 'nl_consumer_confidence', '消费者信心（总体）', 'Consumer confidence (overall)'),
      mk('EconomischKlimaat_2', 'nl_economic_climate', '经济景气（经济环境）', 'Economic climate'),
      mk('Koopbereidheid_3', 'nl_willingness_to_buy', '购买意愿', 'Willingness to buy')
    ]
  }));
}

// ========== 2) Swiss National Bank (SNB) — key interest rates cube snboffzisa ==========
{
  const url = 'https://data.snb.ch/api/cube/snboffzisa/data/json/en';
  const buf = await fetchBuf(url);
  const rawInfo = writeRaw('snb-key-interest-rates.json', buf);
  const json = JSON.parse(buf.toString('utf8'));
  const ts = json.timeseries || [];
  const map = [
    ['EPB@SNB.snboffzisa{LZ}', 'snb_policy_rate', '瑞士央行政策利率', 'SNB policy rate'],
    ['EPB@SNB.snboffzisa{UG0}', 'snb_libor_target_lower', '瑞士 3 个月 Libor 目标区间下限', 'SNB 3-month Libor target range — lower limit'],
    ['EPB@SNB.snboffzisa{OG0}', 'snb_libor_target_upper', '瑞士 3 个月 Libor 目标区间上限', 'SNB 3-month Libor target range — upper limit'],
    ['EPB@SNB.snboffzisa{UG1}', 'fed_target_lower', '美国联邦基金目标区间下限', 'US Fed target range — lower limit'],
    ['EPB@SNB.snboffzisa{OG1}', 'fed_target_upper', '美国联邦基金目标区间上限', 'US Fed target range — upper limit'],
    ['EPB@SNB.snboffzisa{H}', 'ecb_main_refinancing', '欧元区 ECB 主要再融资利率', 'Euro area ECB main refinancing rate'],
    ['EPB@SNB.snboffzisa{SRF}', 'ecb_marginal_lending', '欧元区 ECB 边际贷款便利利率', 'Euro area ECB marginal lending facility'],
    ['EPB@SNB.snboffzisa{EF}', 'ecb_deposit_facility', '欧元区 ECB 存款便利利率', 'Euro area ECB deposit facility'],
    ['EPB@SNB.snboffzisa{L0}', 'boe_bank_rate', '英国央行银行利率', 'UK Bank of England bank rate'],
    ['EPB@SNB.snboffzisa{L1}', 'boj_call_rate', '日本央行无担保隔夜拆借利率', 'Japan BoJ uncollateralized overnight call rate']
  ];
  const series = map.map(([mkey, key, zh, en]) => {
    const t = ts.find((x) => x.metadata?.key === mkey);
    if (!t) throw new Error(`SNB series not found: ${mkey}`);
    const pts = (t.values || []).filter((v) => v.value !== null && v.value !== undefined && /^\d{4}-\d{2}$/.test(String(v.date))).map((v) => [v.date, Number(v.value)]);
    return { key, nameZh: zh, nameEn: en, unitZh: '%（年率）', unitEn: '% per annum', points: pathRound(pts, 2) };
  });
  indicators.push(base({
    id: 'snb-key-interest-rates', group: 'market', frequency: 'monthly', chartType: 'line', sourceId: 'snb',
    titleZh: '主要央行政策利率：瑞士、美国、欧元区、英国与日本（2000-01–2026-11，月度，%）',
    titleEn: 'Key central bank policy rates: Switzerland, United States, euro area, United Kingdom and Japan (Jan 2000–Nov 2026, monthly, %)',
    shortZh: '主要央行政策利率', shortEn: 'Key central bank policy rates',
    unitZh: '%（年率）', unitEn: '% per annum',
    sourceZh: 'Swiss National Bank (SNB) — Data portal: Key interest rates (cube snboffzisa)',
    sourceEn: 'Swiss National Bank (SNB) — Data portal: Key interest rates (cube snboffzisa)',
    sourceUrl: 'https://data.snb.ch/en/topics/snb/cube/snboffzisa',
    licenseZh: 'SNB 网站版权与使用条款：非商业用途可保存、翻译、传输或以其他合规方式再利用，须注明来源（SNB）；商业用途须事先取得 SNB 许可；原始 JSON 归档并记录 sha256。本站为非商业免费发布，按非商业边界署名展示，不提供原始批量再分发。',
    licenseEn: 'SNB copyright and terms of use: non-commercial reuse (storage, translation, transmission and other compliant use) is permitted with source attribution to SNB; commercial use requires prior SNB permission; raw JSON archived with sha256. This non-commercial site displays with attribution and does not offer raw bulk redistribution.',
    methodZh: 'SNB 数据立方 snboffzisa（Key interest rates）月度瑞士及主要经济体政策利率原始值，10 条序列；保留 2 位小数，不插值；瑞士政策利率序列自 2019-06 起（此前的 Libor 目标区间序列止于 2019-05，二者不拼接）。',
    methodEn: 'Monthly policy rate values from the SNB data cube snboffzisa (Key interest rates) for Switzerland and major economies, 10 series; 2 decimals, no interpolation; the SNB policy rate series starts in Jun 2019 and the earlier Libor target range ends in May 2019—they are not spliced.',
    readZh: ['把政策利率与实际通胀、失业率和汇率并读，可以比较各大央行的紧缩/宽松周期错位；政策利率是央行工具价格，不等于国债收益率或市场借贷利率。'],
    readEn: ['Read policy rates against inflation, unemployment and exchange rates to compare the timing of central-bank cycles; policy rates are administered prices, not government bond yields or market lending rates.'],
    limitsZh: ['月度频率可能平滑月内多次调整；瑞士政策利率与 Libor 目标区间口径不同且未拼接；Fed 区间上下限、ECB 三类利率分别展示；数据来自 SNB 整理，最终以各央行公告为准。'],
    limitsEn: ['Monthly frequency may smooth intra-month moves; SNB policy rate and Libor target range definitions differ and are not spliced; Fed range bounds and three ECB rates are shown separately; SNB compiles the series, official central-bank announcements prevail.'],
    code: 'SNB cube snboffzisa', rawFile: rawInfo.rawFile, rawSha256: rawInfo.rawSha256,
    series
  }));
}

// ========== 3) Eurostat — monthly harmonised unemployment rate (une_rt_m) ==========
{
  const geos = ['EU27_2020', 'BE', 'DE', 'ES', 'FR', 'IT', 'NL', 'AT', 'PL', 'SE'];
  const url = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/une_rt_m?format=JSON&lang=EN&sex=T&age=TOTAL&unit=PC_ACT&s_adj=SA&' + geos.map((g) => 'geo=' + g).join('&');
  const buf = await fetchBuf(url);
  const rawInfo = writeRaw('eurostat-une_rt_m-monthly-unemployment.json', buf);
  const j = JSON.parse(buf.toString('utf8'));
  const dim = j.dimension;
  const geoNames = { EU27_2020: ['eu27', '欧盟 27 国', 'EU 27'], BE: ['belgium', '比利时', 'Belgium'], DE: ['germany', '德国', 'Germany'], ES: ['spain', '西班牙', 'Spain'], FR: ['france', '法国', 'France'], IT: ['italy', '意大利', 'Italy'], NL: ['netherlands', '荷兰', 'Netherlands'], AT: ['austria', '奥地利', 'Austria'], PL: ['poland', '波兰', 'Poland'], SE: ['sweden', '瑞典', 'Sweden'] };
  const times = Object.keys(dim.time.category.index);
  const gIdx = dim.geo.category.index;
  const tCount = j.size[j.size.length - 1];
  const series = geos.map((g) => {
    const gi = gIdx[g];
    const [key, zh, en] = geoNames[g];
    const pts = [];
    for (let ti = 0; ti < tCount; ti++) {
      const v = j.value[gi * tCount + ti];
      if (v !== undefined && v !== null) pts.push([times[ti], Number(v)]);
    }
    return { key, nameZh: zh, nameEn: en, unitZh: '%（季调失业率，15–74 岁）', unitEn: '% (SA unemployment rate, ages 15–74)', points: pathRound(pts, 1) };
  });
  indicators.push(base({
    id: 'eurostat-unemployment-rate-monthly', group: 'economy', frequency: 'monthly', chartType: 'line', sourceId: 'eurostat',
    titleZh: '欧元区与主要成员国月度失业率（季调，15–74 岁，%）：欧盟 27 国、德、法、意、西、荷、比、奥、波、瑞典',
    titleEn: 'Monthly unemployment rate (SA, ages 15–74, %): EU27, Germany, France, Italy, Spain, Netherlands, Belgium, Austria, Poland, Sweden',
    shortZh: '欧洲月度失业率', shortEn: 'Europe monthly unemployment',
    unitZh: '%（季调失业率）', unitEn: '% (SA unemployment rate)',
    sourceZh: 'Eurostat — Unemployment by sex and age, monthly data (une_rt_m; SA; total; 15–74; % of labour force)',
    sourceEn: 'Eurostat — Unemployment by sex and age, monthly data (une_rt_m; SA; total; 15–74; % of labour force)',
    sourceUrl: 'https://ec.europa.eu/eurostat/databrowser/view/une_rt_m/default/table',
    licenseZh: 'Eurostat 开放数据：欧盟委员会再利用政策允许免费复制、分发与改编（须署名 Eurostat，注明修改）；原始 JSON 归档并记录 sha256。',
    licenseEn: 'Eurostat open data: European Commission reuse policy permits free copying, distribution and adaptation with attribution to Eurostat and a modification notice; raw JSON archived with sha256.',
    methodZh: 'Eurostat une_rt_m 数据集月度季调失业率原始值：sex=Total、age=15–74、unit=劳动人口百分比、s_adj=SA；10 个地理单元（EU27_2020 + 9 国）；保留 1 位小数，不插值；缺失月份不补。',
    methodEn: 'Monthly seasonally adjusted unemployment rate from Eurostat une_rt_m: sex=Total, age=15–74, unit=% of labour force, s_adj=SA; 10 geographies (EU27_2020 + 9 countries); 1 decimal, no interpolation; missing months not filled.',
    readZh: ['月度失业率是观察欧洲劳动力市场拐点的高频指标；与 GDP、工资、职位空缺和青年失业率并读，区分周期性与结构性失业。'],
    readEn: ['Monthly unemployment is a high-frequency gauge of European labour-market turning points; read with GDP, wages, vacancies and youth unemployment to distinguish cyclical from structural joblessness.'],
    limitsZh: ['各国序列起始年份不同（欧盟 27 国自 2000-01；法国、意大利、瑞典、荷兰自 1983-01；德国自 1991-01；部分国家最新月为 2026-10/11）；季调方法由 Eurostat 统一但月度数据会修订；跨国失业率可比性受统计口径与国家政策影响。'],
    limitsEn: ['Start years differ (EU27 from Jan 2000; France/Italy/Sweden/Netherlands from Jan 1983; Germany from Jan 1991; latest months differ across countries, mostly Oct/Nov 2026); Eurostat harmonises SA but monthly estimates are revised; cross-country comparability still depends on definitions and policies.'],
    code: 'Eurostat une_rt_m', rawFile: rawInfo.rawFile, rawSha256: rawInfo.rawSha256,
    series
  }));
}

// ---------- merge into same-day snapshot (idempotent) ----------
const snapPath = path.join(ROOT, 'data', 'snapshots', DATE, 'indicators.json');
const prev = fs.existsSync(snapPath) ? JSON.parse(fs.readFileSync(snapPath, 'utf8')) : { schemaVersion: 1, snapshotId: DATE, retrievedAt: null, source: '', indicators: [] };
const prevList = (prev.indicators || []).filter((x) => !indicators.some((n) => n.id === x.id));
const merged = { ...prev, schemaVersion: prev.schemaVersion || 1, snapshotId: DATE, retrievedAt: new Date().toISOString(), indicators: [...prevList, ...indicators] };
fs.mkdirSync(path.dirname(snapPath), { recursive: true });
fs.writeFileSync(snapPath, JSON.stringify(merged, null, 2) + '\n');
console.log(`R106 merged ${indicators.length} new indicators into ${path.relative(ROOT, snapPath)}; snapshot total ${merged.indicators.length}`);
for (const ind of indicators) console.log(' -', ind.id, ind.sourceId, ind.frequency, ind.series.length, 'series', ind.series.reduce((n, s) => n + s.points.length, 0), 'points', ind.series.map((s) => `${s.key}:${s.points[0]?.[0]}..${s.points[s.points.length - 1]?.[0]}`).join(' '));
