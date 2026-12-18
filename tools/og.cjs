/* Draws og.jpg, the 1200 by 630 picture a link to the site unfurls with. */
const { chromium } = require(process.env.DT_PLAYWRIGHT || 'playwright');
const DT_ROOT = require('path').resolve(__dirname, '..');
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error') console.log('console error:', m.text()); });
  await page.goto(process.env.DT_OG || 'http://127.0.0.1:4821/tools/og.html', { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => window.__ogReady === true, null, { timeout: 30000 }).catch(() => {});
  const ok = await page.evaluate(() => {
    const t = window.__og; if (!t || !window.__ogReady) return false;
    t.tick(16, 320); return true;
  });
  if (!ok) { console.log('OG FAILED: the town did not mount'); await browser.close(); process.exit(1); }
  await page.screenshot({ path: DT_ROOT + '/og.jpg', type: 'jpeg', quality: 90, timeout: 90000 });
  console.log('OG DONE');
  await browser.close();
})().catch((e) => { console.log('OG ERROR', e.message); process.exit(1); });
