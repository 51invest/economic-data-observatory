// Add Bank of Canada, fallback Comtrade, fixed WHO life expectancy, and FRED TED spread.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2026-12-29';
const RAW = path.join(ROOT, 'data', 'raw', DATE);
const SNAP = path.join(ROOT, 'data', 'snapshots', DATE, 'indicators.json');
fs.mkdirSync(RAW, { recursive: true });
const snap = JSON.parse(fs.readFileSync(SNAP, 'utf8'));
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
const added = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = async (url, opts = {}) => { const r = await fetch(url, { headers: { 'User-Agent': '51invest Data Observatory research@51invest.com' }, signal: AbortSignal.timeout(opts.timeout || 30000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.text(); };
function add(id, o, rawName, rawText) { const rawFile = `data/raw/${DATE}/${rawName}`; fs.writeFileSync(path.join(RAW, rawName), rawText, 'utf8'); added.push({ id, frequency: 'annual', chartType: 'line-area', ...o, rawFile, rawSha256: sha(rawText) }); console.log('ADD', id); }

// Bank of Canada overnight target rate
try {
  const text = await get('https://www.bankofcanada.ca/valet/observations/V39079/json?start_date=2000-01-01');
  const j = JSON.parse(text); const pts = (j.observations || []).map((o) => [o.d, Number(o.V39079?.v)]).filter(([d, v]) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && Number.isFinite(v));
  if (pts.length < 50) throw new Error('few points');
  add('boc-overnight-rate', { group: 'global', titleZh: '加拿大央行隔夜目标利率', titleEn: 'Bank of Canada overnight target rate', shortZh: '加拿大政策利率', shortEn: 'BoC policy rate', unitZh: '%', unitEn: '%', frequency: 'daily', sourceZh: `Bank of Canada Valet API（V39079，取数 ${DATE}）`, sourceEn: `Bank of Canada Valet API (V39079, retrieved ${DATE})`, sourceUrl: 'https://www.bankofcanada.ca/valet/observations/V39079/json', licenseZh: 'Bank of Canada Valet 开放数据，需署名 Bank of Canada 并遵循其使用条款。', licenseEn: 'Bank of Canada Valet open data, attribution required under Bank of Canada terms.', methodZh: '加拿大隔夜目标利率日度序列；空值不插值。', methodEn: 'Daily Bank of Canada overnight target rate; nulls dropped.', readZh: ['加拿大货币政策目标利率'], readEn: ['Canada overnight policy target'], limitsZh: ['政策利率不等于市场融资利率；仅加拿大元口径。'], limitsEn: ['Policy target is not the market funding rate; CAD only.'], series: [{ key: 'canada', nameZh: '加拿大', nameEn: 'Canada', unitZh: '%', unitEn: '%', points: pts }], sourceId: 'bankofcanada' }, 'boc-overnight-rate.json', text);
} catch (e) { console.log('BOC FAIL', e.message); }

// Comtrade total imports/exports for China 2020-2024 (retry with backoff)
try {
  const flows = [['uncomtrade-china-imports', 'M', '中国货物进口总额（UN Comtrade）', 'China total goods imports (UN Comtrade)'], ['uncomtrade-china-exports', 'X', '中国货物出口总额（UN Comtrade）', 'China total goods exports (UN Comtrade)']];
  for (const [id, flow, zh, en] of flows) {
    const pts = [];
    for (let y = 2020; y <= 2024; y++) {
      let ok = false;
      for (let attempt = 0; attempt < 3 && !ok; attempt++) {
        try {
          const text = await get(`https://comtradeapi.un.org/public/v1/preview/C/A/HS?reporterCode=156&period=${y}&partnerCode=0&cmdCode=TOTAL&flowCode=${flow}`);
          const j = JSON.parse(text); const v = Number((j.data || [])[0]?.primaryValue);
          if (Number.isFinite(v)) { pts.push([String(y), Math.round(v)]); ok = true; }
        } catch (e) { await sleep(4000 * (attempt + 1)); }
      }
      await sleep(1200);
    }
    if (pts.length < 2) { console.log('COMTRADE few', id, pts.length); continue; }
    const rawText = JSON.stringify(pts) + '\n'; add(id, { group: 'economy', titleZh: zh, titleEn: en, shortZh: zh, shortEn: en, unitZh: '美元', unitEn: 'USD', sourceZh: `UN Comtrade Database（中国 156，HS TOTAL，取数 ${DATE}）`, sourceEn: `UN Comtrade Database (China 156, HS TOTAL, retrieved ${DATE})`, sourceUrl: 'https://comtradeplus.un.org/', licenseZh: 'UN Comtrade 公开数据，免费使用并署名 UN Comtrade；以 UN 条款为准。', licenseEn: 'UN Comtrade public data with attribution; subject to UN terms.', methodZh: 'UN Comtrade preview API 按年度 HS TOTAL、世界伙伴汇总；空值不插值。', methodEn: 'UN Comtrade preview API annual HS TOTAL partner World; nulls dropped.', readZh: [zh], readEn: [en], limitsZh: ['preview 接口限流且为申报口径；不含服务贸易。'], limitsEn: ['Preview API limits; reported goods trade only, excludes services.'], series: [{ key: 'china', nameZh: '中国', nameEn: 'China', unitZh: '美元', unitEn: 'USD', points: pts }], sourceId: 'uncomtrade' }, `comtrade-${id}.json`, rawText);
  }
} catch (e) { console.log('COMTRADE FAIL', e.message); }

// WHO life expectancy fixed
try {
  const codes = { CHN: ['china', '中国', 'China'], USA: ['usa', '美国', 'United States'], IND: ['india', '印度', 'India'], DEU: ['germany', '德国', 'Germany'], FRA: ['france', '法国', 'France'] };
  const series = [];
  for (const [iso, [key, zh, en]] of Object.entries(codes)) {
    const url = `https://ghoapi.azureedge.net/api/WHOSIS_000001?$filter=SpatialDim%20eq%20%27${iso}%27%20and%20TimeDim%20ge%202000&$top=1000`;
    const text = await get(url); const j = JSON.parse(text); const rows = j.value || [];
    const byYear = new Map(); for (const r of rows) { if (Number.isFinite(Number(r.NumericValue)) && r.TimeDim) byYear.set(String(r.TimeDim), Math.round(Number(r.NumericValue) * 10) / 10); }
    const pts = [...byYear.entries()].sort((a, b) => a[0].localeCompare(b[0])); if (pts.length >= 5) series.push({ key, nameZh: zh, nameEn: en, unitZh: '岁', unitEn: 'years', points: pts });
    await sleep(100);
  }
  if (series.length >= 3) {
    const rawText = JSON.stringify(series) + '\n';
    add('who-life-expectancy', { group: 'society', titleZh: '出生时预期寿命（WHO GHO）', titleEn: 'Life expectancy at birth (WHO GHO)', shortZh: 'WHO 预期寿命', shortEn: 'WHO life expectancy', unitZh: '岁', unitEn: 'years', sourceZh: `WHO Global Health Observatory（WHOSIS_000001，取数 ${DATE}）`, sourceEn: `WHO Global Health Observatory (WHOSIS_000001, retrieved ${DATE})`, sourceUrl: 'https://www.who.int/data/gho/data/indicators/indicator-details/GHO/life-expectancy-at-birth-(years)', licenseZh: 'WHO GHO 数据通常按 CC BY-NC-SA 3.0 IGO 提供：仅非商业使用、署名 WHO、相同方式共享；商业使用需另行授权。', licenseEn: 'WHO GHO data typically CC BY-NC-SA 3.0 IGO: noncommercial, attribution, share-alike; commercial use requires separate permission.', methodZh: 'WHO GHO WHOSIS_000001 出生时预期寿命，2000 年起，多国序列。', methodEn: 'WHO GHO WHOSIS_000001 life expectancy at birth from 2000, multi-country series.', readZh: ['WHO 口径出生时预期寿命'], readEn: ['WHO life expectancy at birth'], limitsZh: ['与 World Bank WDI 同主题但口径和年份可能不同；仅非商业展示。'], limitsEn: ['Same topic as World Bank WDI with different definitions/years; noncommercial display only.'], series, sourceId: 'who' }, 'who-life-expectancy.json', rawText);
  } else console.log('WHO few series', series.length);
} catch (e) { console.log('WHO FAIL', e.message); }

// FRED TED spread as generic FRED source
try {
  const text = await get('https://fred.stlouisfed.org/graph/fredgraph.csv?id=TEDRATE');
  const lines = text.trim().split(/\r?\n/); const pts = [];
  for (let i = 1; i < lines.length; i++) { const p = lines[i].split(','); const v = Number(p[1]); if (/^\d{4}-\d{2}-\d{2}$/.test(p[0] || '') && Number.isFinite(v)) pts.push([p[0].slice(0, 7), Math.round(v * 100) / 100]); }
  if (pts.length > 20) add('fred-ted-spread', { group: 'global', titleZh: 'TED 利差（FRED）', titleEn: 'TED Spread (FRED)', shortZh: 'TED 利差', shortEn: 'TED Spread', unitZh: '百分点', unitEn: 'percentage points', frequency: 'monthly', sourceZh: `FRED（TEDRATE，取数 ${DATE}）`, sourceEn: `FRED (TEDRATE, retrieved ${DATE})`, sourceUrl: 'https://fred.stlouisfed.org/series/TEDRATE', licenseZh: 'FRED 引用条款；TED 利差为 3 个月 LIBOR 与 3 个月国债收益率之差，非商业展示并署名。', licenseEn: 'FRED citation terms; TED spread is 3M LIBOR minus 3M T-bill, noncommercial display with attribution.', methodZh: 'FRED 序列 TEDRATE 月度值（LIBOR - 国债）；空值不插值。', methodEn: 'FRED series TEDRATE monthly (LIBOR minus T-bill); nulls dropped.', readZh: ['银行间信用风险与流动性压力指标'], readEn: ['Interbank credit and liquidity stress gauge'], limitsZh: ['LIBOR 已逐步退出，历史序列仅供长期比较。'], limitsEn: ['LIBOR has been phased out; historical series for long-run comparison only.'], series: [{ key: 'usa', nameZh: '美国', nameEn: 'United States', unitZh: '百分点', unitEn: 'percentage points', points: pts }], sourceId: 'fred' }, 'fred-tedrate.csv', text);
} catch (e) { console.log('FRED TED FAIL', e.message); }

const ids = new Set(added.map((x) => x.id));
snap.indicators = [...snap.indicators.filter((x) => !ids.has(x.id)), ...added];
snap.note += ` 追加 BOC/Comtrade/WHO/FRED TED；2026-12-29 快照共 ${snap.indicators.length} 项。`;
fs.writeFileSync(SNAP, JSON.stringify(snap, null, 2) + '\n', 'utf8');
console.log('added', added.length, 'snapshot', snap.indicators.length, 'overall', snap.indicators.length + 29);