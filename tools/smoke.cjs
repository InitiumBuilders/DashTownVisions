// Press every button on the page and check that each does what its label says, against the numbers the page was given.
// usage: node tools/smoke.cjs      (reads DT_URL; prints one line per check, then SMOKE OK or SMOKE FAILED)
const fs = require('fs');
const { chromium } = require(process.env.DT_PLAYWRIGHT || 'playwright');
const DT_ROOT = require('path').resolve(__dirname, '..');
const ROOT = process.env.DT_URL || 'http://127.0.0.1:4821/';
const ORIGIN = new URL(ROOT).origin;
const GL = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const SIZE = { width: 1280, height: 860 };
const wait = ms => new Promise(r => setTimeout(r, ms));
const num = x => Math.round(x).toLocaleString('en-US');
const errs = [];
let bad = 0;
function ok(name, pass, extra) { console.log((pass ? 'ok   ' : 'FAIL ') + name + (extra ? ' · ' + extra : '')); if (!pass) bad++; }
async function open(ctx, url, ms) {
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
  await p.goto(url, { waitUntil: 'load' });
  /* the first read of the chain can take a few seconds on the live site: wait until the page has its answer, then let it settle */
  await p.waitForFunction(() => { const t = document.getElementById('liveText'); return !t || t.textContent !== 'Reading the chain'; }, null, { timeout: 40000 }).catch(() => {});
  await wait(ms || 4200); return p;
}

(async () => {
  const browser = await chromium.launch({ args: GL });
  /* every check before the film's own meets the page as a visitor who has already seen the film this visit */
  const bare = browser.newContext.bind(browser);
  browser.newContext = async (o) => { const c = await bare(o); await c.addInitScript(() => { try { sessionStorage.setItem('dashtown.film', 'seen'); } catch (e) {} }); return c; };
  const ctx = await browser.newContext({ viewport: SIZE, acceptDownloads: true });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: ORIGIN });
  const page = await open(ctx, ROOT);
  const gov = await page.evaluate(() => fetch('/api/gov', { headers: { accept: 'application/json' } }).then(r => r.json()));
  const n = gov.proposals.length;

  /* ── the town is the chain's own numbers ── */
  const s = await page.evaluate(() => ({ inst: (window.DashTown && DashTown.instances || []).length, nogl: document.querySelectorAll('.no-gl').length,
    c: window.DashTown && DashTown.instances[0] ? DashTown.instances[0].counts : null }));
  ok('the town and the hall draw', s.inst === 2 && s.nogl === 0, 'scenes ' + s.inst);
  ok('the town has a house for each masternode, a tower for each evonode and a lot for each proposal',
    !!s.c && s.c.regular === gov.regular && s.c.evo === gov.evo && s.c.lots === n, JSON.stringify(s.c));
  const facts = await page.evaluate(() => ['fHouses', 'fTowers', 'fLots', 'fBudget'].map(id => document.getElementById(id).textContent));
  ok('the four numbers under the title are the chain\'s own', facts.join('|') === [gov.regular, gov.evo, n, Math.floor(gov.budget)].map(num).join('|'), facts.join(' · '));
  const plan = await page.evaluate(() => {
    const sum = k => [].reduce.call(document.querySelectorAll('#plan .part[data-k="' + k + '"] path'), (a, p) => a + Number(p.getAttribute('pathLength')), 0);
    const ring = [].filter.call(document.querySelectorAll('#plan .part[data-k="hall"] circle'), c => c.getAttribute('pathLength'))[0];
    return { houses: sum('houses'), towers: sum('towers'), lots: ring ? Number(ring.getAttribute('pathLength')) : 0 };
  });
  ok('the plan has one mark for each house, tower and lot', plan.houses === gov.regular && plan.towers === gov.evo && plan.lots === n, JSON.stringify(plan));
  await page.click('#places .dd-row[data-place="towers"]');
  ok('a place lights its part of the plan', await page.evaluate(() => document.querySelector('#places .dd-row[data-place="towers"]').getAttribute('aria-pressed') === 'true' &&
    document.querySelector('#plan .part[data-k="towers"]').classList.contains('on') && document.getElementById('plan').classList.contains('pick')));

  /* ── the ballot ── */
  const b0 = await page.evaluate(() => ({ rows: document.querySelectorAll('#props .prop').length, shown: document.querySelectorAll('#props .prop:not([hidden])').length,
    paid: document.querySelectorAll('#props .st.paid').length, tile: document.getElementById('rPaid').textContent, more: !document.getElementById('moreBtn').hidden }));
  ok('the ballot lists every proposal and first shows twelve', b0.rows === n && b0.shown === Math.min(12, n) && b0.more === (n > 12) && String(b0.paid) === b0.tile, JSON.stringify(b0));
  const inv = await page.evaluate(g => {
    const st = DashRound.settle(g, null); let sum = 0, sound = true;
    st.rows.forEach(r => { if (r.paid) { sum += r.p.ask; if (!(r.pass && r.payable)) sound = false; } if (r.pass !== (r.net >= g.line)) sound = false; });
    return { sound: sound && sum <= g.budget + 1e-6, sum: Math.round(sum * 100) / 100, count: st.count };
  }, gov);
  ok('what would be paid has the lead, sits in its payment window and fits the budget', inv.sound && String(inv.count) === b0.tile, inv.count + ' paid, ' + inv.sum + ' of ' + gov.budget + ' DASH');
  if (n > 12) { await page.click('#moreBtn'); ok('Show all opens the whole list', await page.evaluate(() => document.querySelectorAll('#props .prop:not([hidden])').length) === n); }
  await page.click('#filters [data-f="paid"]');
  const f1 = await page.evaluate(() => ({ shown: document.querySelectorAll('#props .prop:not([hidden])').length, count: document.getElementById('nPaid').textContent }));
  ok('Would be paid shows only those proposals', String(f1.shown) === f1.count && f1.shown === b0.paid, JSON.stringify(f1));
  await page.click('#filters [data-f="all"]');

  /* ── a plan: three choices, a name and a seat ── */
  if (n >= 3) {
    const h = await page.evaluate(() => [].map.call(document.querySelectorAll('#props .prop'), li => li.getAttribute('data-hash')));
    const rows = page.locator('#props .prop');
    await rows.nth(0).locator('[data-v="yes"]').click(); await rows.nth(1).locator('[data-v="no"]').click(); await rows.nth(2).locator('[data-v="abstain"]').click(); await wait(400);
    const v = await page.evaluate(() => ({ mine: document.getElementById('nMine').textContent, hash: location.hash, plan: document.getElementById('planNote').textContent,
      cmds: document.getElementById('cmdText').textContent.split('\n').sort(), on: [].map.call(document.querySelectorAll('#props [aria-pressed="true"]'), b => b.getAttribute('data-v')).join(',') }));
    const want = [h[0] + ' funding yes', h[1] + ' funding no', h[2] + ' funding abstain'].map(x => 'gobject vote-many ' + x).sort();
    ok('yes, no and abstain are kept, counted and written as commands', v.mine === '3' && /^#plan=[0-9a-f]{8}[yna](\.[0-9a-f]{8}[yna]){2}$/.test(v.hash) && /^Yes to 1 proposal/.test(v.plan) &&
      v.on === 'yes,no,abstain' && JSON.stringify(v.cmds) === JSON.stringify(want), v.plan);
    await rows.nth(1).locator('[data-v="no"]').click(); await wait(300);
    ok('pressing a choice again takes it back', await page.evaluate(() => document.getElementById('nMine').textContent === '2' && document.getElementById('cmdText').textContent.split('\n').length === 2));

    await page.fill('#townName', 'Aurora'); await wait(700);
    const nm = await page.evaluate(() => ({ plan: document.getElementById('planNote').textContent, hash: location.hash }));
    ok('the town takes a name', /^Aurora says yes to 1 proposal/.test(nm.plan) && /&town=Aurora$/.test(nm.hash), nm.plan);

    const boxes = await page.evaluate(() => DashTown.instances[0].counts.boxes);
    await page.fill('#seatMn', '7'); await page.fill('#seatEvo', '2'); await wait(700);
    const st = await page.evaluate(() => ({ note: document.getElementById('seatNote').textContent, kept: localStorage.getItem('dashtown.seat'), hash: location.hash, boxes: DashTown.instances[0].counts.boxes }));
    ok('a seat counts its votes, lights its own nodes and stays out of the link', /^With your 15 votes cast this way/.test(st.note) && st.kept === '{"mn":7,"evo":2}' &&
      !/[0-9]|seat/.test(st.hash.replace(/plan=[^&]*/, '')) && st.boxes === boxes + 18, st.note + ' · ' + (st.boxes - boxes) + ' lights added');

    await page.click('#copyBtn'); await wait(400);
    const cp = await page.evaluate(async () => ({ label: document.querySelector('#copyBtn span').textContent, clip: await navigator.clipboard.readText().catch(() => '(unreadable)'), href: location.href }));
    ok('Copy link puts the link on the clipboard', cp.label === 'Link copied' && cp.clip === cp.href, cp.label + ' · ' + cp.clip);
    await page.click('#cmdBtn'); await wait(400);
    const cc = await page.evaluate(async () => ({ label: document.querySelector('#cmdBtn span').textContent, clip: await navigator.clipboard.readText().catch(() => '(unreadable)'),
      open: document.getElementById('cmds').open, text: document.getElementById('cmdText').textContent }));
    ok('Copy commands puts the commands on the clipboard and shows them', cc.label === '2 lines copied' && cc.clip === cc.text && cc.open, cc.label);

    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click('#saveBtn')]);
    const file = DT_ROOT + '/shots/smoke-' + dl.suggestedFilename(); fs.mkdirSync(DT_ROOT + '/shots', { recursive: true });
    await dl.saveAs(file);
    const size = fs.statSync(file).size, sig = fs.readFileSync(file).slice(1, 4).toString();
    ok('Save picture saves a picture of the town', dl.suggestedFilename() === 'dash-town-aurora.png' && sig === 'PNG' && size > 20000, dl.suggestedFilename() + ' ' + size + ' bytes');
    const [cal] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('#calBtn')]);
    const calFile = DT_ROOT + '/shots/smoke-' + cal.suggestedFilename(); await cal.saveAs(calFile);
    const ics = fs.readFileSync(calFile, 'utf8'), calL = await page.evaluate(() => document.querySelector('#calBtn span').textContent);
    const utc = t => new Date(t).toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z';
    ok('the deadline goes into a calendar as a file made on the page', cal.suggestedFilename() === 'dash-vote-' + gov.superblock + '.ics' && /^BEGIN:VCALENDAR\r\n/.test(ics) &&
      (ics.match(/BEGIN:VEVENT/g) || []).length === 2 && ics.indexOf('DTSTART:' + utc(gov.cutoffTs)) > 0 && ics.split('\r\n').every(l => l.length <= 75) && calL === 'Calendar file saved',
      cal.suggestedFilename() + ' · ' + calL);

    /* the same browser opens the page again: the plan is still there, and it is nobody's but the visitor's */
    await page.reload({ waitUntil: 'load' }); await wait(3200);
    const back = await page.evaluate(() => ({ name: document.getElementById('townName').value, mine: document.getElementById('nMine').textContent, mn: document.getElementById('seatMn').value,
      evo: document.getElementById('seatEvo').value, sent: !document.getElementById('sharedNote').hidden }));
    ok('the plan is still there when the page is opened again', back.name === 'Aurora' && back.mine === '2' && back.mn === '7' && back.evo === '2' && !back.sent, JSON.stringify(back));

    /* another browser opens the link: the same town, no seat, and markup in a name stays text */
    const ctx2 = await browser.newContext({ viewport: SIZE });
    const p2 = await open(ctx2, ROOT + '#plan=' + h[0].slice(0, 8) + 'y.' + h[2].slice(0, 8) + 'a.zzzzzzzzy&town=' + encodeURIComponent('<b>Moon</b>'));
    const sh = await p2.evaluate(() => ({ note: !document.getElementById('sharedNote').hidden, name: document.getElementById('townName').value, mine: document.getElementById('nMine').textContent,
      tags: document.querySelectorAll('#planNote b, #seatNote b').length, plan: document.getElementById('planNote').textContent, seat: document.getElementById('seatMn').value }));
    ok('a shared link opens the same town, and markup in a name stays text', sh.note && sh.name === 'bMoon/b' && sh.mine === '2' && sh.tags === 0 && /^bMoon\/b says yes to 1 proposal/.test(sh.plan) && sh.seat === '', JSON.stringify(sh));
    await p2.locator('#props .prop').nth(4 % n).locator('[data-v="yes"]').click(); await wait(300);
    ok('changing a shared town makes it the visitor\'s own', await p2.evaluate(() => document.getElementById('sharedNote').hidden && document.getElementById('nMine').textContent === '3'));

    const p3 = await ctx2.newPage(); p3.on('pageerror', e => errs.push(String(e)));
    const r3 = await p3.goto(ORIGIN + '/no-such-street', { waitUntil: 'load' }); await wait(2600);
    const nf = await p3.evaluate(() => { const a = document.querySelector('.lost a.dd-btn'), t = document.querySelector('.lost-h');
      return { h: t ? t.textContent : '', inst: (window.DashTown && DashTown.instances || []).length, home: a ? a.getAttribute('href') : '' }; });
    ok('an address that is not part of the town gets the town\'s own page', r3.status() === 404 && nf.h === 'No street here yet' && nf.inst === 1 && nf.home === '/', r3.status() + ' ' + JSON.stringify(nf));
    await ctx2.close();
  }

  /* ── a block arrives ── */
  /* set and read in one step, so the page's own half-minute read of the chain cannot land in between */
  const bl = await page.evaluate(() => { DashTown.instances.forEach(i => { i.block(9, true); i.tick(16, 240); }); return DashTown.instances.map(i => i.counts.lights); });
  ok('a new block plays through both pictures', bl.length === 2 && bl[0] === 9 && bl[1] === 9, bl.join(' and ') + ' lights');

  /* ── the chain cannot be read ── */
  const ctx4 = await browser.newContext({ viewport: SIZE });
  await ctx4.route('**/api/**', r => r.abort());
  const p4 = await open(ctx4, ROOT, 2600);
  const dn = await p4.evaluate(() => ({ live: document.getElementById('liveText').textContent, note: document.getElementById('propsNote').textContent, shown: !document.getElementById('propsNote').hidden,
    rows: document.querySelectorAll('#props .prop').length, inst: DashTown.instances.length, nogl: document.querySelectorAll('.no-gl').length }));
  ok('when the chain cannot be read the page says so and still draws its streets', dn.live === 'The chain could not be read' && dn.shown && /could not be read/.test(dn.note) && dn.rows === 0 && dn.inst >= 1 && dn.nogl === 0, JSON.stringify(dn));
  await ctx4.unrouteAll({ behavior: 'ignoreErrors' }); await ctx4.close();

  /* ── a phone, with motion turned down ── */
  const ctx5 = await browser.newContext({ viewport: { width: 375, height: 812 }, reducedMotion: 'reduce', hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const p5 = await open(ctx5, ROOT);
  const ph = await p5.evaluate(() => { const v = document.getElementById('hallView');
    return { wide: document.documentElement.scrollWidth, view: v.parentNode.id, pos: getComputedStyle(v).position, rows: document.querySelectorAll('#props .prop:not([hidden])').length,
      inst: DashTown.instances.length, nogl: document.querySelectorAll('.no-gl').length, links: getComputedStyle(document.querySelector('.dd-nav-links')).display,
      houses: DashTown.instances[0].counts.regular }; });
  ok('on a phone nothing runs off the side, the page links show and the hall\'s picture travels with the ballot',
    ph.wide <= 375 && ph.view === 'bench' && ph.pos === 'sticky' && ph.rows === Math.min(12, n) && ph.inst === 2 && ph.nogl === 0 && ph.links !== 'none' && ph.houses === gov.regular, JSON.stringify(ph));
  if (n) {
    await p5.locator('#props .prop').nth(0).locator('[data-v="yes"]').tap(); await wait(500);
    const pt = await p5.evaluate(() => { const r = document.getElementById('hallView').getBoundingClientRect(), t = document.getElementById('tally');
      return { tally: t.textContent, shown: !t.hidden && getComputedStyle(t).display !== 'none', top: Math.round(r.top), bottom: Math.round(r.bottom) }; });
    ok('a choice made on a phone shows on the picture, and the picture is on the screen', pt.shown && /^1 yes/.test(pt.tally) && pt.top >= 0 && pt.bottom > 100 && pt.bottom <= 812, JSON.stringify(pt));
  }
  await ctx5.close();

  /* ── voting has closed ── */
  const ctx6 = await browser.newContext({ viewport: SIZE });
  await ctx6.addInitScript(() => { try { localStorage.setItem('dashtown.seat', '{"mn":5,"evo":1}'); } catch (e) {} });
  await ctx6.route('**/api/gov', async r => { try { const res = await r.fetch(), j = await res.json(); j.closed = true; j.cutoffTs = Date.now() - 3600000; await r.fulfill({ response: res, json: j }); } catch (e) {} });
  const p6 = await open(ctx6, ROOT, 3400);
  if (n) await p6.locator('#props .prop').nth(0).locator('[data-v="yes"]').click();
  await wait(300);
  const cl = await p6.evaluate(() => ({ live: document.getElementById('liveText').textContent, tile: document.getElementById('rClose').textContent, seat: document.getElementById('seatNote').textContent,
    mine: document.getElementById('nMine').textContent, cmds: document.getElementById('cmdText').textContent }));
  ok('after voting closes the page says so, and a seat is told its votes cannot change this superblock',
    cl.live === 'Voting has closed for this superblock' && cl.tile === 'Closed' && cl.seat === 'Voting has closed for this superblock, so votes cast now cannot change what it pays.' &&
    (!n || (cl.mine === '1' && /^gobject vote-many [0-9a-f]{64} funding yes$/.test(cl.cmds))), cl.seat);
  await ctx6.unrouteAll({ behavior: 'ignoreErrors' }); await ctx6.close();

  /* ── a block is found while the page is open ── */
  const ctx7 = await browser.newContext({ viewport: SIZE });
  /* the page asks for the chain every half minute; here it asks every second and a half */
  await ctx7.addInitScript(() => { const st = window.setTimeout; window.setTimeout = function (f, ms) { return st.call(window, f, ms === 30000 ? 1500 : ms); }; });
  let asked = 0, top = 0;
  await ctx7.route('**/api/chain', async r => {
    /* a request still on its way when the check ends is let go */
    try {
      const res = await r.fetch(), j = await res.json(); asked++;
      if (asked === 1) top = j.height;
      else { j.height = top + 1; j.blocks.unshift({ height: top + 1, ts: Date.now() - 4000, by: 'A test pool', txs: 3 }); j.blocks.length = Math.min(4, j.blocks.length); }
      await r.fulfill({ response: res, json: j });
    } catch (e) {}
  });
  const p7 = await open(ctx7, ROOT, 6200);
  const nb = await p7.evaluate(() => ({ mine: document.getElementById('lMine').textContent, streets: document.getElementById('lStreets').textContent,
    town: DashTown.instances[0].counts.lights, hall: DashTown.instances[1] ? DashTown.instances[1].counts.lights : -1 }));
  ok('a block found while the page is open reaches the town', asked >= 2 && nb.mine.indexOf('Block ' + num(top + 1) + ' was found') === 0 && / by A test pool\.$/.test(nb.mine) &&
    nb.streets === '3 lights are moving now.' && nb.town === 3 && nb.hall === 3, nb.mine + ' ' + nb.streets);
  await ctx7.unrouteAll({ behavior: 'ignoreErrors' }); await ctx7.close();

  /* ── a device with no WebGL ── */
  const ctx8 = await browser.newContext({ viewport: SIZE });
  await ctx8.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t) { return /webgl/i.test(String(t)) ? null : g.apply(this, arguments); }; });
  const p8 = await open(ctx8, ROOT, 3800);
  if (n) await p8.locator('#props .prop').nth(0).locator('[data-v="yes"]').click();
  await p8.click('#saveBtn'); await wait(300);
  const ng = await p8.evaluate(() => ({ stage: document.getElementById('stage').classList.contains('no-gl'), hall: document.getElementById('hallView').classList.contains('no-gl'),
    inst: DashTown.instances.length, rows: document.querySelectorAll('#props .prop').length, mine: document.getElementById('nMine').textContent, save: document.querySelector('#saveBtn span').textContent,
    plan: document.querySelectorAll('#plan .part').length }));
  ok('with no WebGL the ballot, the plan and the choices still work, and the pictures stand aside', ng.stage && ng.hall && ng.inst === 0 && ng.rows === n && (!n || ng.mine === '1') &&
    ng.save === 'No picture on this device' && ng.plan >= 7, JSON.stringify(ng));
  await p8.evaluate(() => scrollTo(0, 0)); await wait(200);
  await p8.screenshot({ path: DT_ROOT + '/shots/smoke-nogl-top.png' }).catch(() => {});
  await p8.evaluate(() => document.getElementById('townhall').scrollIntoView()); await wait(300);
  await p8.screenshot({ path: DT_ROOT + '/shots/smoke-nogl-hall.png' }).catch(() => {});
  await ctx8.close();

  /* ── the film that opens the town ── */
  const filmState = () => { const f = document.getElementById('film'), v = f.querySelector('video'), m = document.querySelector('main');
    return { on: document.documentElement.classList.contains('film-on'), shown: getComputedStyle(f).display !== 'none', inert: m.inert, held: !!(window.DashTown && DashTown.held),
      src: (v.getAttribute('src') || '').split('/film/')[1] || '', t: +v.currentTime.toFixed(1), paused: v.paused, still: f.classList.contains('is-still'),
      poster: (v.getAttribute('poster') || '').split('/film/')[1] || '', role: [f.getAttribute('role'), f.getAttribute('aria-modal'), f.getAttribute('aria-label')].join(' '),
      av1: v.canPlayType('video/mp4; codecs="av01.0.08M.10, mp4a.40.2"'), avc: v.canPlayType('video/mp4; codecs="avc1.640029, mp4a.40.2"') }; };
  const filmPage = async (o) => {
    const c = await bare(o), asked = [];
    c.on('request', r => { if (/\/film\//.test(r.url())) asked.push(r.url().split('/film/')[1]); });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.goto(ROOT, { waitUntil: 'domcontentloaded' });
    return { c, p, asked };
  };
  const fw = await filmPage({ viewport: SIZE });
  const w0 = await fw.p.evaluate(filmState);
  ok('the film opens a first visit, and the town waits behind it', w0.on && w0.shown && w0.inert && w0.held && w0.role === 'dialog true The Dash.Town film', JSON.stringify(w0));
  await wait(3500);
  const w1 = await fw.p.evaluate(filmState), plays = !!(w1.av1 || w1.avc);
  /* a browser that plays one of the copies plays the wide one; a browser that plays neither goes straight to the town */
  ok('a wide screen gets the wide cut, and a browser that cannot play it goes straight to the town',
    fw.asked.length > 0 && fw.asked.every(x => /^dashtown-wide-v1/.test(x)) && (plays ? w1.on && w1.t > 1 && !w1.paused : !w1.on && !w1.inert && !w1.held),
    (plays ? 'plays ' : 'cannot play: ') + fw.asked.join(' ') + ' at ' + w1.t + 's');
  if (w1.on) { await fw.p.keyboard.press('Escape'); await wait(1100); }
  const w2 = await fw.p.evaluate(filmState);
  ok('when the film steps aside the town moves again and the film is let go', !w2.on && !w2.shown && !w2.inert && !w2.held && !w2.src, JSON.stringify(w2));
  await fw.p.reload({ waitUntil: 'domcontentloaded' }); await wait(400);
  const w3 = await fw.p.evaluate(filmState);
  ok('the film opens a visit once', !w3.on && !w3.held && !w3.inert, JSON.stringify(w3));
  await wait(2500);
  await fw.p.locator('.closing [data-film]').scrollIntoViewIfNeeded(); await fw.p.click('.closing [data-film]'); await wait(150);
  const w4 = await fw.p.evaluate(() => ({ on: document.documentElement.classList.contains('film-on'), focus: document.activeElement && document.activeElement.id }));
  await fw.p.evaluate(() => document.getElementById('filmSkip').click()); await wait(1100);
  const w5 = await fw.p.evaluate(() => ({ on: document.documentElement.classList.contains('film-on'), back: !!(document.activeElement && document.activeElement.matches('.closing [data-film]')) }));
  ok('Watch the film plays it again, and Skip goes back to the button', w4.on && w4.focus === 'film' && !w5.on && w5.back, JSON.stringify([w4, w5]));
  await fw.c.close();

  const fp = await filmPage({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await wait(2500);
  const p1 = await fp.p.evaluate(() => { const b = document.getElementById('filmSkip').getBoundingClientRect(); return { h: Math.round(b.height), bottom: Math.round(b.bottom) }; });
  const p1s = await fp.p.evaluate(filmState);
  ok('a phone gets the tall cut, with Skip in reach of a thumb', fp.asked.length > 0 && fp.asked.every(x => /^dashtown-tall-v1/.test(x)) && (!p1s.on || (p1.h >= 44 && p1.bottom <= 812)),
    fp.asked.join(' ') + (p1s.on ? ' · skip ' + p1.h + 'px tall, ends at ' + p1.bottom : ' · stepped aside'));
  await fp.c.close();

  const fr = await filmPage({ viewport: SIZE, reducedMotion: 'reduce' });
  await wait(1500);
  const r1 = await fr.p.evaluate(() => { const b = document.getElementById('filmPlay'); return { play: getComputedStyle(b).display !== 'none' ? b.innerText.replace(/\s+/g, ' ').trim() : '' }; });
  const r1s = await fr.p.evaluate(filmState);
  ok('with motion turned down the film waits on its last title card until Play is pressed', r1s.on && r1s.still && r1s.poster === 'dashtown-wide-v1.jpg' && r1.play === 'Play the film 3 min' &&
    !fr.asked.some(x => /\.mp4$/.test(x)), r1.play + ' · ' + fr.asked.join(' '));
  await fr.p.click('#filmPlay'); await wait(1500);
  ok('Play starts the film', fr.asked.some(x => /^dashtown-wide-v1.*\.mp4$/.test(x)), fr.asked.join(' '));
  await fr.c.close();

  ok('no errors on any page', errs.length === 0, errs.slice(0, 3).join(' | '));
  await browser.close();
  console.log(bad ? 'SMOKE FAILED (' + bad + ')' : 'SMOKE OK');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL the check itself broke · ' + (e && e.message)); console.log('SMOKE FAILED'); process.exit(1); });
