// Pictures of the page, section by section, at a desktop, a tablet and a phone size.
// usage: node tools/shoot.cjs <tag> [d|t|m, any mix]      (output: shots/<tag>-<size>-<n>.png)
//   PLAN=1    make a few choices and take a seat first, so the pictures show a town somebody built
//   NOGL=1    the page as a device with no WebGL gets it
//   REDUCE=1  the page with motion turned down
//   FILM=1    the film opens the page, as it does on a first visit (without it the pictures skip the film)
//   W=1100 H=800  one custom size, named c
//   ONLY=0,3  only those stops
const fs = require('fs');
const { chromium } = require(process.env.DT_PLAYWRIGHT || 'playwright');
const DT_ROOT = require('path').resolve(__dirname, '..');
const ROOT = process.env.DT_URL || 'http://127.0.0.1:4821/';
const OUT = DT_ROOT + '/shots/';
const tag = process.argv[2] || 'now', which = process.argv[3] || 'dm';
const STOPS = ['#top', '#town', '#townhall', '#bench', '#yours', '.rules-h', '#status', '.closing'];
const SIZES = [{ n: 'd', w: 1440, h: 900, s: 1 }, { n: 't', w: 820, h: 1180, s: 1 }, { n: 'm', w: 390, h: 844, s: 2 }];
if (process.env.W && process.env.H) SIZES.push({ n: 'c', w: +process.env.W, h: +process.env.H, s: 1 });

let failed = 0;
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const vp of SIZES) {
    if (which.indexOf(vp.n) < 0) continue;
    const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: vp.s, isMobile: vp.n === 'm', hasTouch: vp.n === 'm',
      reducedMotion: process.env.REDUCE === '1' ? 'reduce' : 'no-preference' });
    if (process.env.FILM !== '1') await ctx.addInitScript(() => { try { sessionStorage.setItem('dashtown.film', 'seen'); } catch (e) {} });
    if (process.env.NOGL === '1') await ctx.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (t) { return /webgl/i.test(String(t)) ? null : g.apply(this, arguments); }; });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push(String(e)));
    page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
    await page.goto(ROOT, { waitUntil: 'load' });
    await page.waitForTimeout(3800);
    if (process.env.PLAN === '1') {
      const rows = page.locator('#props .prop');
      const picks = [[0, 'yes'], [1, 'yes'], [3, 'yes'], [5, 'no'], [8, 'abstain']];
      for (const p of picks) { if (p[0] < await rows.count()) await rows.nth(p[0]).locator('[data-v="' + p[1] + '"]').click(); }
      await page.fill('#townName', 'Lantern Hill'); await page.fill('#seatMn', '12'); await page.fill('#seatEvo', '3');
      await page.waitForTimeout(900);
    }
    const info = await page.evaluate(() => ({ inst: (window.DashTown && DashTown.instances.length) || 0, h: document.documentElement.scrollHeight,
      ow: document.documentElement.scrollWidth - document.documentElement.clientWidth, nogl: document.querySelectorAll('.no-gl').length }));
    console.log(vp.n, vp.w + 'x' + vp.h, JSON.stringify(info));
    /* hold the engines' own loops: on the capture GPU they starve the screenshot. Each frame below is stepped by hand. */
    await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; (window.DashTown && DashTown.instances || []).forEach(t => t.stop()); });
    let i = 0;
    for (const sel of STOPS) {
      if (process.env.ONLY && process.env.ONLY.split(',').map(Number).indexOf(i) < 0) { i++; continue; }
      const ok = await page.evaluate((q) => { const el = document.querySelector(q); if (!el) return false;
        window.scrollTo(0, q === '#top' ? 0 : Math.max(0, el.getBoundingClientRect().top + scrollY - 70)); return true; }, sel);
      if (!ok) { console.log('missing', sel); i++; continue; }
      await page.waitForTimeout(1500);
      /* the capture GPU is slow: step every engine forward by hand so the frame shows a settled moment */
      await page.evaluate((ff) => { (window.DashTown && DashTown.instances || []).forEach(t => t.tick(16, ff)); }, +(process.env.FF || 140));
      await page.waitForTimeout(300);
      /* a slow frame on the capture GPU should cost one picture, not the run */
      try { await page.screenshot({ path: OUT + tag + '-' + vp.n + '-' + i + '.png', timeout: 120000 }); } catch (e) { failed++; console.log('SHOT FAILED', vp.n, i, sel); }
      i++;
    }
    if (errs.length) console.log(vp.n, 'CONSOLE:', errs.slice(0, 6).join(' | '));
    await ctx.close();
  }
  await browser.close();
  console.log(failed ? 'SHOTS DONE WITH ' + failed + ' MISSING' : 'SHOTS DONE', tag);
})().catch(e => { console.error(e); process.exit(1); });
