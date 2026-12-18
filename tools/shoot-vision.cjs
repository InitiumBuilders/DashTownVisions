// Pictures of /vision, one per section, at desktop and phone size, with every console error and a layout audit.
// usage: node tools/shoot-vision.cjs <tag> [d|m]     (output: shots/vision-<tag>-<size>-<nn>.png)
const fs = require('fs');
const { chromium } = require(process.env.DT_PLAYWRIGHT || 'playwright');
const DT_ROOT = require('path').resolve(__dirname, '..');
const ROOT = (process.env.DT_URL || 'http://127.0.0.1:4821/') + 'vision';
const OUT = DT_ROOT + '/shots/';
const tag = process.argv[2] || 'now', which = process.argv[3] || 'dm';
const SIZES = [{ n: 'd', w: 1440, h: 900, s: 1 }, { n: 'm', w: 390, h: 844, s: 2 }];
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const vp of SIZES) {
    if (which.indexOf(vp.n) < 0) continue;
    const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: vp.s, isMobile: vp.n === 'm', hasTouch: vp.n === 'm' });
    const page = await ctx.newPage(), errs = [];
    page.on('pageerror', e => errs.push(String(e)));
    page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
    page.on('requestfailed', r => errs.push('failed: ' + r.url()));
    await page.goto(ROOT, { waitUntil: 'load' });
    await page.waitForTimeout(3500);
    const audit = await page.evaluate(() => {
      const W = document.documentElement.clientWidth, wide = [];
      document.querySelectorAll('body *').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > W + 1 && getComputedStyle(el).position !== 'fixed') wide.push(el.tagName + '.' + el.className.toString().slice(0, 30) + ' ' + Math.round(r.right)); });
      const small = [];
      document.querySelectorAll('p,li,dd,dt,a,span,button,figcaption').forEach(el => { const fsz = parseFloat(getComputedStyle(el).fontSize); if (el.offsetParent && el.textContent.trim().length > 20 && fsz < 15.5) small.push(el.tagName + '.' + el.className.toString().slice(0, 24) + ' ' + fsz); });
      const secs = [...document.querySelectorAll('header.sv-hero,section')].map(s => [s.id || s.className.slice(0, 16), Math.round(s.offsetTop), Math.round(s.offsetHeight)]);
      return { H: document.documentElement.scrollHeight, wide: wide.slice(0, 12), small: [...new Set(small)].slice(0, 20), secs, ch: document.querySelectorAll('.sv-chapters li').length };
    });
    console.log(vp.n, JSON.stringify(audit));
    let i = 0;
    for (const s of audit.secs) {
      await page.evaluate(y => window.scrollTo(0, y), Math.max(0, s[1] - 10));
      await page.waitForTimeout(1600);
      await page.screenshot({ path: OUT + 'vision-' + tag + '-' + vp.n + '-' + String(i++).padStart(2, '0') + '.png' });
    }
    console.log(vp.n, 'errors:', errs.length ? errs.join(' | ') : 'none');
    await ctx.close();
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
