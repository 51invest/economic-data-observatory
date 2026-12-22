// Local QA for the sample prototype: console errors, all detail routes, screenshots.
const { createRequire } = require('node:module');
const req = createRequire('C:/Users/chenhua/Desktop/51invest/package.json');
const { chromium } = req('playwright');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const fileUrl = 'file:///' + path.join(ROOT, 'sample', 'data-observer-sample.html').replace(/\\/g, '/');
const shots = path.join(ROOT, '.preview', 'shots');
fs.mkdirSync(shots, { recursive: true });

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(fileUrl, { waitUntil: 'networkidle', timeout: 60000 }).catch((e) => errors.push('goto: ' + e.message));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(shots, '01-overview-desktop-light.png'), fullPage: false });
  await page.screenshot({ path: path.join(shots, '02-overview-desktop-full.png'), fullPage: true });

  const ids = await page.evaluate(() => IND.map(x => x.id));
  console.log('ids', ids.join(','));

  for (const id of ids) {
    await page.evaluate((i) => { location.hash = '#/i/' + i; }, id);
    await page.waitForTimeout(900);
    const hasCanvas = await page.locator('#detailChart canvas').count();
    const title = await page.locator('.detail-top h1').innerText().catch(() => 'N/A');
    console.log('detail', id, 'canvas', hasCanvas, 'title', title);
    if (!hasCanvas) errors.push('no canvas for ' + id);
    if (id === 'sse-composite') await page.screenshot({ path: path.join(shots, '03-detail-sse.png'), fullPage: true });
    if (id === 'fear-greed') await page.screenshot({ path: path.join(shots, '04-detail-fng.png'), fullPage: true });
    if (id === 't10y2y') await page.screenshot({ path: path.join(shots, '05-detail-t10y2y.png'), fullPage: false });
  }

  // language + dark
  await page.evaluate(() => { location.hash = '#/'; });
  await page.waitForTimeout(400);
  await page.click('#langBtn');
  await page.click('[data-theme-set="dark"]');
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(shots, '06-overview-desktop-en-dark.png'), fullPage: false });
  console.log('lang/theme', await page.evaluate(() => document.documentElement.dataset.lang + '/' + document.documentElement.dataset.theme));

  // back to zh light, mobile
  await page.click('#langBtn');
  await page.click('[data-theme-set="light"]');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(shots, '07-overview-mobile-light.png'), fullPage: false });
  await page.evaluate(() => { location.hash = '#/i/sse-composite'; });
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(shots, '08-detail-mobile-light.png'), fullPage: false });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log('mobile horizontal overflow px:', overflow);

  console.log('errors:', errors.length ? errors : 'none');
  await browser.close();
})();