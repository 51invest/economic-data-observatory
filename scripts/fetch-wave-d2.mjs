// Wave D2 (2026-12-30): ILO (CC BY 4.0), AMECO (EC reuse CC BY 4.0), GGDC/PWT (CC BY 4.0), UN WPP 2024 (CC BY 3.0 IGO).
// Fetches raw responses, appends 6 raw indicators to snapshot 2026-12-30 (merging Wave D1). Run: node scripts/fetch-wave-d2.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2026-12-30';
const RAW = path.join(ROOT, 'data', 'raw', DATE);
fs.mkdirSync(RAW, { recursive: true });
const UA = { 'User-Agent': 'Mozilla/5.0 (51invest Data Observatory; research@51invest.com)' };
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const writeRaw = (name, buf) => { fs.writeFileSync(path.join(RAW, name), buf); return { rawFile: `data/raw/${DATE}/${name}`, rawSha256: sha256(buf) }; };
const fetchBuf = async (url, tries = 3, timeoutMs = 90000) => {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(timeoutMs), redirect: 'follow' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) {
      last = e;
      if (process.platform === 'win32') {
        try {
          const tmp = path.join(RAW, `.tmp-${sha256(url).slice(0, 8)}.bin`);
          execFileSync('curl.exe', ['-L', '--fail', '--max-time', '240', '-A', UA['User-Agent'], '-o', tmp, url], { stdio: 'ignore' });
          return fs.readFileSync(tmp);
        } catch (e2) { last = e2; }
      }
      await new Promise((res) => setTimeout(res, 1500 * (i + 1)));
    }
  }
  throw new Error(`${url}: ${last?.message}`);
};
const fetchJson = async (url) => JSON.parse((await fetchBuf(url)).toString('utf8'));
const toNum = (v) => { if (v === null || v === undefined || v === '' || v === 'NA' || v === 'NaN') return null; const n = Number(String(v).replace(/,/g, '')); return Number.isFinite(n) ? n : null; };
const round = (v, d = 3) => v == null ? null : Math.round(v * 10 ** d) / 10 ** d;
const sortPoints = (pts) => pts.sort((a, b) => String(a[0]).localeCompare(String(b[0])));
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
const base = (o) => ({
  id: o.id, group: o.group, frequency: o.frequency, chartType: o.chartType || 'line-area',
  titleZh: o.titleZh, titleEn: o.titleEn, shortZh: o.shortZh || o.titleZh, shortEn: o.shortEn || o.titleEn,
  unitZh: o.unitZh, unitEn: o.unitEn, sourceZh: o.sourceZh, sourceEn: o.sourceEn, sourceUrl: o.sourceUrl,
  licenseZh: o.licenseZh, licenseEn: o.licenseEn, methodZh: o.methodZh, methodEn: o.methodEn,
  readZh: o.readZh || [o.titleZh], readEn: o.readEn || [o.titleEn], limitsZh: o.limitsZh, limitsEn: o.limitsEn,
  series: o.series, sourceId: o.sourceId, code: o.code, rawFile: o.rawFile, rawSha256: o.rawSha256
});
const dimsParam = (o) => encodeURIComponent(JSON.stringify(o));
const indicators = [];

// ---------- 1) ILOSTAT via DBnomics: unemployment rate 15+ (annual, national series) ----------
{
  const url = `https://api.db.nomics.world/v22/series/ILO/UNE_DEAP_SEX_AGE_RT?observations=1&limit=1000&dimensions=${dimsParam({ classif1: ['AGE_YTHADULT_YGE15'], sex: ['SEX_T'], frequency: ['A'] })}`;
  const buf = await fetchBuf(url);
  const raw = writeRaw('ilo-unemployment-annual.json', buf);
  const json = JSON.parse(buf.toString('utf8'));
  const geo = { AUS: ['澳大利亚', 'Australia'], BRA: ['巴西', 'Brazil'], CAN: ['加拿大', 'Canada'], DEU: ['德国', 'Germany'], FRA: ['法国', 'France'], IDN: ['印度尼西亚', 'Indonesia'], ITA: ['意大利', 'Italy'], JPN: ['日本', 'Japan'], KOR: ['韩国', 'South Korea'], MEX: ['墨西哥', 'Mexico'], NLD: ['荷兰', 'Netherlands'], ESP: ['西班牙', 'Spain'], USA: ['美国', 'United States'], ZAF: ['南非', 'South Africa'], POL: ['波兰', 'Poland'], SWE: ['瑞典', 'Sweden'] };
  const series = [];
  for (const [code, [zh, en]] of Object.entries(geo)) {
    const rows = (json.series?.docs || []).filter((x) => x.dimensions?.ref_area === code)
      .map((x) => { const pts = (x.period || []).map((p, i) => [String(p), toNum(x.value?.[i])]).filter(([p, v]) => /^\d{4}$/.test(p) && v != null).map(([p, v]) => [p, round(v, 3)]); sortPoints(pts); return { pts, code: x.series_code, src: x.dimensions?.source }; })
      .filter((x) => x.pts.length >= 5)
      .sort((a, b) => String(b.pts.at(-1)[0]).localeCompare(String(a.pts.at(-1)[0])) || b.pts.length - a.pts.length);
    const pick = rows[0]; if (!pick) continue;
    series.push({ key: code.toLowerCase(), nameZh: zh, nameEn: en, unitZh: '%', unitEn: '%', points: pick.pts });
  }
  console.log('ILO unemployment series', series.length, series.map((s) => [s.key, s.points.length, s.points.at(-1)]));
  indicators.push(base({
    id: 'ilo-unemployment-rate', group: 'economy', frequency: 'annual', chartType: 'line-area',
    titleZh: 'ILO 失业率（15 岁以上，全部性别，年度）', titleEn: 'ILO unemployment rate (15+, total, annual)',
    unitZh: '%', unitEn: '%', sourceId: 'ilo', code: 'ILO/UNE_DEAP_SEX_AGE_RT',
    sourceZh: 'International Labour Organization — ILOSTAT, Unemployment rate by sex and age (annual national series; CC BY 4.0; via DBnomics)',
    sourceEn: 'International Labour Organization — ILOSTAT, Unemployment rate by sex and age (annual national series; CC BY 4.0; via DBnomics)',
    sourceUrl: 'https://ilostat.ilo.org/topics/unemployment-and-working-time/',
    licenseZh: 'CC BY 4.0（署名 International Labour Organization, ILOSTAT；DBnomics 转发）', licenseEn: 'CC BY 4.0 (attribution International Labour Organization, ILOSTAT; via DBnomics)',
    methodZh: 'ILOSTAT 各国官方劳动力调查/登记年度失业率（15 岁以上、全部性别）原始值；每国取最新且覆盖最长的年度系列；不插值。DBnomics 数据更新时间 2023-12，最新年份多为 2022–2023。',
    methodEn: 'ILOSTAT annual national unemployment rate (15+, total) raw values; for each country the latest longest annual series is used; no interpolation. DBnomics index vintage 2023-12, latest years mostly 2022–2023.',
    readZh: ['比较各国失业率的长期水平与周期起伏；与就业、职位发布、消费等高频数据做对照。'],
    readEn: ['Compare long-run unemployment levels and cycles across economies; pair with employment, postings and spending.'],
    limitsZh: ['ILOSTAT 各国调查口径、年龄覆盖与时间范围不同；DBnomics 镜像不是实时最新；跨国水平比较需结合定义差异。'],
    limitsEn: ['National LFS definitions, age coverage and periods differ; DBnomics mirror is not real-time; cross-country levels require definition checks.'],
    series, ...raw
  }));
}

// ---------- 2) ILOSTAT via DBnomics: informal employment rate ----------
{
  const url = `https://api.db.nomics.world/v22/series/ILO/EMP_NIFL_SEX_RT?observations=1&limit=1000&dimensions=${dimsParam({ sex: ['SEX_T'], frequency: ['A'] })}`;
  const buf = await fetchBuf(url);
  const raw = writeRaw('ilo-informal-employment-annual.json', buf);
  const json = JSON.parse(buf.toString('utf8'));
  const geo = { AUS: ['澳大利亚', 'Australia'], BRA: ['巴西', 'Brazil'], FRA: ['法国', 'France'], IND: ['印度', 'India'], IDN: ['印度尼西亚', 'Indonesia'], ITA: ['意大利', 'Italy'], MEX: ['墨西哥', 'Mexico'], NLD: ['荷兰', 'Netherlands'], ESP: ['西班牙', 'Spain'], TUR: ['土耳其', 'Türkiye'], ZAF: ['南非', 'South Africa'], POL: ['波兰', 'Poland'], SWE: ['瑞典', 'Sweden'] };
  const series = [];
  for (const [code, [zh, en]] of Object.entries(geo)) {
    const rows = (json.series?.docs || []).filter((x) => x.dimensions?.ref_area === code)
      .map((x) => { const pts = (x.period || []).map((p, i) => [String(p), toNum(x.value?.[i])]).filter(([p, v]) => /^\d{4}$/.test(p) && v != null).map(([p, v]) => [p, round(v, 3)]); sortPoints(pts); return { pts, code: x.series_code, src: x.dimensions?.source }; })
      .filter((x) => x.pts.length >= 5)
      .sort((a, b) => b.pts.length - a.pts.length || String(b.pts.at(-1)[0]).localeCompare(String(a.pts.at(-1)[0])));
    const pick = rows[0]; if (!pick) continue;
    series.push({ key: code.toLowerCase(), nameZh: zh, nameEn: en, unitZh: '%', unitEn: '%', points: pick.pts });
  }
  console.log('ILO informal series', series.length, series.map((s) => [s.key, s.points.length, s.points.at(-1)]));
  indicators.push(base({
    id: 'ilo-informal-employment-rate', group: 'society', frequency: 'annual', chartType: 'line-area',
    titleZh: '非正规就业比例（占总就业，年度）', titleEn: 'Informal employment rate (% of total employment, annual)',
    unitZh: '%', unitEn: '%', sourceId: 'ilo', code: 'ILO/EMP_NIFL_SEX_RT',
    sourceZh: 'International Labour Organization — ILOSTAT, Informal employment rate by sex (annual national series; CC BY 4.0; via DBnomics)',
    sourceEn: 'International Labour Organization — ILOSTAT, Informal employment rate by sex (annual national series; CC BY 4.0; via DBnomics)',
    sourceUrl: 'https://ilostat.ilo.org/topics/informality/',
    licenseZh: 'CC BY 4.0（署名 International Labour Organization, ILOSTAT；DBnomics 转发）', licenseEn: 'CC BY 4.0 (attribution International Labour Organization, ILOSTAT; via DBnomics)',
    methodZh: 'ILOSTAT 各国年度非正规就业占总就业比例（全部性别）原始值；每国取覆盖最长且 ≥5 年的年度系列；不插值。DBnomics 数据更新时间 2023-12。',
    methodEn: 'ILOSTAT annual informal employment share of total employment (total sex) raw values; longest annual series with >=5 years per country; no interpolation. DBnomics vintage 2023-12.',
    readZh: ['看不同经济体有多少就业不在正规社保/合同体系内；与人均收入、女性劳动参与等指标对照。'],
    readEn: ['See how much employment sits outside formal social-protection systems; compare with income and female participation.'],
    limitsZh: ['非正规就业定义（ILO 第 17/19 届 ICLS）与调查年份差异很大；部分国家仅近年数据；不能据此判断就业质量全部维度。'],
    limitsEn: ['Informal employment definitions (17th/19th ICLS) and survey years vary widely; some countries only recent years; not a full job-quality measure.'],
    series, ...raw
  }));
}

// ---------- 3) AMECO: gross household saving rate ----------
{
  const buf = await fetchBuf('https://api.db.nomics.world/v22/series/AMECO/ASGH?observations=1&limit=100');
  const raw = writeRaw('ameco-ASGH.json', buf);
  const json = JSON.parse(buf.toString('utf8'));
  const geo = { ea20: ['欧元区（20 国）', 'Euro area (20)'], deu: ['德国', 'Germany'], fra: ['法国', 'France'], ita: ['意大利', 'Italy'], esp: ['西班牙', 'Spain'], nld: ['荷兰', 'Netherlands'], bel: ['比利时', 'Belgium'], aut: ['奥地利', 'Austria'], prt: ['葡萄牙', 'Portugal'], fin: ['芬兰', 'Finland'], irl: ['爱尔兰', 'Ireland'], grc: ['希腊', 'Greece'], pol: ['波兰', 'Poland'], swe: ['瑞典', 'Sweden'], dnk: ['丹麦', 'Denmark'], cze: ['捷克', 'Czechia'], gbr: ['英国', 'United Kingdom'], jpn: ['日本', 'Japan'], usa: ['美国', 'United States'] };
  const series = [];
  for (const [g, [zh, en]] of Object.entries(geo)) {
    const doc = (json.series?.docs || []).find((x) => x.dimensions?.geo === g); if (!doc) continue;
    const pts = (doc.period || []).map((p, i) => [String(p), toNum(doc.value?.[i])]).filter(([p, v]) => /^\d{4}$/.test(p) && Number(p) <= 2025 && v != null).map(([p, v]) => [p, round(v, 3)]);
    sortPoints(pts); if (pts.length < 5) continue;
    series.push({ key: g, nameZh: zh, nameEn: en, unitZh: '%', unitEn: '%', points: pts });
  }
  console.log('AMECO saving series', series.length, series.slice(0, 4).map((s) => [s.key, s.points.length, s.points.at(-1)]));
  indicators.push(base({
    id: 'ameco-household-saving-rate', group: 'daily', frequency: 'annual', chartType: 'line-area',
    titleZh: '家庭储蓄率（占可支配收入，年度）', titleEn: 'Gross household saving rate (% of disposable income, annual)',
    unitZh: '%', unitEn: '%', sourceId: 'ameco', code: 'AMECO/ASGH',
    sourceZh: 'European Commission — AMECO, Gross saving rate: households and NPISH (annual; EC reuse policy / CC BY 4.0)',
    sourceEn: 'European Commission — AMECO, Gross saving rate: households and NPISH (annual; EC reuse policy / CC BY 4.0)',
    sourceUrl: 'https://economy-finance.ec.europa.eu/economic-research-and-databases/economic-databases/ameco-database_en',
    licenseZh: '© European Union；欧委会复用政策 CC BY 4.0（署名 European Commission, AMECO）', licenseEn: '© European Union; Commission reuse policy CC BY 4.0 (attribution European Commission, AMECO)',
    methodZh: 'AMECO 年度家庭与非营利机构毛储蓄占毛可支配收入比例（ASGH）原始值；仅取 2025 年及以前，剔除 2026–2028 预测值；不插值。',
    methodEn: 'AMECO annual gross household/NPISH saving as % of gross disposable income (ASGH) raw values; 2025 and earlier only, excluding 2026–2028 projections; no interpolation.',
    readZh: ['家庭储蓄率高低反映居民预防性储蓄、消费信心与利率/通胀环境；可与消费、房价、失业率对照。'],
    readEn: ['Household saving rates reflect precautionary saving, confidence and rates/inflation; compare with spending, house prices and unemployment.'],
    limitsZh: ['各国统计口径、自住者推算租金与折旧处理不同；2025 年前后为估计/修订值；负值不罕见但需核对定义。'],
    limitsEn: ['National accounting of imputed rent and depreciation differs; 2025 values may be estimates/revisions; negative values are possible.'],
    series, ...raw
  }));
}

// ---------- 4) GGDC / Penn World Table 10.0: average annual hours worked ----------
{
  const countries = ['ARG','AUS','BRA','CAN','CHN','DEU','ESP','FRA','GBR','IDN','IND','ITA','JPN','KOR','MEX','NLD','RUS','TUR','USA','ZAF'];
  const url = `https://api.db.nomics.world/v22/series/GGDC/penn10?observations=1&limit=100&dimensions=${dimsParam({ subject: ['avh'], country: countries })}`;
  const buf = await fetchBuf(url);
  const raw = writeRaw('ggdc-penn10-avh.json', buf);
  const json = JSON.parse(buf.toString('utf8'));
  const names = { ARG: ['阿根廷', 'Argentina'], AUS: ['澳大利亚', 'Australia'], BRA: ['巴西', 'Brazil'], CAN: ['加拿大', 'Canada'], CHN: ['中国', 'China'], DEU: ['德国', 'Germany'], ESP: ['西班牙', 'Spain'], FRA: ['法国', 'France'], GBR: ['英国', 'United Kingdom'], IDN: ['印度尼西亚', 'Indonesia'], IND: ['印度', 'India'], ITA: ['意大利', 'Italy'], JPN: ['日本', 'Japan'], KOR: ['韩国', 'South Korea'], MEX: ['墨西哥', 'Mexico'], NLD: ['荷兰', 'Netherlands'], RUS: ['俄罗斯', 'Russia'], TUR: ['土耳其', 'Türkiye'], USA: ['美国', 'United States'], ZAF: ['南非', 'South Africa'] };
  const series = [];
  for (const [code, [zh, en]] of Object.entries(names)) {
    const doc = (json.series?.docs || []).find((x) => x.dimensions?.country === code); if (!doc) continue;
    const pts = (doc.period || []).map((p, i) => [String(p), toNum(doc.value?.[i])]).filter(([p, v]) => /^\d{4}$/.test(p) && v != null).map(([p, v]) => [p, round(v, 2)]);
    sortPoints(pts); if (pts.length < 10) continue;
    series.push({ key: code.toLowerCase(), nameZh: zh, nameEn: en, unitZh: '小时/年', unitEn: 'hours/year', points: pts });
  }
  console.log('PWT hours series', series.length, series.slice(0, 5).map((s) => [s.key, s.points.length, s.points.at(-1)]));
  indicators.push(base({
    id: 'pwt-annual-hours-worked', group: 'society', frequency: 'annual', chartType: 'line-area',
    titleZh: '年均工作时长（每名就业者，1950–2019）', titleEn: 'Average annual hours worked per person engaged (1950–2019)',
    unitZh: '小时/年', unitEn: 'hours/year', sourceId: 'ggdc', code: 'GGDC/penn10/avh',
    sourceZh: 'Groningen Growth and Development Centre — Penn World Table 10.0, Average annual hours worked by persons engaged (CC BY 4.0)',
    sourceEn: 'Groningen Growth and Development Centre — Penn World Table 10.0, Average annual hours worked by persons engaged (CC BY 4.0)',
    sourceUrl: 'https://www.rug.nl/ggdc/productivity/pwt/',
    licenseZh: 'CC BY 4.0（署名 Groningen Growth and Development Centre, Penn World Table 10.0）', licenseEn: 'CC BY 4.0 (attribution Groningen Growth and Development Centre, Penn World Table 10.0)',
    methodZh: 'Penn World Table 10.0 变量 avh（每名就业者年均工作时长）原始年度值；PWT 10.0 覆盖至 2019 年；空值剔除、不插值。',
    methodEn: 'Penn World Table 10.0 variable avh (average annual hours worked by persons engaged) raw annual values; PWT 10.0 ends in 2019; nulls dropped, no interpolation.',
    readZh: ['把“工作时间”当作一条长期发展指标：同样人均收入下，不同经济体的年工时可以差很多；劳动生产率的另一面。'],
    readEn: ['Treat working time as a long-run development metric: annual hours can differ greatly at similar income levels; the other side of productivity.'],
    limitsZh: ['PWT 10.0 数据止于 2019 年，不能反映疫情及之后变化；工时估计含模型/调查拼接与就业定义差异。'],
    limitsEn: ['PWT 10.0 ends in 2019, before the pandemic; hours estimates mix surveys/models and employment definitions.'],
    series, ...raw
  }));
}

// ---------- 5) UN World Population Prospects 2024: population and median age (medium variant) ----------
{
  const fileName = 'unwpp-WPP2024_Demographic_Indicators_Medium.csv.gz';
  const filePath = path.join(RAW, fileName);
  const url = 'https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_Demographic_Indicators_Medium.csv.gz';
  if (!fs.existsSync(filePath) || fs.statSync(filePath).size < 1000000) writeRaw(fileName, await fetchBuf(url, 3, 120000));
  const gz = fs.readFileSync(filePath);
  const raw = { rawFile: `data/raw/${DATE}/${fileName}`, rawSha256: sha256(gz) };
  const rows = parseCSV(zlib.gunzipSync(gz).toString('utf8'));
  const hdr = rows[0]; const ix = (name) => hdr.indexOf(name);
  const iLoc = ix('LocID'), iIso = ix('ISO3_code'), iLocName = ix('Location'), iTime = ix('Time'), iPop = ix('TPopulation1July'), iAge = ix('MedianAgePop');
  const locs = { '900': ['world', '世界', 'World'], '156': ['chn', '中国', 'China'], '356': ['ind', '印度', 'India'], '840': ['usa', '美国', 'United States'], '360': ['idn', '印度尼西亚', 'Indonesia'], '392': ['jpn', '日本', 'Japan'], '566': ['nga', '尼日利亚', 'Nigeria'], '276': ['deu', '德国', 'Germany'], '76': ['bra', '巴西', 'Brazil'], '826': ['gbr', '英国', 'United Kingdom'] };
  const pop = new Map(), age = new Map();
  for (const k of Object.values(locs)) { pop.set(k[0], { key: k[0], nameZh: k[1], nameEn: k[2], unitZh: '百万人', unitEn: 'millions', points: [] }); age.set(k[0], { key: k[0], nameZh: k[1], nameEn: k[2], unitZh: '岁', unitEn: 'years', points: [] }); }
  for (const r of rows.slice(1)) {
    const loc = locs[r[iLoc]]; if (!loc) continue;
    const yr = String(r[iTime]); if (!/^\d{4}$/.test(yr)) continue;
    const pv = toNum(r[iPop]), av = toNum(r[iAge]);
    if (pv != null) pop.get(loc[0]).points.push([yr, round(pv / 1000, 3)]);
    if (av != null) age.get(loc[0]).points.push([yr, round(av, 2)]);
  }
  for (const s of [...pop.values(), ...age.values()]) sortPoints(s.points);
  console.log('UN WPP series', pop.size, age.size, [...pop.values()].map((s) => [s.key, s.points.length, s.points.at(-1)]));
  indicators.push(base({
    id: 'unwpp-population-total', group: 'society', frequency: 'annual', chartType: 'line-area',
    titleZh: '人口总量：1950–2100（联合国中位情景）', titleEn: 'Total population, 1950–2100 (UN medium variant)',
    unitZh: '百万人', unitEn: 'millions', sourceId: 'unwpp', code: 'UN WPP 2024 / TPopulation1July',
    sourceZh: 'United Nations, Department of Economic and Social Affairs, Population Division — World Population Prospects 2024, Medium variant (CC BY 3.0 IGO)',
    sourceEn: 'United Nations, Department of Economic and Social Affairs, Population Division — World Population Prospects 2024, Medium variant (CC BY 3.0 IGO)',
    sourceUrl: 'https://population.un.org/wpp/',
    licenseZh: 'CC BY 3.0 IGO（署名 United Nations, DESA, Population Division, World Population Prospects 2024）', licenseEn: 'CC BY 3.0 IGO (attribution United Nations, DESA, Population Division, World Population Prospects 2024)',
    methodZh: 'WPP 2024 年度 7 月 1 日总人口（每千人数据÷1000 转百万人），1950–2023 为估计、2024–2100 为中位情景预测；仅展示中位情景，无其他变体。',
    methodEn: 'WPP 2024 annual 1 July total population (thousands / 1000 to millions); 1950–2023 estimates, 2024–2100 medium-variant projections; no other variants.',
    readZh: ['把人口从“现在”拉到 2100 年：看印度、尼日利亚与高收入经济体未来路径的分岔。'],
    readEn: ['Extend population to 2100: see how India, Nigeria and high-income economies diverge.'],
    limitsZh: ['2024 年起为联合国中位情景预测，不是事实；人口预测受生育、死亡、迁移假设影响，修订会改变整条曲线。'],
    limitsEn: ['From 2024 values are UN medium-variant projections, not facts; fertility, mortality and migration assumptions drive revisions.'],
    series: [...pop.values()], ...raw
  }));
  indicators.push(base({
    id: 'unwpp-median-age', group: 'society', frequency: 'annual', chartType: 'line-area',
    titleZh: '人口年龄中位数：1950–2100（联合国中位情景）', titleEn: 'Median age of population, 1950–2100 (UN medium variant)',
    unitZh: '岁', unitEn: 'years', sourceId: 'unwpp', code: 'UN WPP 2024 / MedianAgePop',
    sourceZh: 'United Nations, Department of Economic and Social Affairs, Population Division — World Population Prospects 2024, Medium variant (CC BY 3.0 IGO)',
    sourceEn: 'United Nations, Department of Economic and Social Affairs, Population Division — World Population Prospects 2024, Medium variant (CC BY 3.0 IGO)',
    sourceUrl: 'https://population.un.org/wpp/',
    licenseZh: 'CC BY 3.0 IGO（署名 United Nations, DESA, Population Division, World Population Prospects 2024）', licenseEn: 'CC BY 3.0 IGO (attribution United Nations, DESA, Population Division, World Population Prospects 2024)',
    methodZh: 'WPP 2024 年度年龄中位数（MedianAgePop）原始值，1950–2023 为估计、2024–2100 为中位情景预测。',
    methodEn: 'WPP 2024 annual median age raw values; 1950–2023 estimates, 2024–2100 medium-variant projections.',
    readZh: ['年龄中位数把“变老”压缩成一个数字：日本与尼日利亚的差距可超过 30 年，是劳动力、养老与消费的重要背景。'],
    readEn: ['Median age compresses ageing into one number: Japan and Nigeria can differ by 30+ years, shaping labour, pensions and consumption.'],
    limitsZh: ['中位情景为预测而非预言；年龄中位数是单一摘要，不反映年龄结构内部形状；各国人口界定与修订差异需注意。'],
    limitsEn: ['Medium variant is a projection, not a forecast; median age ignores distribution shape; country revisions differ.'],
    series: [...age.values()], ...raw
  }));
}

// ---------- merge into existing snapshot 2026-12-30 (preserve Wave D1) ----------
const outDir = path.join(ROOT, 'data', 'snapshots', DATE);
fs.mkdirSync(outDir, { recursive: true });
const snapPath = path.join(outDir, 'indicators.json');
let existing = [];
if (fs.existsSync(snapPath)) { try { existing = JSON.parse(fs.readFileSync(snapPath, 'utf8')).indicators || []; } catch { existing = []; } }
const newIds = new Set(indicators.map((x) => x.id));
const merged = [...existing.filter((x) => !newIds.has(x.id)), ...indicators];
const snapshot = {
  schemaVersion: 'observatory-snapshot-v2',
  snapshotId: DATE,
  retrievedAt: new Date().toISOString(),
  source: 'Wave D1 + Wave D2 high-confidence open sources (Indeed Hiring Lab, TSA, Opportunity Insights, U.S. Treasury Fiscal Data, Open-Meteo; ILOSTAT, EC AMECO, GGDC/PWT, UN WPP 2024)',
  indicators: merged
};
fs.writeFileSync(snapPath, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
console.log(`WROTE ${indicators.length} Wave D2 indicators; snapshot total ${merged.length} -> ${snapPath}`);