// Fetch BoE, extra Eurostat country population series, and BLS direct series into temporary JSON.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2026-12-29';
const RAW = path.join(ROOT, 'data', 'raw', DATE);
fs.mkdirSync(RAW, { recursive: true });
const added = [];
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
const get = async (url, opt = {}) => { const r = await fetch(url, { headers: { 'User-Agent': '51invest Data Observatory research@51invest.com', ...(opt.headers || {}) }, ...opt, signal: AbortSignal.timeout(opt.timeout || 25000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.text(); };

// 1) Bank of England Bank Rate
try {
  const text = await get('https://www.bankofengland.co.uk/boeapps/database/_iadb-fromshowcolumns.asp?csv.x=yes&Datefrom=01/Jan/2000&Dateto=now&SeriesCodes=IUDBEDR&CSVF=TN&UsingCodes=Y&VPD=Y&VFD=N');
  const lines = text.trim().split(/\r?\n/); const months = new Map();
  const MON = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
  for (let i = 1; i < lines.length; i++) {
    const m = lines[i].match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4}),(.+)$/); if (!m) continue;
    const v = Number(m[4]); if (!Number.isFinite(v)) continue; const ym = `${m[3]}-${MON[m[2]] || '01'}`;
    if (!months.has(ym)) months.set(ym, []); months.get(ym).push(v);
  }
  const pts = [...months.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([m, arr]) => [m, Math.round(arr.reduce((a, b) => a + b, 0) / arr.length * 100) / 100]);
  if (pts.length < 20) throw new Error('few points');
  const rawName = 'boe-bank-rate.csv'; fs.writeFileSync(path.join(RAW, rawName), text, 'utf8');
  added.push({ id: 'boe-bank-rate', group: 'global', frequency: 'monthly', chartType: 'line-area', titleZh: '英国央行银行利率（BoE）', titleEn: 'Bank of England Bank Rate', shortZh: '英国央行利率', shortEn: 'BoE Bank Rate', unitZh: '%', unitEn: '%', sourceZh: `Bank of England Database（系列 IUDBEDR，取数 ${DATE}）`, sourceEn: `Bank of England Database (series IUDBEDR, retrieved ${DATE})`, sourceUrl: 'https://www.bankofengland.co.uk/boeapps/database/', licenseZh: 'Bank of England 统计数据，按英国 Open Government Licence v3.0 可用（署名 Bank of England）；以官网条款为准。', licenseEn: 'Bank of England statistics available under OGL v3.0 with attribution; check official terms.', methodZh: 'BoE IUDBEDR 日度银行利率取月度平均；空值不插值。', methodEn: 'Daily BoE Bank Rate IUDBEDR averaged monthly; nulls dropped.', readZh: ['英国货币政策基准利率'], readEn: ['UK monetary policy rate'], limitsZh: ['政策利率不等于市场按揭或企业贷款利率；仅英国口径。'], limitsEn: ['Policy rate is not the market mortgage or corporate lending rate; UK only.'], series: [{ key: 'uk', nameZh: '英国', nameEn: 'United Kingdom', unitZh: '%', unitEn: '%', points: pts }], sourceId: 'boe', code: 'IUDBEDR', rawFile: `data/raw/${DATE}/${rawName}`, rawSha256: sha(text) });
  console.log('ADD boe-bank-rate', pts.length);
} catch (e) { console.log('BOE FAIL', e.message); }

// 2) Eurostat population for selected countries (same dataset demo_pjan, country series)
try {
  const countries = [['DE', 'germany', '德国', 'Germany'], ['FR', 'france', '法国', 'France'], ['IT', 'italy', '意大利', 'Italy'], ['ES', 'spain', '西班牙', 'Spain'], ['PL', 'poland', '波兰', 'Poland'], ['NL', 'netherlands', '荷兰', 'Netherlands'], ['SE', 'sweden', '瑞典', 'Sweden'], ['BE', 'belgium', '比利时', 'Belgium']];
  for (const [iso, key, zh, en] of countries) {
    try {
      const url = `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/demo_pjan?format=JSON&lang=EN&geo=${iso}&sex=T&age=TOTAL`;
      const text = await get(url); const j = JSON.parse(text); const dims = j.id, sizes = j.size; const codes = {};
      for (const d of dims) { const cat = j.dimension[d].category; if (cat?.index) codes[d] = Object.entries(cat.index).reduce((o, [k, v]) => (o[v] = k, o), {}); }
      const pts = [];
      for (const [k, v] of Object.entries(j.value || {})) {
        let rem = Number(k); const coords = [];
        for (let i = dims.length - 1; i >= 0; i--) { coords[i] = rem % sizes[i]; rem = Math.floor(rem / sizes[i]); }
        const rec = {}; dims.forEach((d, i) => rec[d] = codes[d]?.[coords[i]] ?? String(coords[i]));
        if (/^\d{4}$/.test(rec.time || '') && Number.isFinite(Number(v))) pts.push([rec.time, Number(v)]);
      }
      pts.sort((a, b) => a[0].localeCompare(b[0])); if (pts.length < 10) throw new Error('few points ' + pts.length);
      const rawName = `eurostat-demo-${iso}.json`; fs.writeFileSync(path.join(RAW, rawName), text, 'utf8');
      added.push({ id: `eurostat-pop-${key}`, group: 'society', frequency: 'annual', chartType: 'line-area', titleZh: `${zh}人口（Eurostat）`, titleEn: `${en} population (Eurostat)`, shortZh: `${zh}人口`, shortEn: `${en} population`, unitZh: '人', unitEn: 'people', sourceZh: `Eurostat（demo_pjan，geo=${iso}，取数 ${DATE}）`, sourceEn: `Eurostat (demo_pjan, geo=${iso}, retrieved ${DATE})`, sourceUrl: `https://ec.europa.eu/eurostat/databrowser/view/demo_pjan/default/table?lang=en`, licenseZh: 'Eurostat 数据，CC BY 4.0（署名 Eurostat）', licenseEn: 'Eurostat data, CC BY 4.0 (attribution Eurostat)', methodZh: 'demo_pjan 1 月 1 日人口，性别 T、年龄 TOTAL，空值不插值。', methodEn: 'demo_pjan population on 1 January, sex T, age TOTAL; nulls dropped.', readZh: [`${zh}人口`], readEn: [`${en} population`], limitsZh: ['人口估计随统计修订；Eurostat 口径可能调整。'], limitsEn: ['Population estimates are revised; Eurostat methodology may change.'], series: [{ key, nameZh: zh, nameEn: en, unitZh: '人', unitEn: 'people', points: pts }], sourceId: 'eurostat', code: `demo_pjan:${iso}`, rawFile: `data/raw/${DATE}/${rawName}`, rawSha256: sha(text) });
      console.log('ADD eurostat-pop', key, pts.length);
    } catch (e) { console.log('EUROSTAT', iso, 'FAIL', e.message); }
  }
} catch (e) { console.log('EUROSTAT FAIL', e.message); }

// 3) BLS direct API v2 (no key): one batch request with series ids
try {
  const specs = [
    ['CUUR0000SA0', 'bls-cpi-all', '美国 CPI：全部城市消费者（BLS）', 'US CPI: all urban consumers (BLS)', 'index'],
    ['CUUR0000SAF1', 'bls-cpi-food', '美国 CPI：食品（BLS）', 'US CPI: food (BLS)', 'index'],
    ['CUUR0000SAH1', 'bls-cpi-housing', '美国 CPI：住房（BLS）', 'US CPI: housing (BLS)', 'index'],
    ['CUUR0000SAR', 'bls-cpi-recreation', '美国 CPI：娱乐（BLS）', 'US CPI: recreation (BLS)', 'index'],
    ['CUUR0000SAM', 'bls-cpi-medical', '美国 CPI：医疗（BLS）', 'US CPI: medical care (BLS)', 'index'],
    ['CUUR0000SAE', 'bls-cpi-education', '美国 CPI：教育与通信（BLS）', 'US CPI: education & communication (BLS)', 'index'],
    ['CUUR0000SAS', 'bls-cpi-other', '美国 CPI：其他商品与服务（BLS）', 'US CPI: other goods & services (BLS)', 'index'],
    ['CUUR0000SAF11', 'bls-cpi-food-home', '美国 CPI：家庭食品（BLS）', 'US CPI: food at home (BLS)', 'index'],
    ['CUUR0000SEFV', 'bls-cpi-food-away', '美国 CPI：外出就餐（BLS）', 'US CPI: food away from home (BLS)', 'index'],
    ['CUUR0000SA0E', 'bls-cpi-energy', '美国 CPI：能源（BLS）', 'US CPI: energy (BLS)', 'index'],
    ['CES0000000001', 'bls-total-nonfarm', '美国非农就业总人数（BLS）', 'US total nonfarm payrolls (BLS)', 'thousand persons'],
    ['CES0500000003', 'bls-production-wage', '美国生产与非管理员工平均时薪（BLS）', 'US production & nonsupervisory average hourly earnings (BLS)', 'USD/hour'],
    ['LNS14000000', 'bls-unemployment-rate', '美国失业率（BLS 家庭调查）', 'US unemployment rate (BLS household survey)', '%'],
    ['LNS11300000', 'bls-labor-force-participation', '美国劳动参与率（BLS）', 'US labor force participation rate (BLS)', '%'],
    ['LNS12000000', 'bls-employment-level', '美国就业人数（BLS 家庭调查）', 'US employment level (BLS household survey)', 'thousand persons'],
    ['LNS13000000', 'bls-unemployment-level', '美国失业人数（BLS 家庭调查）', 'US unemployment level (BLS household survey)', 'thousand persons'],
    ['CES2000000001', 'bls-construction-employment', '美国建筑业就业（BLS）', 'US construction employment (BLS)', 'thousand persons'],
    ['CES3000000001', 'bls-manufacturing-employment', '美国制造业就业（BLS）', 'US manufacturing employment (BLS)', 'thousand persons'],
    ['CES6000000001', 'bls-education-health-employment', '美国教育与医疗就业（BLS）', 'US education & health employment (BLS)', 'thousand persons'],
    ['CES7000000001', 'bls-leisure-employment', '美国休闲与酒店业就业（BLS）', 'US leisure & hospitality employment (BLS)', 'thousand persons']
  ];
  const body = { seriesid: specs.map((s) => s[0]), startyear: '2010', endyear: '2024' };
  const text = await get('https://api.bls.gov/publicAPI/v2/timeseries/data/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), timeout: 30000 });
  const j = JSON.parse(text); if (j.status !== 'REQUEST_SUCCEEDED') throw new Error(j.message?.join('; ') || j.status);
  const rawName = 'bls-direct-2010-2024.json'; fs.writeFileSync(path.join(RAW, rawName), text, 'utf8');
  for (const [sid, id, zh, en, unit] of specs) {
    const s = (j.Results?.series || []).find((x) => x.seriesID === sid); if (!s || !s.data?.length) { console.log('BLS skip', sid); continue; }
    const byY = new Map();
    for (const row of s.data) { if (!/^M\d{2}$/.test(row.period || '') || row.value === '-' || row.value == null) continue; const v = Number(row.value); if (!Number.isFinite(v)) continue; if (!byY.has(row.year)) byY.set(row.year, []); byY.get(row.year).push(v); }
    const pts = [...byY.entries()].map(([y, arr]) => [y, Math.round(arr.reduce((a, b) => a + b, 0) / arr.length * 100) / 100]).sort((a, b) => a[0].localeCompare(b[0]));
    if (pts.length < 5) continue;
    added.push({ id, group: 'economy', frequency: 'annual', chartType: 'line-area', titleZh: zh, titleEn: en, shortZh: zh, shortEn: en, unitZh: unit, unitEn: unit, sourceZh: `U.S. Bureau of Labor Statistics API（系列 ${sid}，取数 ${DATE}）`, sourceEn: `U.S. Bureau of Labor Statistics API (series ${sid}, retrieved ${DATE})`, sourceUrl: `https://data.bls.gov/timeseries/${sid}`, licenseZh: '美国劳工统计局公开数据（美国政府作品，公有领域；署名 BLS）', licenseEn: 'BLS public data (U.S. government work, public domain; attribution BLS)', methodZh: `BLS API 系列 ${sid} 月度观察按年算术平均；空值不插值。`, methodEn: `BLS API series ${sid} monthly observations averaged annually; nulls dropped.`, readZh: [zh], readEn: [en], limitsZh: ['年度均值掩盖月度波动；BLS 数据会被修订。'], limitsEn: ['Annual means hide monthly variation; BLS data are revised.'], series: [{ key: 'usa', nameZh: '美国', nameEn: 'United States', unitZh: unit, unitEn: unit, points: pts }], sourceId: 'bls', code: sid, rawFile: `data/raw/${DATE}/${rawName}`, rawSha256: sha(text) });
  }
  console.log('BLS specs added', added.filter((x) => x.sourceId === 'bls').length);
} catch (e) { console.log('BLS FAIL', e.message); }

const tmp = path.join(ROOT, 'data', 'tmp-more-sources.json'); fs.writeFileSync(tmp, JSON.stringify(added, null, 2) + '\n', 'utf8');
console.log('MORE total added', added.length);