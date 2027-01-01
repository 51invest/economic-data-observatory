// Wave R108 (2027-01-01): correct Wikimedia monthly pageviews coverage through the complete December 2026 month.
// R107 requested monthly ranges ending 2026-11-01, which returns 2026-11 as a partial month (1 day) and omits 2026-12.
// This script re-fetches all 24 articles (4 indicators x 6 topics) from the official Wikimedia REST API using
// 2015-07-01 .. 2026-12-31 (complete months), replaces the 4 snapshot indicators with 138-month series, and archives raw JSON.
// Requires HTTPS_PROXY (http://127.0.0.1:7890) because wikimedia.org is unreachable directly on this host.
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

function fetchJson(url) {
  if (PROXY) {
    const out = execFileSync('curl.exe', ['-sS', '-L', '--fail', '--compressed', '--max-time', '60', '-x', PROXY, '-H', `User-Agent: ${UA}`, url], { maxBuffer: 32 * 1024 * 1024, encoding: 'utf8' });
    return JSON.parse(out);
  }
  throw new Error('HTTPS_PROXY is required for Wikimedia requests on this host');
}

// Order and keys match the existing snapshot indicators. First set: inflation..gold; second set: interest-rate..financial-crisis.
const SETS = [
  {
    enId: 'wikimedia-econ-attention-en', zhId: 'wikimedia-econ-attention-zh', suffix: '',
    topics: {
      en: [
        ['Inflation', 'inflation', '通货膨胀', 'Inflation'],
        ['Recession', 'recession', '经济衰退', 'Recession'],
        ['Unemployment', 'unemployment', '失业', 'Unemployment'],
        ['Tariff', 'tariff', '关税', 'Tariff'],
        ['Bitcoin', 'bitcoin', '比特币', 'Bitcoin'],
        ['Gold', 'gold', '黄金', 'Gold']
      ],
      zh: [
        ['通货膨胀', 'inflation', '通货膨胀', 'Inflation'],
        ['经济衰退', 'recession', '经济衰退', 'Recession'],
        ['失业', 'unemployment', '失业', 'Unemployment'],
        ['关税', 'tariff', '关税', 'Tariff'],
        ['比特币', 'bitcoin', '比特币', 'Bitcoin'],
        ['黄金', 'gold', '黄金', 'Gold']
      ]
    }
  },
  {
    enId: 'wikimedia-econ-attention-en-2', zhId: 'wikimedia-econ-attention-zh-2', suffix: '-2',
    topics: {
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
    }
  }
];
const START = '20150701', END = '20261231';
const archive = { fetchedAt: new Date().toISOString(), api: 'https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article', start: '2015-07', end: '2026-12', completeMonths: 138, viaProxy: !!PROXY, note: 'Monthly endpoint returns a partial month when the end date is mid-month; 2026-12-31 yields complete November and December 2026.', responses: {} };
const updatedById = new Map();

for (const set of SETS) {
  for (const lang of ['en', 'zh']) {
    const series = [];
    for (const [apiTitle, key, nameZh, nameEn] of set.topics[lang]) {
      const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/${lang}.wikipedia/all-access/user/${encodeURIComponent(apiTitle)}/monthly/${START}/${END}`;
      const j = fetchJson(url);
      const items = (j.items || []).slice().sort((a, b) => String(a.timestamp).localeCompare(String(b.timestamp)));
      const pts = items.map((it) => { const ts = String(it.timestamp); return [`${ts.slice(0, 4)}-${ts.slice(4, 6)}`, Number(it.views)]; }).filter(([m]) => /^\d{4}-\d{2}$/.test(m));
      if (pts.length !== 138) throw new Error(`${lang}:${key} expected 138 months, got ${pts.length}`);
      series.push({ key, nameZh: set.suffix ? `${nameZh}（${lang === 'en' ? '英文维基' : '中文维基'}）` : nameZh, nameEn: set.suffix ? `${nameEn} (${lang === 'en' ? 'English Wikipedia' : 'Chinese Wikipedia'})` : nameEn, unitZh: '月浏览量（次）', unitEn: 'monthly pageviews', points: pts });
      archive.responses[`${lang}:${key}${set.suffix}`] = { lang, apiTitle, url, items };
      console.log('fetched', lang, key + set.suffix, pts.length, pts.at(-1).join(':'));
    }
    const langZh = lang === 'en' ? '英文' : '中文';
    const topicZh = set.topics[lang].map((t) => t[2]).join('、');
    const topicEn = set.topics[lang].map((t) => t[3]).join(', ');
    const id = lang === 'en' ? set.enId : set.zhId;
    let prev = null;
    const snapDirs = fs.readdirSync(path.join(ROOT, 'data', 'snapshots')).sort().reverse();
    for (const d of snapDirs) {
      const f = path.join(ROOT, 'data', 'snapshots', d, 'indicators.json');
      if (!fs.existsSync(f)) continue;
      prev = (JSON.parse(fs.readFileSync(f, 'utf8')).indicators || []).find((x) => x.id === id);
      if (prev) break;
    }
    if (!prev) throw new Error(`existing indicator not found: ${id}`);
    const ind = {
      ...prev,
      titleZh: prev.titleZh.replace(/2015–2026$/, '2015-07–2026-12').replace(/2015-07–2026-11/g, '2015-07–2026-12'),
      titleEn: prev.titleEn.replace(/Nov 2026/g, 'Dec 2026').replace(/2015–2026/g, 'Jul 2015–Dec 2026').replace(/2015-07–2026-11/g, '2015-07–2026-12'),
      methodZh: `Wikimedia REST API per-article monthly pageviews 原始值：${lang}.wikipedia，all-access，user，6 个经济金融词条；2015-07 至 2026-12（138 个完整月）；保留整数，不插值、不滚动平均。`,
      methodEn: `Raw per-article monthly pageviews from the Wikimedia REST API: ${lang}.wikipedia, all-access, user, 6 economic/financial articles; Jul 2015 to Dec 2026 (138 complete months); integers preserved, no interpolation or smoothing.`,
      series,
      rawFile: `data/raw/${DATE}/wikimedia-pageviews-all-2026-12.json`
    };
    updatedById.set(id, ind);
  }
}

const rawName = 'wikimedia-pageviews-all-2026-12.json';
const rawBuf = Buffer.from(JSON.stringify(archive, null, 2) + '\n');
fs.writeFileSync(path.join(RAW, rawName), rawBuf);
const rawInfo = { rawFile: `data/raw/${DATE}/${rawName}`, rawSha256: sha256(rawBuf) };
for (const ind of updatedById.values()) ind.rawSha256 = rawInfo.rawSha256;

const snapPath = path.join(ROOT, 'data', 'snapshots', DATE, 'indicators.json');
const prev = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
const prevList = (prev.indicators || []).filter((x) => !updatedById.has(x.id));
const merged = { ...prev, retrievedAt: new Date().toISOString(), indicators: [...prevList, ...updatedById.values()] };
fs.writeFileSync(snapPath, JSON.stringify(merged, null, 2) + '\n');
console.log(`R108 updated ${updatedById.size} Wikimedia indicators (138 months each); snapshot total ${merged.indicators.length}`);
