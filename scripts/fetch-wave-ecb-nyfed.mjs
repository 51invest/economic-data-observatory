import fs from 'node:fs';
import crypto from 'node:crypto';
const root = 'C:/Users/chenhua/Desktop/51invest/content/economic-data-observatory';
const snapFile = root + '/data/snapshots/2026-12-29/indicators.json';
const snap = JSON.parse(fs.readFileSync(snapFile, 'utf8'));
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
const add = [];
{
  const text = fs.readFileSync(root + '/data/raw/2026-12-29/ecb-eurusd.csv', 'utf8');
  const lines = text.trim().split(/\r?\n/); const head = lines[0].split(','); const ti = head.indexOf('TIME_PERIOD'), vi = head.indexOf('OBS_VALUE'); const pts = [];
  for (let i = 1; i < lines.length; i++) { const p = lines[i].split(','); const d = p[ti], v = Number(p[vi]); if (/^\d{4}-\d{2}-\d{2}$/.test(d || '') && Number.isFinite(v)) pts.push([d, Math.round(v * 10000) / 10000]); }
  add.push({ id: 'ecb-eurusd', group: 'global', titleZh: '欧元兑美元汇率（ECB 参考汇率）', titleEn: 'Euro to US dollar reference rate (ECB)', shortZh: 'EUR/USD（ECB）', shortEn: 'EUR/USD (ECB)', unitZh: '美元/欧元', unitEn: 'USD per EUR', frequency: 'daily', sourceZh: 'European Central Bank（EXR/D.USD.EUR.SP00.A，API 取数 2026-12-29）', sourceEn: 'European Central Bank (EXR/D.USD.EUR.SP00.A, retrieved 2026-12-29)', sourceUrl: 'https://data.ecb.europa.eu/data/datasets/EXR/EXR.D.USD.EUR.SP00.A', licenseZh: 'ECB 免费复用政策，署名 European Central Bank。', licenseEn: 'ECB free reuse policy with attribution.', methodZh: 'ECB 欧元/美元日度参考汇率；空值不插值。', methodEn: 'ECB daily EUR/USD reference rate; nulls dropped.', readZh: ['1 欧元可兑换多少美元'], readEn: ['US dollars per euro'], limitsZh: ['仅反映 ECB 参考汇率，不含交易价差与离岸市场。'], limitsEn: ['ECB reference rate only; excludes spreads and offshore markets.'], chartType: 'line-area', series: [{ key: 'eurusd', nameZh: '欧元兑美元', nameEn: 'EUR/USD', unitZh: '美元/欧元', unitEn: 'USD per EUR', points: pts }], rawFile: 'data/raw/2026-12-29/ecb-eurusd.csv', rawSha256: sha(text), sourceId: 'ecb' });
  console.log('ECB', pts.length);
}
{
  const text = fs.readFileSync(root + '/data/raw/2026-12-29/nyfed-sofr.json', 'utf8'); const j = JSON.parse(text); const arr = j.refRates || [];
  const pts = arr.filter((x) => x.effectiveDate && Number.isFinite(Number(x.percentRate))).map((x) => [x.effectiveDate, Number(x.percentRate)]).sort((a, b) => a[0].localeCompare(b[0]));
  add.push({ id: 'nyfed-sofr', group: 'global', titleZh: '美国有担保隔夜融资利率（SOFR）', titleEn: 'Secured Overnight Financing Rate (SOFR)', shortZh: 'SOFR', shortEn: 'SOFR', unitZh: '%', unitEn: '%', frequency: 'daily', sourceZh: 'Federal Reserve Bank of New York（SOFR，API 取数 2026-12-29）', sourceEn: 'Federal Reserve Bank of New York (SOFR, retrieved 2026-12-29)', sourceUrl: 'https://www.newyorkfed.org/markets/reference-rates/sofr', licenseZh: '纽约联储公开市场参考利率，署名 NY Fed。', licenseEn: 'Federal Reserve Bank of New York reference rate with attribution.', methodZh: 'SOFR 日度有效利率（%）；空值不插值。', methodEn: 'Daily effective SOFR rate (%); nulls dropped.', readZh: ['美国货币市场短期融资基准利率'], readEn: ['US overnight Treasury repo financing benchmark'], limitsZh: ['只代表有担保隔夜市场，不等同于政策利率或全部融资成本。'], limitsEn: ['Covers secured overnight repo only; not the policy rate or all funding costs.'], chartType: 'line-area', series: [{ key: 'usa', nameZh: '美国 SOFR', nameEn: 'US SOFR', unitZh: '%', unitEn: '%', points: pts }], rawFile: 'data/raw/2026-12-29/nyfed-sofr.json', rawSha256: sha(text), sourceId: 'nyfed' });
  console.log('NYFED', pts.length);
}
const ids = new Set(add.map((x) => x.id));
snap.indicators = [...snap.indicators.filter((x) => !ids.has(x.id)), ...add];
snap.note = snap.note + ' 追加 ECB EUR/USD 与 NYFed SOFR；2026-12-29 快照共 ' + snap.indicators.length + ' 项。';
fs.writeFileSync(snapFile, JSON.stringify(snap, null, 2) + '\n', 'utf8');
console.log('snapshot', snap.indicators.length, 'overall', snap.indicators.length + 29);