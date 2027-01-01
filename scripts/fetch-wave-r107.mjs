// Wave R107 (2027-01-01): Wikimedia Pageviews expansion (closes the R105 outstanding item).
// Existing wikimedia-econ-attention-en/zh cover 6 topics each (inflation, recession, unemployment, tariff, bitcoin, gold).
// This wave adds a second set of 6 economic topics per language: interest rate, GDP, stock market, central bank,
// economic growth, financial crisis — monthly 2015-07..2026-11 (137 complete months). CC0 1.0; only raw views, no smoothing.
// Wikimedia REST API is unreachable directly from this local host; when HTTPS_PROXY is set (e.g. http://127.0.0.1:7890)
// the script uses curl via that proxy (official REST API, no scraping). Run: $env:HTTPS_PROXY='http://127.0.0.1:7890'; node scripts/fetch-wave-r107.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2027-01-01';
const RAW = path.join(ROOT, 'data', 'raw', DATE);
fs.mkdirSync(RAW, { recursive: true });
const UA = '51invest Data Observatory (research@51invest.com)';
const PROXY = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '';
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url) {
  if (PROXY) {
    const out = execFileSync('curl.exe', ['-sS', '-L', '--fail', '--compressed', '--max-time', '60', '-x', PROXY, '-H', `User-Agent: ${UA}`, url], { maxBuffer: 32 * 1024 * 1024, encoding: 'utf8' });
    return JSON.parse(out);
  }
  let last;
  for (let i = 1; i <= 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) { last = e; if (i < 3) await sleep(1000 * i); }
  }
  throw new Error(`${url}: ${last?.message || last}`);
}

const TOPICS = {
  en: [
    ['Interest_rate', 'interest-rate', '利率', 'Interest rate'],
    ['Gross_domestic_product', 'gdp', '国内生产总值（GDP）', 'Gross domestic product'],
    ['Stock_market', 'stock-market', '股票市场', 'Stock market'],
    ['Central_bank', 'central-bank', '中央银行', 'Central bank'],
    ['Economic_growth', 'economic-growth', '经济增长', 'Economic growth'],
    ['Financial_crisis', 'financial-crisis', '金融危机', 'Financial crisis']
  ],
  zh: [
    ['利率', 'interest-rate', '利率', 'Interest rate'],
    ['国内生产总值', 'gdp', '国内生产总值（GDP）', 'Gross domestic product'],
    ['股市', 'stock-market', '股市', 'Stock market'],
    ['中央银行', 'central-bank', '中央银行', 'Central bank'],
    ['经济增长', 'economic-growth', '经济增长', 'Economic growth'],
    ['金融危机', 'financial-crisis', '金融危机', 'Financial crisis']
  ]
};
const START = '20150701', END = '20261101'; // complete months 2015-07..2026-11 (137 points per series)
const archive = { fetchedAt: new Date().toISOString(), api: 'https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article', start: '2015-07', end: '2026-11', viaProxy: !!PROXY, responses: {} };
const indicators = [];

for (const lang of ['en', 'zh']) {
  const series = [];
  for (const [apiTitle, key, nameZh, nameEn] of TOPICS[lang]) {
    const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/${lang}.wikipedia/all-access/user/${encodeURIComponent(apiTitle)}/monthly/${START}/${END}`;
    const j = await fetchJson(url);
    const items = j.items || [];
    const pts = items.map((it) => {
      const ts = String(it.timestamp);
      return [`${ts.slice(0, 4)}-${ts.slice(4, 6)}`, Number(it.views)];
    }).filter(([m]) => /^\d{4}-\d{2}$/.test(m));
    series.push({ key, nameZh: `${nameZh}（${lang === 'en' ? '英文维基' : '中文维基'}）`, nameEn: `${nameEn} (${lang === 'en' ? 'English Wikipedia' : 'Chinese Wikipedia'})`, unitZh: '月浏览量（次）', unitEn: 'monthly pageviews', points: pts });
    archive.responses[`${lang}:${key}`] = { lang, apiTitle, url, items };
  }
  const langZh = lang === 'en' ? '英文' : '中文';
  const langEn = lang === 'en' ? 'English' : 'Chinese';
  const topicZh = TOPICS[lang].map((t) => t[2]).join('、');
  const topicEn = TOPICS[lang].map((t) => t[3]).join(', ');
  const id = `wikimedia-econ-attention-${lang}-2`;
  indicators.push({
    id, group: 'society', frequency: 'monthly', chartType: 'line',
    titleZh: `维基百科经济金融词条月浏览量 II（${langZh}维基：${topicZh}，2015-07–2026-11）`,
    titleEn: `Wikipedia monthly pageviews for economic & financial topics II (${langEn} Wikipedia: ${topicEn}; Jul 2015–Nov 2026)`,
    shortZh: `维基经济关注度 II（${langZh}）`, shortEn: `Wikipedia econ attention II (${langEn})`,
    unitZh: '月浏览量（次）', unitEn: 'monthly pageviews',
    sourceZh: `Wikimedia Foundation — Pageviews API (per-article monthly pageviews, ${lang}.wikipedia, user access)`,
    sourceEn: `Wikimedia Foundation — Pageviews API (per-article monthly pageviews, ${lang}.wikipedia, user access)`,
    sourceUrl: 'https://api.wikimedia.org/wiki/API:Pageviews',
    licenseZh: 'CC0 1.0 公共领域贡献（Wikimedia Pageviews API 数据）；署名 Wikimedia Foundation 为礼貌性来源标注；原始 JSON 归档并记录 sha256。',
    licenseEn: 'CC0 1.0 public domain dedication (Wikimedia Pageviews API data); Wikimedia Foundation credited as a courtesy; raw JSON archived with sha256.',
    methodZh: `Wikimedia REST API per-article monthly pageviews 原始值：${lang}.wikipedia，all-access，user，6 个经济金融词条；${START.slice(0, 4)}-${START.slice(4, 6)} 至 ${END.slice(0, 4)}-${END.slice(4, 6)}（137 个完整月）；保留整数，不插值、不滚动平均。`,
    methodEn: `Raw per-article monthly pageviews from the Wikimedia REST API: ${lang}.wikipedia, all-access, user, 6 economic/financial articles; ${START.slice(0, 4)}-${START.slice(4, 6)} to ${END.slice(0, 4)}-${END.slice(4, 6)} (137 complete months); integers preserved, no interpolation or smoothing.`,
    readZh: ['页面浏览量是公众关注度的代理变量，不等于经济预期或交易行为；把它与同主题的官方统计（CPI、GDP、失业率、政策利率）并读，可观察注意力领先/同步/滞后于数据发布。'],
    readEn: ['Pageviews proxy public attention, not economic expectations or trading behaviour; read with official statistics on the same topic (CPI, GDP, unemployment, policy rates) to see whether attention leads, coincides with or lags data releases.'],
    limitsZh: ['只统计维基百科桌面与移动网页的用户访问，不含 API 与爬虫；词条标题固定，重定向、拆分或改名会造成口径断点；关注度受新闻事件、搜索排名与机器人/批量访问影响，不能单独作为因果证据；2015-07 前无本序列。'],
    limitsEn: ['Covers Wikipedia user pageviews only (no API or crawler traffic); fixed article titles mean redirects, splits or renames can create breaks; attention is driven by news, search ranking and automated/bulk traffic and is not causal on its own; no data before Jul 2015 in this series.'],
    series, sourceId: 'wikimedia', code: 'Wikimedia Pageviews API / per-article monthly',
    rawFile: '', rawSha256: ''
  });
}

const rawName = 'wikimedia-pageviews-extended.json';
const rawBuf = Buffer.from(JSON.stringify(archive, null, 2) + '\n');
fs.writeFileSync(path.join(RAW, rawName), rawBuf);
const rawInfo = { rawFile: `data/raw/${DATE}/${rawName}`, rawSha256: sha256(rawBuf) };
for (const ind of indicators) { ind.rawFile = rawInfo.rawFile; ind.rawSha256 = rawInfo.rawSha256; }

const snapPath = path.join(ROOT, 'data', 'snapshots', DATE, 'indicators.json');
const prev = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
const prevList = (prev.indicators || []).filter((x) => !indicators.some((n) => n.id === x.id));
const merged = { ...prev, retrievedAt: new Date().toISOString(), indicators: [...prevList, ...indicators] };
fs.writeFileSync(snapPath, JSON.stringify(merged, null, 2) + '\n');
console.log(`R107 merged ${indicators.length} Wikimedia indicators into ${path.relative(ROOT, snapPath)}; snapshot total ${merged.indicators.length}`);
for (const ind of indicators) console.log(' -', ind.id, ind.series.length, 'series', ind.series.reduce((n, s) => n + s.points.length, 0), 'points', ind.series[0].points[0][0], '..', ind.series[0].points.at(-1)[0]);
