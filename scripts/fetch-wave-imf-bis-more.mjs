// Fetch additional IMF DataMapper indicators and BIS long CPI areas into temp JSON.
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
const get = async (url, timeout = 25000) => { const r = await fetch(url, { headers: { 'User-Agent': '51invest Data Observatory research@51invest.com' }, signal: AbortSignal.timeout(timeout) }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.text(); };
const IMF_CODES = [
  ['NGDP_RPCH', '实际 GDP 增速', 'Real GDP growth', '%'],
  ['NGDPD', '名义 GDP（美元）', 'Nominal GDP (USD)', 'USD bn'],
  ['NGDPDPC', '人均 GDP（现价美元）', 'GDP per capita (current USD)', 'USD'],
  ['PPPPC', '人均 GDP（PPP）', 'GDP per capita (PPP)', 'intl dollars'],
  ['PPPGDP', 'GDP（PPP）', 'GDP (PPP)', 'intl dollars bn'],
  ['PCPIPCH', '通胀率（年均）', 'Inflation (average CPI)', '%'],
  ['LUR', '失业率', 'Unemployment rate', '%'],
  ['LP', '劳动力人口', 'Labor force', 'millions'],
  ['GGXWDG_NGDP', '政府总债务（% GDP）', 'General government gross debt (% GDP)', '%'],
  ['GGXCNL_NGDP', '政府净借款（% GDP）', 'General government net lending (% GDP)', '%'],
  ['GGR_NGDP', '政府收入（% GDP）', 'General government revenue (% GDP)', '%'],
  ['GGX_NGDP', '政府支出（% GDP）', 'General government expenditure (% GDP)', '%'],
  ['BCA_NGDPD', '经常账户余额（% GDP）', 'Current account balance (% GDP)', '%'],
  ['GGXONLB_NGDP', '政府基本余额（% GDP）', 'General government primary balance (% GDP)', '%'],
  ['NID_NGDP', '投资率（% GDP）', 'Investment (% GDP)', '%'],
  ['NGSD_NGDP', '国民总储蓄（% GDP）', 'Gross national savings (% GDP)', '%']
];
for (const [code, zh, en, unit] of IMF_CODES) {
  try {
    const url = `https://www.imf.org/external/datamapper/api/v1/${code}/CHN/USA/IND/DEU/FRA`;
    const text = await get(url, 30000); const j = JSON.parse(text); const vals = j.values?.[code] || {};
    const map = { CHN: ['china', '中国', 'China'], USA: ['usa', '美国', 'United States'], IND: ['india', '印度', 'India'], DEU: ['germany', '德国', 'Germany'], FRA: ['france', '法国', 'France'] };
    const series = [];
    for (const [c, arr] of Object.entries(vals)) { const m = map[c]; if (!m) continue; const pts = Object.entries(arr).filter(([y, v]) => /^\d{4}$/.test(y) && Number(y) <= 2025 && Number.isFinite(Number(v))).map(([y, v]) => [y, Math.round(Number(v) * 100) / 100]).sort((a, b) => a[0].localeCompare(b[0])); if (pts.length < 5) continue; series.push({ key: m[0], nameZh: m[1], nameEn: m[2], unitZh: unit, unitEn: unit, points: pts }); }
    if (series.length < 3) continue;
    const rawName = `imf-${code}.json`; fs.writeFileSync(path.join(RAW, rawName), text, 'utf8');
    added.push({ id: `imf-${code.toLowerCase().replace(/_/g, '-')}`, group: 'economy', frequency: 'annual', chartType: 'line-area', titleZh: `IMF：${zh}`, titleEn: `IMF: ${en}`, shortZh: `IMF ${zh}`, shortEn: `IMF ${en}`, unitZh: unit, unitEn: unit, sourceZh: `IMF World Economic Outlook / DataMapper（${code}，取数 ${DATE}）`, sourceEn: `IMF World Economic Outlook / DataMapper (${code}, retrieved ${DATE})`, sourceUrl: `https://www.imf.org/external/datamapper/${code}`, licenseZh: 'IMF DataMapper 公开数据，免费使用并署名 IMF；以 IMF 最新条款为准。', licenseEn: 'IMF DataMapper public data, free use with IMF attribution; subject to IMF terms.', methodZh: `IMF DataMapper ${code}，中国/美国/印度/德国/法国年度值，截断到 2025；空值不插值。`, methodEn: `IMF DataMapper ${code} for China/US/India/Germany/France annually through 2025; nulls dropped.`, readZh: [zh], readEn: [en], limitsZh: ['WEO 部分年份为估计/预测，会随版本修订；跨来源比较注意口径差异。'], limitsEn: ['Some WEO years are estimates/forecasts and revised; mind definition differences across sources.'], series, sourceId: 'imf', code, rawFile: `data/raw/${DATE}/${rawName}`, rawSha256: sha(text) });
  } catch (e) { console.log('IMF skip', code, e.message); }
}
console.log('IMF added', added.length);
// BIS long CPI additional areas
try {
  const src = 'C:/Users/chenhua/Desktop/51invest/content/economics-finance-and-investing/data/raw/bis/long-cpi.csv';
  const text = fs.readFileSync(src, 'utf8'); const lines = text.trim().split(/\r?\n/); const head = lines[0].split(','); const ti = head.indexOf('TIME_PERIOD'), vi = head.indexOf('OBS_VALUE'), ri = head.indexOf('REF_AREA');
  const areas = [['CN', 'china', '中国', 'China'], ['US', 'usa', '美国', 'United States'], ['DE', 'germany', '德国', 'Germany'], ['JP', 'japan', '日本', 'Japan'], ['GB', 'uk', '英国', 'United Kingdom'], ['FR', 'france', '法国', 'France'], ['IN', 'india', '印度', 'India'], ['BR', 'brazil', '巴西', 'Brazil'], ['CA', 'canada', '加拿大', 'Canada'], ['AU', 'australia', '澳大利亚', 'Australia'], ['IT', 'italy', '意大利', 'Italy'], ['ES', 'spain', '西班牙', 'Spain']];
  for (const [iso, key, zh, en] of areas) {
    const pts = [];
    for (let i = 1; i < lines.length; i++) { const p = lines[i].split(','); if (p[ri] === iso && /^\d{4}-\d{2}$/.test(p[ti] || '') && p[ti] >= '2010-01') { const v = Number(p[vi]); if (Number.isFinite(v)) pts.push([p[ti], Math.round(v * 100) / 100]); } }
    if (pts.length < 30) { console.log('BIS skip', iso); continue; }
    const rawText = pts.map(([d, v]) => `${d},${v}`).join('\n') + '\n'; const rawName = `bis-cpi-${key}.csv`; fs.writeFileSync(path.join(RAW, rawName), rawText, 'utf8');
    added.push({ id: `bis-cpi-${key}`, group: 'real', frequency: 'monthly', chartType: 'line-area', titleZh: `${zh} CPI 同比（BIS 长期 CPI）`, titleEn: `${en} CPI inflation (BIS long CPI)`, shortZh: `${zh} CPI（BIS）`, shortEn: `${en} CPI (BIS)`, unitZh: '%', unitEn: '%', sourceZh: `Bank for International Settlements（long CPI，REF_AREA ${iso}，取数 ${DATE}）`, sourceEn: `Bank for International Settlements (long CPI, REF_AREA ${iso}, retrieved ${DATE})`, sourceUrl: 'https://data.bis.org/', licenseZh: 'BIS 统计使用条款，免费复用须署名 BIS 并核对最新条款。', licenseEn: 'BIS statistical terms: free reuse with BIS attribution; verify latest terms.', methodZh: `BIS long CPI 月度同比序列（${iso}），2010-01 起；空值不插值。`, methodEn: `BIS long CPI monthly YoY series for ${iso} from 2010-01; nulls dropped.`, readZh: [`${zh}月度 CPI 同比`], readEn: [`${en} monthly CPI inflation`], limitsZh: ['BIS 整理序列可能滞后于原始国家统计局；口径需核对。'], limitsEn: ['BIS compilation may lag national statistics; check definitions.'], series: [{ key, nameZh: zh, nameEn: en, unitZh: '%', unitEn: '%', points: pts }], sourceId: 'bis', code: `long-cpi:${iso}`, rawFile: `data/raw/${DATE}/${rawName}`, rawSha256: sha(rawText) });
  }
} catch (e) { console.log('BIS FAIL', e.message); }
const tmp = path.join(ROOT, 'data', 'tmp-imf-bis-more.json'); fs.writeFileSync(tmp, JSON.stringify(added, null, 2) + '\n', 'utf8');
console.log('IMF+BIS total added', added.length);