// Wave D1 (2026-12-30): high-confidence, no-login/open-license sources.
// Fetches raw files, builds snapshot 2026-12-30. Run: node scripts/fetch-wave-d1.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2026-12-30';
const RAW = path.join(ROOT, 'data', 'raw', DATE);
fs.mkdirSync(RAW, { recursive: true });
const UA = { 'User-Agent': '51invest Data Observatory research@51invest.com' };
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const writeRaw = (name, buf) => { fs.writeFileSync(path.join(RAW, name), buf); return { rawFile: `data/raw/${DATE}/${name}`, rawSha256: sha256(buf) }; };
const fetchBuf = async (url, tries = 3) => {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) { last = e; await new Promise((res) => setTimeout(res, 1200 * (i + 1))); }
  }
  throw new Error(`${url}: ${last?.message}`);
};
function parseCSV(text) {
  const rows = []; let row = [], cur = '', q = false;
  const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"' && s[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(cur); cur = '';
      if (row.some((x) => x !== '')) rows.push(row);
      row = [];
    } else cur += ch;
  }
  if (cur !== '' || row.length) { row.push(cur); if (row.some((x) => x !== '')) rows.push(row); }
  return rows;
}
const num = (x) => { const v = Number(String(x ?? '').replace(/,/g, '')); return Number.isFinite(v) ? v : null; };
const round = (v, d = 3) => v == null ? null : Math.round(v * 10 ** d) / 10 ** d;
const isoDate = (y, m, d) => `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const sortPoints = (pts) => pts.sort((a, b) => String(a[0]).localeCompare(String(b[0])));
const base = (o) => ({
  id: o.id,
  group: o.group, frequency: o.frequency, chartType: o.chartType || 'line-area',
  titleZh: o.titleZh, titleEn: o.titleEn, shortZh: o.shortZh || o.titleZh, shortEn: o.shortEn || o.titleEn,
  unitZh: o.unitZh, unitEn: o.unitEn,
  sourceZh: o.sourceZh, sourceEn: o.sourceEn, sourceUrl: o.sourceUrl,
  licenseZh: o.licenseZh, licenseEn: o.licenseEn,
  methodZh: o.methodZh, methodEn: o.methodEn, readZh: o.readZh || [o.titleZh], readEn: o.readEn || [o.titleEn],
  limitsZh: o.limitsZh, limitsEn: o.limitsEn,
  series: o.series, sourceId: o.sourceId, code: o.code, rawFile: o.rawFile, rawSha256: o.rawSha256
});
const indicators = [];

// 1) Indeed Hiring Lab — Wage Tracker (CC BY 4.0)
const indeedCountryBuf = await fetchBuf('https://cdn.jsdelivr.net/gh/hiring-lab/indeed-wage-tracker@main/posted-wage-growth-by-country.csv');
const indeedSectorBuf = await fetchBuf('https://cdn.jsdelivr.net/gh/hiring-lab/indeed-wage-tracker@main/posted-wage-growth-by-sector.csv');
const indeedLicense = await fetchBuf('https://cdn.jsdelivr.net/gh/hiring-lab/indeed-wage-tracker@main/LICENSE');
writeRaw('indeed-LICENSE.txt', indeedLicense);
const rc = parseCSV(indeedCountryBuf.toString('utf8')); const hc = rc[0];
const ic = { job: hc.indexOf('jobcountry'), country: hc.indexOf('country'), month: hc.indexOf('month'), n: hc.indexOf('n_obs'), yoy: hc.indexOf('posted_wage_growth_yoy') };
const countryMap = { US: ['usa', '美国', 'United States'], GB: ['gbr', '英国', 'United Kingdom'], CA: ['can', '加拿大', 'Canada'], FR: ['fra', '法国', 'France'], DE: ['deu', '德国', 'Germany'], IE: ['irl', '爱尔兰', 'Ireland'], IT: ['ita', '意大利', 'Italy'], NL: ['nld', '荷兰', 'Netherlands'], ES: ['esp', '西班牙', 'Spain'], JP: ['jpn', '日本', 'Japan'] };
const months = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
const parseMonth = (m) => { const [mon, yy] = String(m || '').split('-'); if (!months[mon] || !/^\d{2}$/.test(yy)) return null; return `20${yy}-${String(months[mon]).padStart(2, '0')}`; };
const countrySeries = new Map();
for (const row of rc.slice(1)) {
  const code = row[ic.job]; const date = parseMonth(row[ic.month]); const v = num(row[ic.yoy]);
  if (!countryMap[code] || !date || v == null) continue;
  const m = countryMap[code]; if (!countrySeries.has(code)) countrySeries.set(code, { key: m[0], nameZh: m[1], nameEn: m[2], unitZh: '%', unitEn: '%', points: [] });
  countrySeries.get(code).points.push([date, round(v * 100, 3)]);
}
for (const s of countrySeries.values()) sortPoints(s.points);
const indeedCountryRaw = writeRaw('indeed-wage-growth-by-country.csv', indeedCountryBuf);
indicators.push(base({
  id: 'indeed-wage-growth-country', group: 'economy', frequency: 'monthly', chartType: 'line-area',
  titleZh: 'Indeed 招聘广告工资同比增速（10 国）', titleEn: 'Indeed posted wage growth YoY (10 countries)',
  unitZh: '%', unitEn: '%', sourceId: 'indeed', code: 'posted-wage-growth-by-country',
  sourceZh: 'Indeed Hiring Lab — Indeed Wage Tracker（招聘广告工资，月度，CC BY 4.0）', sourceEn: 'Indeed Hiring Lab — Indeed Wage Tracker (posted wages, monthly, CC BY 4.0)',
  sourceUrl: 'https://github.com/hiring-lab/indeed-wage-tracker', licenseZh: 'CC BY 4.0（署名 Indeed Hiring Lab）', licenseEn: 'CC BY 4.0 (attribution Indeed Hiring Lab)',
  methodZh: 'Indeed Hiring Lab 按职位名称控制后计算招聘广告工资中位数的同比变化；本页取各国原始 yoy 小数×100 转为百分比，空值不插值。', methodEn: 'Indeed Hiring Lab median posted-wage growth controlling for job titles; yoy decimal multiplied by 100 to percent; nulls dropped, no interpolation.',
  readZh: ['招聘广告工资 vs 实际 CPI/时薪的差异，可作为工资—通胀黏性的高频线索。'], readEn: ['Posted wage growth vs CPI/payroll wages as a high-frequency wage-pressure clue.'],
  limitsZh: ['Indeed 平台招聘广告不等于全体就业；10 国覆盖不完整，历史自 2019 起；职位组合变化与平台样本偏差需谨慎。'], limitsEn: ['Indeed job postings are not total employment; 10-country coverage from 2019; composition and platform bias.'],
  series: [...countrySeries.values()], ...indeedCountryRaw
}));
const rs = parseCSV(indeedSectorBuf.toString('utf8')); const hs = rs[0];
const is = { job: hs.indexOf('jobcountry'), sector: hs.indexOf('sector'), month: hs.indexOf('month'), yoy: hs.indexOf('posted_wage_growth_yoy') };
const sectorSeries = new Map();
for (const row of rs.slice(1)) {
  if (row[is.job] !== 'US') continue;
  const sec = row[is.sector]; const date = parseMonth(row[is.month]); const v = num(row[is.yoy]);
  if (!sec || !date || v == null) continue;
  const key = sec.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!sectorSeries.has(sec)) sectorSeries.set(sec, { key, nameZh: sec, nameEn: sec, unitZh: '%', unitEn: '%', points: [] });
  sectorSeries.get(sec).points.push([date, round(v * 100, 3)]);
}
for (const s of sectorSeries.values()) sortPoints(s.points);
const indeedSectorRaw = writeRaw('indeed-wage-growth-by-sector.csv', indeedSectorBuf);
indicators.push(base({
  id: 'indeed-wage-growth-sector', group: 'economy', frequency: 'monthly', chartType: 'line-area',
  titleZh: 'Indeed 招聘广告工资同比增速（美国分行业）', titleEn: 'Indeed posted wage growth YoY by sector (US)',
  unitZh: '%', unitEn: '%', sourceId: 'indeed', code: 'posted-wage-growth-by-sector',
  sourceZh: 'Indeed Hiring Lab — Indeed Wage Tracker（美国分行业招聘广告工资，月度，CC BY 4.0）', sourceEn: 'Indeed Hiring Lab — Indeed Wage Tracker (US sector posted wages, monthly, CC BY 4.0)',
  sourceUrl: 'https://github.com/hiring-lab/indeed-wage-tracker', licenseZh: 'CC BY 4.0（署名 Indeed Hiring Lab）', licenseEn: 'CC BY 4.0 (attribution Indeed Hiring Lab)',
  methodZh: 'Indeed Hiring Lab 美国分行业招聘广告工资同比变化；本页取原始 yoy 小数×100 转为百分比，空值不插值。', methodEn: 'Indeed Hiring Lab US sector posted-wage growth; raw yoy decimal multiplied by 100; nulls dropped.',
  readZh: ['比较不同行业招聘工资涨幅，可观察哪些行业先涨薪、哪些滞后。'], readEn: ['Compare sector posted-wage growth to see which industries lead or lag.'],
  limitsZh: ['行业分类为 Indeed 招聘广告口径，不等于官方行业平均工资；样本量 n_obs 随行业变化。'], limitsEn: ['Indeed posting-based sector definitions, not official average wages; sample size varies by sector.'],
  series: [...sectorSeries.values()], ...indeedSectorRaw
}));
console.log('Indeed country series', countrySeries.size, 'sector series', sectorSeries.size);

// 2) TSA checkpoint travel numbers (US government work)
const tsaBuf = await fetchBuf('https://www.tsa.gov/travel/passenger-volumes');
const tsaHtml = tsaBuf.toString('utf8');
const tsaRows = [...tsaHtml.matchAll(/<tr><td[^>]*>([^<]+)<\/td><td[^>]*>([^<]+)<\/td><\/tr>/g)]
  .map((m) => [m[1].trim(), num(m[2])]).filter(([d, v]) => /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(d) && v != null);
const tsaPts = tsaRows.map(([d, v]) => { const [m, day, y] = d.split('/').map(Number); return [isoDate(y, m, day), v]; });
sortPoints(tsaPts);
const tsaRaw = writeRaw('tsa-passenger-volumes.html', tsaBuf);
indicators.push(base({
  id: 'tsa-checkpoint-travelers', group: 'daily', frequency: 'daily', chartType: 'line-area',
  titleZh: 'TSA 机场安全检查旅客人次（每日）', titleEn: 'TSA airport checkpoint travelers (daily)',
  unitZh: '人次', unitEn: 'passengers', sourceId: 'tsa', code: 'passenger-volumes',
  sourceZh: 'U.S. Transportation Security Administration — Passenger Volumes', sourceEn: 'U.S. Transportation Security Administration — Passenger Volumes',
  sourceUrl: 'https://www.tsa.gov/travel/passenger-volumes', licenseZh: '美国政府作品（公有领域）', licenseEn: 'U.S. government work (public domain)',
  methodZh: 'TSA 官网每日安检旅客人次页面直接解析；本页保留页面中的日度原始计数，不插值。', methodEn: 'Parsed daily checkpoint passenger counts from TSA page; raw daily counts, no interpolation.',
  readZh: ['航空出行高频代理；节假日、疫情与天气冲击会显著改变读数。'], readEn: ['High-frequency air-travel proxy; holidays, pandemics and weather shocks matter.'],
  limitsZh: ['仅覆盖 TSA 页面所列日期范围（当前页面为 2026 年）；不等于全部航空旅客或铁路/自驾出行。'], limitsEn: ['Only dates listed on the TSA page (currently 2026); not all air or ground travel.'],
  series: [{ key: 'tsa', nameZh: 'TSA 安检旅客人次', nameEn: 'TSA checkpoint travelers', unitZh: '人次', unitEn: 'passengers', points: tsaPts }], ...tsaRaw
}));
console.log('TSA points', tsaPts.length);

// 3) Opportunity Insights Economic Tracker (free use with attribution; cite paper + tracker + data providers)
const empBuf = await fetchBuf('https://cdn.jsdelivr.net/gh/OpportunityInsights/EconomicTracker@main/data/Employment%20-%20National%20-%20Weekly.csv');
const postBuf = await fetchBuf('https://cdn.jsdelivr.net/gh/OpportunityInsights/EconomicTracker@main/data/Job%20Postings%20-%20National%20-%20Weekly.csv');
const spendBuf = await fetchBuf('https://cdn.jsdelivr.net/gh/OpportunityInsights/EconomicTracker@main/data/Affinity%20-%20National%20-%20Monthly.csv');
const oppRaw1 = writeRaw('oppins-employment-national-weekly.csv', empBuf);
const oppRaw2 = writeRaw('oppins-job-postings-national-weekly.csv', postBuf);
const oppRaw3 = writeRaw('oppins-affinity-national-monthly.csv', spendBuf);
const parseWeekly = (buf, cols) => {
  const rows = parseCSV(buf.toString('utf8')); const h = rows[0];
  const idx = { y: h.indexOf('year'), m: h.indexOf('month'), d: h.indexOf('day_endofweek'), ...Object.fromEntries(cols.map((c) => [c, h.indexOf(c)])) };
  const series = cols.map((c) => ({ c, points: [] }));
  for (const row of rows.slice(1)) {
    const y = Number(row[idx.y]), m = Number(row[idx.m]), d = Number(row[idx.d]); if (!y || !m || !d) continue;
    const date = isoDate(y, m, d);
    for (const s of series) { const v = num(row[idx[s.c]]); if (v != null) s.points.push([date, round(v * 100, 3)]); }
  }
  for (const s of series) sortPoints(s.points);
  return series;
};
const empSeries = parseWeekly(empBuf, ['emp_s', 'emp_wage_q1_s']);
const postSeries = parseWeekly(postBuf, ['bg_posts', 'bg_posts_ss70']);
const spendRows = parseCSV(spendBuf.toString('utf8')); const hs2 = spendRows[0];
const ss = { y: hs2.indexOf('year'), m: hs2.indexOf('month'), d: hs2.indexOf('day_endofmonth'), all: hs2.indexOf('spend_all'), q1: hs2.indexOf('spend_all_q1') };
const spendAll = [], spendQ1 = [];
for (const row of spendRows.slice(1)) {
  const y = Number(row[ss.y]), m = Number(row[ss.m]), d = Number(row[ss.d]); if (!y || !m || !d) continue;
  const date = isoDate(y, m, d); const a = num(row[ss.all]), q = num(row[ss.q1]);
  if (a != null) spendAll.push([date, round(a * 100, 3)]); if (q != null) spendQ1.push([date, round(q * 100, 3)]);
}
sortPoints(spendAll); sortPoints(spendQ1);
indicators.push(base({
  id: 'oppins-employment-us', group: 'society', frequency: 'weekly', chartType: 'line-area',
  titleZh: 'Opportunity Insights 美国就业水平（周度）', titleEn: 'Opportunity Insights US employment level (weekly)',
  unitZh: '%（相对基期变化）', unitEn: '% vs baseline week', sourceId: 'oppins', code: 'Employment - National - Weekly',
  sourceZh: 'Opportunity Insights Economic Tracker / Paychex（经季调，免费使用须署名并引用论文与 tracker）', sourceEn: 'Opportunity Insights Economic Tracker / Paychex (seasonally adjusted; free use with attribution/citation)',
  sourceUrl: 'https://tracktherecovery.org/', licenseZh: 'Opportunity Insights 免费使用条款：列出数据提供方并引用论文与 tracktherecovery.org', licenseEn: 'Opportunity Insights free-use terms: list data providers and cite paper + tracktherecovery.org',
  methodZh: 'Paychex 小企业薪资样本的就业水平，季调，相对截至 2023-01-07 一周的变化；本页取原始小数×100 转为百分比。', methodEn: 'Paychex payroll-sample employment level, seasonally adjusted, relative to week ending 2023-01-07; raw decimal ×100 to percent.',
  readZh: ['小企业就业相对基期变化，适合与官方非农/失业率做高频对照。'], readEn: ['Small-business employment relative to baseline; compare with official payrolls/unemployment.'],
  limitsZh: ['样本为 Paychex 小企业客户，不等于全美就业；相对基期变化不是绝对就业人数。'], limitsEn: ['Paychex small-business sample, not total US employment; relative change, not absolute jobs.'],
  series: [
    { key: 'all', nameZh: '全部劳动者（季调）', nameEn: 'All workers (SA)', unitZh: '%', unitEn: '%', points: empSeries[0].points },
    { key: 'wage-q1', nameZh: '最低工资四分位（季调）', nameEn: 'Bottom wage quartile (SA)', unitZh: '%', unitEn: '%', points: empSeries[1].points }
  ], ...oppRaw1
}));
indicators.push(base({
  id: 'oppins-job-postings-us', group: 'economy', frequency: 'weekly', chartType: 'line-area',
  titleZh: 'Opportunity Insights 美国新职位发布水平（周度）', titleEn: 'Opportunity Insights US new job postings level (weekly)',
  unitZh: '%（相对2020年1月）', unitEn: '% vs Jan 2020', sourceId: 'oppins', code: 'Job Postings - National - Weekly',
  sourceZh: 'Opportunity Insights Economic Tracker / Lightcast（免费使用须署名并引用论文与 tracker）', sourceEn: 'Opportunity Insights Economic Tracker / Lightcast (free use with attribution/citation)',
  sourceUrl: 'https://tracktherecovery.org/', licenseZh: 'Opportunity Insights 免费使用条款：列出数据提供方并引用论文与 tracktherecovery.org', licenseEn: 'Opportunity Insights free-use terms: list data providers and cite paper + tracktherecovery.org',
  methodZh: 'Lightcast 新职位发布相对 2020-01-04 至 2020-01-31 基线的变化；本页取原始小数×100 转为百分比。', methodEn: 'Lightcast new job postings relative to Jan 4–31, 2020 baseline; raw decimal ×100 to percent.',
  readZh: ['新职位发布可领先于失业率变化，也可与 Indeed 招聘工资互相参照。'], readEn: ['New postings may lead unemployment and complement Indeed posted wages.'],
  limitsZh: ['Lightcast 招聘广告口径，不等于实际招聘人数；休闲住宿行业 b_gposts_ss70 为子集。'], limitsEn: ['Lightcast posting-based measure, not actual hires; leisure/hospitality is a subsector.'],
  series: [
    { key: 'all', nameZh: '全部新职位发布', nameEn: 'All new job postings', unitZh: '%', unitEn: '%', points: postSeries[0].points },
    { key: 'leisure-hospitality', nameZh: '休闲与住宿业', nameEn: 'Leisure & hospitality', unitZh: '%', unitEn: '%', points: postSeries[1].points }
  ], ...oppRaw2
}));
indicators.push(base({
  id: 'oppins-consumer-spending-us', group: 'daily', frequency: 'monthly', chartType: 'line-area',
  titleZh: 'Opportunity Insights 美国刷卡消费水平（月度）', titleEn: 'Opportunity Insights US card spending level (monthly)',
  unitZh: '%（相对2020年1月）', unitEn: '% vs Jan 2020', sourceId: 'oppins', code: 'Affinity - National - Monthly',
  sourceZh: 'Opportunity Insights Economic Tracker / Affinity Solutions（免费使用须署名并引用论文与 tracker）', sourceEn: 'Opportunity Insights Economic Tracker / Affinity Solutions (free use with attribution/citation)',
  sourceUrl: 'https://tracktherecovery.org/', licenseZh: 'Opportunity Insights 免费使用条款：列出数据提供方并引用论文与 tracktherecovery.org', licenseEn: 'Opportunity Insights free-use terms: list data providers and cite paper + tracktherecovery.org',
  methodZh: 'Affinity Solutions 刷卡消费（全部商户类别），相对 2020 年 1 月基线的变化；本页取原始小数×100 转为百分比。', methodEn: 'Affinity Solutions card spending (all MCCs) relative to Jan 2020 baseline; raw decimal ×100 to percent.',
  readZh: ['按收入四分位拆分，观察消费复苏是否均衡。'], readEn: ['Compare all spending with bottom-income-quartile ZIP spending.'],
  limitsZh: ['Affinity 银行卡样本不等于社会零售总额；按 ZIP 收入中位数分组，存在覆盖与抽样偏差。'], limitsEn: ['Affinity card panel is not total retail sales; ZIP median-income grouping has coverage bias.'],
  series: [
    { key: 'all', nameZh: '全部消费', nameEn: 'All spending', unitZh: '%', unitEn: '%', points: spendAll },
    { key: 'q1', nameZh: '收入最低四分位', nameEn: 'Lowest income quartile', unitZh: '%', unitEn: '%', points: spendQ1 }
  ], ...oppRaw3
}));
console.log('Oppins series points', empSeries.map(s => s.points.length), postSeries.map(s => s.points.length), spendAll.length, spendQ1.length);

// 4) U.S. Treasury Fiscal Data — Debt to the Penny (public domain)
const treasBuf = await fetchBuf('https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny?sort=record_date&page[size]=10000');
const treasJson = JSON.parse(treasBuf.toString('utf8'));
const totalPts = [], publicPts = [], intraPts = [];
for (const row of treasJson.data || []) {
  const date = row.record_date; if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
  const t = num(row.tot_pub_debt_out_amt), p = num(row.debt_held_public_amt), i = num(row.intragov_hold_amt);
  if (t != null) totalPts.push([date, round(t / 1e9, 2)]);
  if (p != null) publicPts.push([date, round(p / 1e9, 2)]);
  if (i != null) intraPts.push([date, round(i / 1e9, 2)]);
}
sortPoints(totalPts); sortPoints(publicPts); sortPoints(intraPts);
const treasRaw = writeRaw('treasury-debt-to-penny.json', treasBuf);
indicators.push(base({
  id: 'us-federal-debt-outstanding', group: 'economy', frequency: 'daily', chartType: 'line-area',
  titleZh: '美国联邦政府未偿债务总额（日度）', titleEn: 'US federal government total public debt outstanding (daily)',
  unitZh: '十亿美元', unitEn: 'USD billion', sourceId: 'treasury', code: 'debt_to_penny',
  sourceZh: 'U.S. Department of the Treasury — Fiscal Data, Debt to the Penny', sourceEn: 'U.S. Department of the Treasury — Fiscal Data, Debt to the Penny',
  sourceUrl: 'https://fiscaldata.treasury.gov/datasets/debt-to-the-penny/', licenseZh: '美国政府作品（公有领域）', licenseEn: 'U.S. government work (public domain)',
  methodZh: 'Treasury Fiscal Data API 日度 Debt to the Penny；原始美元÷1e9 转为十亿美元，保留总额/公众持有/政府内部持有三条序列。', methodEn: 'Treasury Fiscal Data API daily Debt to the Penny; raw USD divided by 1e9 to billion; total/public/intragovernmental series.',
  readZh: ['观察联邦债务存量、公众持有与政府内部持有结构的变化。'], readEn: ['Track total debt, publicly held debt and intragovernmental holdings.'],
  limitsZh: ['债务存量受财政收支、债务上限与统计口径影响；不是债务占 GDP 比率。'], limitsEn: ['Debt stock is affected by fiscal flows, debt limit and accounting definitions; not debt/GDP.'],
  series: [
    { key: 'total', nameZh: '未偿债务总额', nameEn: 'Total public debt outstanding', unitZh: '十亿美元', unitEn: 'USD bn', points: totalPts },
    { key: 'public', nameZh: '公众持有', nameEn: 'Debt held by the public', unitZh: '十亿美元', unitEn: 'USD bn', points: publicPts },
    { key: 'intragov', nameZh: '政府内部持有', nameEn: 'Intragovernmental holdings', unitZh: '十亿美元', unitEn: 'USD bn', points: intraPts }
  ], ...treasRaw
}));
console.log('Treasury points', totalPts.length, publicPts.length, intraPts.length);

// 5) Open-Meteo historical archive — annual city precipitation & hot days (Open-Meteo CC BY 4.0)
const cities = [
  { key: 'shanghai', zh: '上海', en: 'Shanghai', lat: 31.23, lon: 121.47 },
  { key: 'new-york', zh: '纽约', en: 'New York', lat: 40.71, lon: -74.01 },
  { key: 'london', zh: '伦敦', en: 'London', lat: 51.51, lon: -0.13 },
  { key: 'tokyo', zh: '东京', en: 'Tokyo', lat: 35.68, lon: 139.69 }
];
const omRaw = [];
const precipSeries = cities.map((c) => ({ key: c.key, nameZh: c.zh, nameEn: c.en, unitZh: '毫米', unitEn: 'mm', points: [] }));
const hotSeries = cities.map((c) => ({ key: c.key, nameZh: c.zh, nameEn: c.en, unitZh: '天', unitEn: 'days', points: [] }));
for (let ci = 0; ci < cities.length; ci++) {
  const c = cities[ci];
  const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${c.lat}&longitude=${c.lon}&start_date=1981-01-01&end_date=2025-12-31&daily=temperature_2m_max,precipitation_sum&timezone=UTC`;
  const cacheFile = path.join(RAW, `openmeteo-${c.key}-daily-1981-2025.json`);
  let j;
  if (fs.existsSync(cacheFile)) { j = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); }
  else {
    let buf = null, lastErr = null;
    for (let k = 0; k < 5 && !buf; k++) {
      try {
        const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(60000) });
        if (r.status === 429) { console.log('open-meteo 429 wait', c.key); await new Promise((res) => setTimeout(res, 20000)); continue; }
        if (!r.ok) throw new Error('HTTP ' + r.status);
        buf = Buffer.from(await r.arrayBuffer());
      } catch (e) { lastErr = e; await new Promise((res) => setTimeout(res, 8000)); }
    }
    if (!buf) throw new Error(`open-meteo ${c.key}: ${lastErr?.message || 'failed'}`);
    fs.writeFileSync(cacheFile, buf);
    j = JSON.parse(buf.toString('utf8'));
    if (ci < cities.length - 1) await new Promise((res) => setTimeout(res, 15000));
  }
  omRaw.push({ city: c.key, url, response: j });
  const times = j.daily?.time || [], tmax = j.daily?.temperature_2m_max || [], pr = j.daily?.precipitation_sum || [];
  const byYear = new Map();
  for (let i = 0; i < times.length; i++) {
    const y = times[i].slice(0, 4); if (!byYear.has(y)) byYear.set(y, { precip: 0, precipDays: 0, hot: 0, tempDays: 0 });
    const o = byYear.get(y);
    if (pr[i] != null) { o.precip += Number(pr[i]); o.precipDays++; }
    if (tmax[i] != null) { o.tempDays++; if (Number(tmax[i]) >= 30) o.hot++; }
  }
  const ps = precipSeries.find((s) => s.key === c.key), hs3 = hotSeries.find((s) => s.key === c.key);
  for (const [y, o] of [...byYear.entries()].sort()) {
    if (o.precipDays >= 350) ps.points.push([y, round(o.precip, 1)]);
    if (o.tempDays >= 350) hs3.points.push([y, o.hot]);
  }
}
const omBuf = Buffer.from(JSON.stringify(omRaw));
const omRawInfo = writeRaw('openmeteo-cities-daily-1981-2025.json', omBuf);
indicators.push(base({
  id: 'openmeteo-city-precipitation', group: 'environment', frequency: 'annual', chartType: 'line-area',
  titleZh: '城市年降水量（上海/纽约/伦敦/东京）', titleEn: 'Annual city precipitation (Shanghai/New York/London/Tokyo)',
  unitZh: '毫米', unitEn: 'mm', sourceId: 'openmeteo', code: 'archive-daily-precipitation',
  sourceZh: 'Open-Meteo Historical Weather API（ERA5 再分析；CC BY 4.0）', sourceEn: 'Open-Meteo Historical Weather API (ERA5 reanalysis; CC BY 4.0)',
  sourceUrl: 'https://open-meteo.com/en/docs/historical-weather-api', licenseZh: 'CC BY 4.0（署名 Open-Meteo 与 ERA5/Copernicus）', licenseEn: 'CC BY 4.0 (attribution Open-Meteo and ERA5/Copernicus)',
  methodZh: 'Open-Meteo Archive API 日度降水按日历年求和；仅保留有效观测≥350 天的年份；城市坐标取市中心近似点。', methodEn: 'Open-Meteo Archive daily precipitation summed by calendar year; years with >=350 valid days; city-centre approximations.',
  readZh: ['把城市降水与粮食价格、电价、人口或经济指标并置，观察气候波动。'], readEn: ['Place city rainfall alongside food prices, electricity, population or output.'],
  limitsZh: ['再分析网格点数据，不是城市气象站实测；城市坐标与网格分辨率会带来误差；年度总量受极端降水影响。'], limitsEn: ['Reanalysis grid data, not station observations; city-centre/grid resolution error; annual totals sensitive to extremes.'],
  series: precipSeries, ...omRawInfo
}));
indicators.push(base({
  id: 'openmeteo-city-hot-days', group: 'environment', frequency: 'annual', chartType: 'line-area',
  titleZh: '城市高温日数（日最高温≥30°C，上海/纽约/伦敦/东京）', titleEn: 'Annual hot days (Tmax >= 30°C; Shanghai/New York/London/Tokyo)',
  unitZh: '天', unitEn: 'days', sourceId: 'openmeteo', code: 'archive-daily-hot-days',
  sourceZh: 'Open-Meteo Historical Weather API（ERA5 再分析；CC BY 4.0）', sourceEn: 'Open-Meteo Historical Weather API (ERA5 reanalysis; CC BY 4.0)',
  sourceUrl: 'https://open-meteo.com/en/docs/historical-weather-api', licenseZh: 'CC BY 4.0（署名 Open-Meteo 与 ERA5/Copernicus）', licenseEn: 'CC BY 4.0 (attribution Open-Meteo and ERA5/Copernicus)',
  methodZh: 'Open-Meteo Archive API 日度最高气温≥30°C 的天数按日历年计数；仅保留有效观测≥350 天的年份。', methodEn: 'Open-Meteo Archive daily max temperature >=30°C counted by calendar year; years with >=350 valid days.',
  readZh: ['观察城市高温日数变化，与能源负荷、健康或食品价格做对照。'], readEn: ['Track city hot-day counts alongside electricity load, health or food prices.'],
  limitsZh: ['再分析网格点数据，不是城市实测站；30°C 阈值为人为选择；不同城市气候基线不可直接比较舒适度。'], limitsEn: ['Reanalysis grid, not station data; 30°C threshold is arbitrary; cross-city comfort comparisons need caution.'],
  series: hotSeries, ...omRawInfo
}));
console.log('Open-Meteo annual points', precipSeries.map(s => [s.key, s.points.length]), hotSeries.map(s => [s.key, s.points.length]));

const outDir = path.join(ROOT, 'data', 'snapshots', DATE);
fs.mkdirSync(outDir, { recursive: true });
const snapshot = {
  schemaVersion: 'observatory-snapshot-v2',
  snapshotId: DATE,
  retrievedAt: new Date().toISOString(),
  source: 'Wave D1 high-confidence open sources (Indeed Hiring Lab, TSA, Opportunity Insights, U.S. Treasury Fiscal Data, Open-Meteo)',
  indicators
};
fs.writeFileSync(path.join(outDir, 'indicators.json'), JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
console.log(`WROTE ${indicators.length} indicators -> data/snapshots/${DATE}/indicators.json (${JSON.stringify(snapshot).length} bytes raw object)`);
