/* Dash.Town: the page. It reads the round from this site's own two readers, draws the town and the ballot from it,
   and keeps a visitor's plan in the link and in this browser. Nothing about the visitor is sent anywhere. */
(function () {
  'use strict';
  var DD = window.DavaDark, DT = window.DashTown, RD = window.DashRound;
  function $(id) { return document.getElementById(id); }
  function all(sel, root) { return [].slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var reduce = !!(DD && DD.reduce), hover = window.matchMedia('(hover:hover)').matches;
  if (DD) DD.init();
  /* the legend, in this site's words */
  if (DD && DD.legend) { var lead = DD.legend().querySelector('.dd-legend-lead'); if (lead) lead.textContent = 'Every movement on this page means something. Hover a line to light what moves that way.'; }

  /* ── words for numbers and times ── */
  function num(n) { return Math.round(n).toLocaleString('en-US'); }
  function amt(n) { return (Math.round(n * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function many(n, one, more) { return num(n) + ' ' + (n === 1 ? one : more); }
  function span(ms) {
    var m = Math.max(0, Math.round(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor(m / 60);
    return d >= 1 ? many(d, 'day', 'days') : h >= 1 ? many(h, 'hour', 'hours') : many(m, 'minute', 'minutes');
  }
  function when(ts) { return new Date(ts).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); }
  function day(ts) { return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); }
  function ago(ts) { var m = Math.round((Date.now() - ts) / 60000); return m < 1 ? 'a moment ago' : m < 90 ? many(m, 'minute', 'minutes') + ' ago' : span(Date.now() - ts) + ' ago'; }
  /* a number arrives. The timer lands the true value even where no frame is drawn. */
  function tween(node, to, f) {
    f = f || num; var from = node._v || 0; node._v = to; clearTimeout(node._t);
    if (reduce || from === to) { node.textContent = f(to); return; }
    var t0 = performance.now(), id = node._id = (node._id || 0) + 1;
    (function tick(now) { if (node._id !== id) return; var k = Math.min(1, (now - t0) / 900), e = 1 - Math.pow(1 - k, 3); node.textContent = f(from + (to - from) * e); if (k < 1) requestAnimationFrame(tick); })(t0);
    node._t = setTimeout(function () { node._id++; node.textContent = f(to); }, 1100);
  }
  function near(node, fn) {   /* mount a scene a little before it scrolls into view; a timer makes sure it happens anyway */
    var done = false; function go() { if (!done) { done = true; fn(); } }
    if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); go(); } }, { rootMargin: '400px' }); io.observe(node); }
    setTimeout(go, 2600);
  }
  function getJSON(u) { return fetch(u, { headers: { accept: 'application/json' } }).then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); }); }
  function load(k) { try { var s = localStorage.getItem(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function clean(s) { return String(s).replace(/[\x00-\x1f\x7f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 28); }
  function whole(v) { var n = Math.floor(Number(v)); return n > 0 ? Math.min(9999, n) : 0; }

  /* ── what the page knows ── */
  var G = null, S0 = null, Sm = null, B = null, picks = {}, seat = { mn: 0, evo: 0 }, townName = '', filter = 'all', played = false;
  var PICK = { yes: 1, no: 2, abstain: 3 }, FOLD = 12, unfolded = false, rows = {}, focusH = null;
  var sv = load('dashtown.seat'); if (sv && typeof sv === 'object') { seat.mn = whole(sv.mn); seat.evo = whole(sv.evo); }
  /* a plan arrives in the link, or is the one this browser kept */
  var pending = (function () {
    var h = location.hash.replace(/^#/, ''), m = {}, kept = load('dashtown.plan');
    var mine = kept && typeof kept === 'object' ? { plan: String(kept.plan || '').slice(0, 2400), name: clean(kept.name || '') } : { plan: '', name: '' };
    if (/(^|&)(plan|town)=/.test(h)) {
      h.split('&').forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) m[kv.slice(0, i)] = kv.slice(i + 1); });
      var nm = ''; try { nm = decodeURIComponent(m.town || ''); } catch (e) {}
      var got = { plan: String(m.plan || '').slice(0, 2400), name: clean(nm) };
      /* a visitor's own plan, opened again in the browser that made it, was sent by no one */
      got.shared = got.plan !== mine.plan || got.name !== mine.name;
      return got;
    }
    return mine;
  })();
  var shared = !!pending.shared; townName = pending.name;
  function weight() { return seat.mn + seat.evo * 4; }

  /* ── the town, and the hall beside the ballot ── */
  /* beside the words on a wide screen, the town keeps to the right of them; on a phone it has the whole width */
  var wide = window.matchMedia('(min-width: 981px)'), hall = null, FULL = { cx: .5, half: .5 };
  /* on a wide screen the town begins where the words end, so no house stands under a line of them, and it may run a little past the right edge */
  function heroFrame() {
    if (!wide.matches) return FULL;
    var st = $('stage').getBoundingClientRect(), cp = $('copy').getBoundingClientRect();
    if (!st.width || !cp.width) return { cx: .76, half: .3 };
    var left = (cp.right - st.left + 18) / st.width, half = Math.max(.22, Math.min(.31, (1.07 - left) / 2));
    return { cx: left + half, half: half };
  }
  var town = DT && DT.mount($('townCv'), { scene: 'town', reduce: reduce, frame: heroFrame() });
  if (!town) $('stage').classList.add('no-gl');
  /* on a phone the hall's picture leaves the panel and stays at the top of the screen while the ballot scrolls under it,
     so a choice can be seen to light its lot */
  var bench = $('bench'), view = $('hallView'), panel = $('yours');
  function seatView() {
    var home = wide.matches ? panel : bench;
    if (view.parentNode !== home) { home.insertBefore(view, home.firstChild); window.dispatchEvent(new Event('resize')); }
  }
  function onWide() { if (town) town.frame(heroFrame()); seatView(); }
  var sizeT = 0;
  window.addEventListener('resize', function () { cancelAnimationFrame(sizeT); sizeT = requestAnimationFrame(function () { if (town) town.frame(heroFrame()); }); });
  if (wide.addEventListener) wide.addEventListener('change', onWide); else if (wide.addListener) wide.addListener(onWide);
  seatView();

  var tag = $('lotTag'), tagW = 0, tagT = 0;
  function placeTag() {
    if (!focusH || !hall) return; var q = hall.at(focusH); if (!q) return;
    var W = tag.parentNode.clientWidth;
    tag.style.transform = 'translate3d(' + Math.round(Math.max(6, Math.min(W - tagW - 6, q.x - tagW / 2))) + 'px,' + Math.round(Math.max(6, q.y - 36)) + 'px,0)';
  }
  function focusLot(h, ms) {
    clearTimeout(tagT); focusH = h && rows[h] ? h : null;
    all('.prop.on').forEach(function (x) { x.classList.remove('on'); });
    if (hall) hall.focus(focusH);
    if (focusH) { rows[focusH].li.classList.add('on'); tag.lastChild.textContent = rows[focusH].p.title || rows[focusH].p.name; tagW = tag.offsetWidth; placeTag(); tag.classList.add('show');
      if (ms) tagT = setTimeout(function () { focusLot(null); }, ms); }
    else tag.classList.remove('show');
  }
  near(view, function () {
    hall = DT && DT.mount($('hallCv'), { scene: 'hall', reduce: reduce, onFrame: placeTag });
    if (!hall) { view.classList.add('no-gl'); return; }
    sync(); if (B) hall.block(B.txs, false);
    /* a lot in the picture leads to its row in the list */
    $('hallCv').addEventListener('click', function (e) {
      var r = e.currentTarget.getBoundingClientRect(), h = hall.pick(e.clientX - r.left, e.clientY - r.top); if (!h || !rows[h]) return;
      if (rows[h].li.hidden) { unfolded = true; setFilter('all'); }
      focusLot(h, 3200); rows[h].li.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    });
  });
  /* the round goes to both pictures. With a seat, the lots stand where the visitor's votes would put them, and their own houses shine. */
  function sync() {
    if (!G) return;
    var lots = G.proposals.map(function (p) { var r = Sm.by[p.hash]; return { hash: p.hash, lead: r.net / G.line, pick: PICK[picks[p.hash]] || 0, paid: r.paid }; });
    var d = { regular: G.regular, evo: G.evo, mine: seat, lots: lots };
    if (town) town.round(d); if (hall) hall.round(d);
  }

  /* ── the plan: the same town from above, one mark for each house, tower and lot ── */
  var place = (function () {
    var plan = $('plan'), btns = all('#places .dd-row'), picked = null, CX = 200, CY = 188, U = 15.4;
    function P(a, r) { return (CX + Math.cos(a) * r * U).toFixed(1) + ' ' + (CY + Math.sin(a) * r * U).toFixed(1); }
    function ring(r, cls, more) { return '<circle class="' + cls + '" cx="' + CX + '" cy="' + CY + '" r="' + (r * U).toFixed(1) + '"' + (more || '') + '/>'; }
    function part(k, c, inner) { return '<g class="part" data-k="' + k + '" style="--c:' + c + '">' + inner + '</g>'; }
    /* a ring of buildings: one arc for each block between two avenues, cut into as many marks as the block has buildings */
    function marks(L, rings, width, mark) {
      var s = '';
      rings.forEach(function (g) {
        var len = L.seg * g.r - L.gap;
        g.n.forEach(function (nn, j) {
          if (!nn) return; var mid = L.a0 + (j + .5) * L.seg, a1 = mid - len / 2 / g.r, a2 = mid + len / 2 / g.r;
          s += '<path class="dots mk" d="M' + P(a1, g.r) + 'A' + (g.r * U).toFixed(1) + ' ' + (g.r * U).toFixed(1) + ' 0 0 1 ' + P(a2, g.r) + '" pathLength="' + nn +
            '" stroke-width="' + width + '" stroke-dasharray="' + mark + ' ' + (1 - mark).toFixed(2) + '" stroke-dashoffset="' + (-(1 - mark) / 2).toFixed(3) + '"/>';
        });
      });
      return s;
    }
    function draw(N, M, lots) {
      var L = DT && DT.layout ? DT.layout(N, M) : null, s = '', i, mine; if (!L) return;
      L.seg = Math.PI * 2 / L.spokes; mine = P(L.a0, L.rMine).split(' ');
      s += '<defs><radialGradient id="hg"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#fdd9a0"/><stop offset=".62" stop-color="#fdc26f" stop-opacity=".3"/><stop offset="1" stop-color="#fdc26f" stop-opacity="0"/></radialGradient></defs>';
      L.streets.forEach(function (r) { s += ring(r, 'ln', ' pathLength="1"'); });
      for (i = 0; i < L.spokes; i++) s += '<path class="ln" pathLength="1" d="M' + P(L.a0 + i * L.seg, L.square) + 'L' + P(L.a0 + i * L.seg, L.rOut) + '"/>';
      s += part('square', '#4db1f0', ring(L.square * .82, 'dots', ' stroke-width="' + (L.square * .32 * U).toFixed(1) + '" opacity=".55"'));
      s += part('houses', '#fdd9a0', marks(L, L.houses, 2.3, .56));
      s += part('towers', '#9cc3ef', marks(L, L.towers, 3.3, .6));
      s += part('rail', '#8fd0ff', ring(L.rail, 'dots', ' stroke-width="1.3"'));
      s += part('road', '#fdc26f', '<path class="dots" stroke-width="2.2" d="M' + P(L.a0, L.square) + 'L' + P(L.a0, L.rMine - .5) + '"/>');
      s += part('mine', '#f5a183', '<circle cx="' + mine[0] + '" cy="' + mine[1] + '" r="7.5" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="' + mine[0] + '" cy="' + mine[1] + '" r="2.8" fill="currentColor"/>');
      s += part('hall', '#fdc26f', '<circle cx="' + CX + '" cy="' + CY + '" r="34" fill="url(#hg)"/><circle cx="' + CX + '" cy="' + CY + '" r="' + (1.3 * U).toFixed(1) + '" fill="none" stroke="#fdd9a0" stroke-width="1.2"/>' +
        (lots > 0 ? ring(L.lots, 'dots mk', ' stroke-width="' + (.5 * U).toFixed(1) + '" pathLength="' + lots + '" stroke-dasharray=".66 .34"') : ''));
      plan.innerHTML = '<svg viewBox="0 0 400 400" aria-hidden="true">' + s + '</svg>';
      all('.part', plan).forEach(function (w) { w.addEventListener('click', function () { set(w.getAttribute('data-k')); }); });
      set(picked, true);
    }
    /* one part is lit and the rest stand back; with none chosen the whole plan is lit */
    function set(k, keep) {
      picked = !keep && k === picked ? null : k;
      btns.forEach(function (r) { r.setAttribute('aria-pressed', r.getAttribute('data-place') === picked ? 'true' : 'false'); });
      plan.classList.toggle('pick', !!picked);
      all('.part', plan).forEach(function (w) { w.classList.toggle('on', w.getAttribute('data-k') === picked); });
      plan.classList.toggle('streets-on', picked === 'streets');
    }
    btns.forEach(function (r) {
      var k = r.getAttribute('data-place');
      r.addEventListener('click', function () { set(k, hover); });
      if (hover) r.addEventListener('pointerenter', function () { set(k, true); });
      r.addEventListener('focus', function () { set(k, true); });
    });
    if (hover) $('places').addEventListener('pointerleave', function () { set(null, true); });
    draw(null, null, 0);
    return { draw: draw };
  })();

  /* ── the ballot ── */
  function makeRow(p) {
    var li = el('li', 'prop'), name = el('h3', 'prop-name'), meta = el('p', 'prop-meta'), st = el('b', 'st'), rest = el('span'), track = el('div', 'track'),
      fill = el('i'), nums = el('p', 'prop-nums'), why = el('p', 'prop-why'), act = el('div', 'prop-act'), vote = el('div', 'vote'), a = el('a', 'dd-link');
    li.setAttribute('data-hash', p.hash); track.setAttribute('aria-hidden', 'true'); track.appendChild(fill); track.appendChild(el('b'));
    meta.appendChild(st); meta.appendChild(rest);
    vote.setAttribute('role', 'group');
    [['yes', 'Yes'], ['no', 'No'], ['abstain', 'Abstain']].forEach(function (v) { var b = el('button', null, v[1]); b.type = 'button'; b.setAttribute('data-v', v[0]); b.setAttribute('aria-pressed', 'false'); vote.appendChild(b); });
    a.appendChild(el('span', 'long', 'Read the proposal')); a.appendChild(el('span', 'short', 'Read'));
    if (/^https:\/\//.test(p.page)) { a.href = p.page; a.target = '_blank'; a.rel = 'noopener'; } else a.hidden = true;
    act.appendChild(vote); act.appendChild(a);
    [name, meta, track, nums, why, act].forEach(function (n) { li.appendChild(n); });
    if (hover) { li.addEventListener('pointerenter', function () { focusLot(p.hash); }); li.addEventListener('pointerleave', function () { focusLot(null); }); }
    return (rows[p.hash] = { li: li, p: p, name: name, st: st, rest: rest, track: track, fill: fill, nums: nums, why: why, vote: vote, link: a, btns: all('button', vote) });
  }
  /* why a proposal that leads is still not paid */
  function reason(r) {
    var p = r.p;
    if (!r.payable && p.end && G.payTs > p.end) return 'Its payment window closed on ' + day(p.end) + ', before this superblock, so this round cannot pay it.';
    if (!r.payable && p.start && G.payTs < p.start) return 'Its payment window opens on ' + day(p.start) + ', after this superblock, so this round cannot pay it.';
    if (!r.payable) return 'This superblock falls outside its payment window, so this round cannot pay it.';
    if (r.pass && !r.paid) return 'The budget runs out before its turn, so it would not be paid.';
    return '';
  }
  function same(a, b) { function k(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); } return k(a) === k(b); }
  function shows(r) { return filter === 'paid' ? r.paid : filter === 'short' ? !r.pass : filter === 'mine' ? !!picks[r.p.hash] : true; }
  function paint() {
    var list = $('props'), seen = {}, shown = 0, chosen = 0, short = 0, at = 0, more = $('moreBtn');
    var order = S0.rows.slice().sort(function (a, b) { return (b.paid - a.paid) || (b.net - a.net) || (a.p.hash < b.p.hash ? 1 : -1); });
    /* a choice further down than the list first shows opens the whole list, so no choice is out of sight */
    if (!unfolded && order.some(function (r, i) { return i >= FOLD && picks[r.p.hash]; })) unfolded = true;
    order.forEach(function (r) {
      var p = r.p, w = rows[p.hash] || makeRow(p), why = reason(r), title = p.title || p.name, folded = filter === 'all' && !unfolded && at >= FOLD; w.p = p; seen[p.hash] = 1; at++;
      w.name.textContent = title;
      w.st.textContent = r.paid ? 'Would be paid' : r.pass ? 'Passing' : num(r.short) + ' short';
      w.st.className = 'st' + (r.paid ? ' paid' : r.pass ? ' pass' : '');
      w.rest.textContent = ' · asks ' + amt(p.ask) + ' DASH' + (p.owner ? ' · by ' + p.owner : '') + (same(title, p.name) ? '' : ' · ' + p.name);
      w.track.className = 'track' + (r.paid ? ' paid' : '');
      w.fill.style.setProperty('--v', Math.max(0, Math.min(1, r.net / (G.line * 2))).toFixed(4));
      w.nums.textContent = num(p.yes) + ' yes, ' + num(p.no) + ' no, ' + num(p.abstain) + ' abstain. ' + (r.net >= 0 ? 'A lead of ' + num(r.net) + '.' : 'No leads by ' + num(-r.net) + '.');
      w.why.textContent = why; w.why.hidden = !why;
      w.vote.setAttribute('aria-label', 'Your choice on ' + title); w.link.setAttribute('aria-label', 'Read the proposal: ' + title);
      w.btns.forEach(function (b) { b.setAttribute('aria-pressed', picks[p.hash] === b.getAttribute('data-v') ? 'true' : 'false'); });
      w.li.hidden = folded || !shows(r); if (!w.li.hidden) shown++; if (picks[p.hash]) chosen++; if (!r.pass) short++;
      list.appendChild(w.li);
    });
    Object.keys(rows).forEach(function (h) { if (!seen[h]) { rows[h].li.remove(); delete rows[h]; } });
    $('nAll').textContent = num(order.length); $('nPaid').textContent = num(S0.count); $('nShort').textContent = num(short); $('nMine').textContent = num(chosen);
    more.hidden = !(filter === 'all' && !unfolded && order.length > FOLD);
    more.querySelector('span').textContent = 'Show all ' + many(order.length, 'proposal', 'proposals');
    var note = $('propsNote'); note.hidden = shown > 0;
    note.textContent = filter === 'mine' ? 'No choices yet. Choose yes, no or abstain on a proposal and it is listed here.' : filter === 'paid' ? 'No proposal would be paid if voting closed now.' : filter === 'short' ? 'Every proposal on the ballot has the lead it needs.' : 'No proposal is on the ballot right now.';
  }
  function setFilter(f) { filter = f; all('#filters .chip-btn').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-f') === f ? 'true' : 'false'); }); if (G) paint(); }
  all('#filters .chip-btn').forEach(function (b) { b.addEventListener('click', function () { setFilter(b.getAttribute('data-f')); }); });
  $('moreBtn').addEventListener('click', function () { unfolded = true; if (G) paint(); });
  $('props').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button[data-v]') : null; if (!b || !G) return;
    var h = b.closest('.prop').getAttribute('data-hash'), v = b.getAttribute('data-v');
    if (picks[h] === v) delete picks[h]; else picks[h] = v;
    $('sharedNote').hidden = true; changed(); if (!hover) focusLot(h, 2600);
  });

  /* ── the round, in numbers and in words ── */
  function clock() {
    if (!G) return;
    var left = G.cutoffTs - Date.now(), open = isOpen();
    $('rClose').textContent = open ? span(left) : 'Closed';
    $('rCloseL').textContent = open ? 'until voting closes, about ' + when(G.cutoffTs) + ' your time' : 'for this superblock. It pays at block ' + num(G.superblock) + (G.payTs ? ', about ' + when(G.payTs) + ' your time' : '');
    $('liveText').textContent = open ? 'Voting closes in ' + span(left) : 'Voting has closed for this superblock';
    if (B) { $('lMine').textContent = 'Block ' + num(B.height) + ' was found ' + ago(B.ts) + (B.by ? ' by ' + B.by : '') + '.'; $('lStreets').textContent = many(B.txs, 'light is', 'lights are') + ' moving now.'; }
  }
  function round() {
    var n = G.proposals.length, late = S0.rows.filter(function (r) { return r.pass && !r.payable; }).length, open = isOpen();
    if (G.regular != null) tween($('fHouses'), G.regular); if (G.evo != null) tween($('fTowers'), G.evo);
    tween($('fLots'), n); tween($('fBudget'), Math.floor(G.budget));
    $('heroNote').textContent = 'Counted from the Dash chain at block ' + num(G.height) + '. Dash.Town casts no votes. Only masternode owners can.';
    tween($('rPaid'), S0.count);
    $('rPaidL').textContent = 'of ' + many(n, 'proposal', 'proposals') + ' would be paid, ' + amt(S0.paid) + ' DASH in all' + (open ? '' : ', on the count as it stands now. The superblock pays what led when voting closed');
    tween($('rBudget'), Math.floor(G.budget)); $('rBudgetL').textContent = "DASH in this round's budget, " + num(Math.floor(S0.left)) + ' of it unclaimed';
    tween($('rLine'), G.line); $('rLineL').textContent = 'the lead a proposal needs' + (G.votes ? ', a tenth of ' + num(G.votes) + ' votes' : '');
    $('roundNote').hidden = !late;
    var cal = $('calBtn'), calL = open ? 'Add the deadline to your calendar' : 'Add the superblock to your calendar';
    $('calRow').hidden = !(G.superblock && (open ? G.cutoffTs : G.payTs));
    cal._was = calL; if (cal.querySelector('span').textContent !== 'Calendar file saved') cal.querySelector('span').textContent = calL;
    $('roundNote').textContent = (late === 1 ? 'One passing proposal has' : num(late) + ' passing proposals have') + ' a payment window that this superblock falls outside, so the town leaves ' + (late === 1 ? 'it' : 'them') + ' out of the total. A list that ignores the window shows ' + (late === 1 ? 'one' : num(late)) + ' more.';
    $('lHall').textContent = many(n, 'proposal is', 'proposals are') + ' on the ballot now, and the lead to pass is ' + num(G.line) + '.';
    $('lSquare').textContent = num(Math.floor(G.budget)) + ' DASH can be paid this round.';
    $('lHouses').textContent = G.regular != null ? num(G.regular) + ' stand now.' : '';
    $('lTowers').textContent = G.evo != null ? num(G.evo) + ' stand now.' : '';
    $('srcNote').textContent = G.src && !G.src.node ? "The node could not be reached just now, so this reading is DashCentral's copy." : '';
    place.draw(G.regular, G.evo, n); clock();
  }
  function names(list) { var n = list.map(function (r) { return r.p.title || r.p.name; }); return n.length > 2 ? n.slice(0, 2).join(', ') + ' and ' + (n.length - 2) + ' more' : n.join(' and '); }
  function report() {
    var pl = RD.plan(G, picks), w = weight(), t, cmds = RD.commands(G, picks), tally = $('tally');
    if (!pl.chosen) t = 'Say yes to the proposals you would fund and they light up in your town.';
    else {
      t = (townName ? townName + ' says yes' : 'Yes') + ' to ' + many(pl.yes, 'proposal', 'proposals') + (pl.yes ? ' asking ' + amt(pl.sum) + " DASH of this round's " + num(Math.floor(G.budget)) : '') + '.';
      if (pl.no) t += ' No to ' + num(pl.no) + '.'; if (pl.abstain) t += ' Abstain on ' + num(pl.abstain) + '.'; if (pl.open) t += ' ' + num(pl.open) + ' left open.';
      if (pl.over > 0) t += ' That is ' + amt(pl.over) + ' DASH more than this round can pay.';
      if (pl.later) t += ' ' + (pl.later === 1 ? 'One yes is' : num(pl.later) + ' of them are') + ' for a proposal this superblock cannot pay.';
    }
    $('planNote').textContent = t;
    /* the short form, on the picture that stays in view on a phone */
    tally.hidden = !pl.chosen;
    tally.textContent = pl.chosen ? [pl.yes ? num(pl.yes) + ' yes' : '', pl.no ? num(pl.no) + ' no' : '', pl.abstain ? num(pl.abstain) + ' abstain' : ''].filter(Boolean).join(' · ') + (pl.yes ? ' · ' + amt(pl.sum) + ' DASH' : '') : '';
    var shut = 'Voting has closed for this superblock, so votes cast now cannot change what it pays.';
    if (!w) t = 'Enter the nodes you vote with and your houses shine in the town. ' + (isOpen() ? 'You also see what your votes would change. Without a node this is a wish list.' : shut);
    else if (!isOpen()) t = shut;
    else {
      var gain = Sm.rows.filter(function (r) { return r.paid && !S0.by[r.p.hash].paid; }), lose = Sm.rows.filter(function (r) { return !r.paid && S0.by[r.p.hash].paid; }), bits = [];
      if (gain.length) bits.push(names(gain) + ' would be paid'); if (lose.length) bits.push(names(lose) + ' would no longer be paid');
      t = 'With your ' + many(w, 'vote', 'votes') + ' cast this way, ' + (bits.length ? bits.join(', and ') : 'the same proposals would be paid') + '. This counts your votes as not cast yet.';
    }
    $('seatNote').textContent = t;
    $('cmdText').textContent = cmds.length ? cmds.join('\n') : 'No choices yet.';
  }
  function keep() {
    var enc = RD.encode(G, picks); store('dashtown.plan', { plan: enc, name: townName });
    try { history.replaceState(null, '', (enc || townName) ? '#plan=' + enc + (townName ? '&town=' + encodeURIComponent(townName) : '') : location.pathname + location.search); } catch (e) {}
  }
  /* is voting open? Once it has closed, a vote cast now cannot change what this superblock pays, so the visitor's votes are left out of the sums */
  function isOpen() { return !!G && !G.closed && G.cutoffTs > Date.now(); }
  function settle() { S0 = RD.settle(G, null); Sm = weight() && isOpen() ? RD.settle(G, { weight: weight(), picks: picks }) : S0; }
  function changed() { if (!G) return; keep(); settle(); paint(); report(); sync(); }

  /* ── reading the chain ── */
  var govT = 0, chainT = 0, govAt = 0;
  function take(g) {
    var first = !G; G = g; govAt = Date.now();
    if (pending) { picks = RD.decode(G, pending.plan).picks; pending = null; }
    Object.keys(picks).forEach(function (h) { if (!G.proposals.some(function (p) { return p.hash === h; })) delete picks[h]; });
    settle(); round(); paint(); report(); sync(); firstBlock();
    if (first && shared) { $('sharedNote').hidden = false; setTimeout(function () { $('townhall').scrollIntoView(); }, 80); }
  }
  function broken() {
    $('liveText').textContent = 'The chain could not be read';
    $('heroNote').textContent = 'The chain could not be read just now, so the town shows its streets and no houses. The page tries again every half minute.';
    $('propsNote').hidden = false; $('propsNote').textContent = 'The ballot could not be read just now. The page tries again every half minute.';
  }
  function readGov() {
    clearTimeout(govT);
    if (document.hidden) { govT = setTimeout(readGov, 20000); return; }
    getJSON('/api/gov').then(function (g) { if (!g || !g.ok || !g.proposals || !g.line) throw new Error('shape'); take(g); })
      .catch(function () { if (!G) broken(); })
      .then(function () { govT = setTimeout(readGov, G ? 120000 : 30000); });
  }
  /* the newest block is played once when the page opens, with when it was found beside it, and every later block as it arrives */
  function firstBlock() { if (played || !G || !B) return; played = true; setTimeout(function () { if (town) town.block(B.txs, true); }, 2200); }
  function readChain() {
    clearTimeout(chainT);
    if (document.hidden) { chainT = setTimeout(readChain, 20000); return; }
    getJSON('/api/chain').then(function (c) {
      if (!c || !c.ok || !c.blocks || !c.blocks.length) return;
      var b = c.blocks[0], fresh = B && b.height > B.height; B = b; clock();
      if (hall) hall.block(b.txs, fresh);
      if (fresh && played) { if (town) town.block(b.txs, true); } else firstBlock();
    }).catch(function () {}).then(function () { chainT = setTimeout(readChain, 30000); });
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - govAt > 120000) { readGov(); readChain(); } });
  setInterval(clock, 30000);

  /* ── your town: its name, your seat, and what you take away ── */
  var nameIn = $('townName'), mnIn = $('seatMn'), evoIn = $('seatEvo'), nameT = 0;
  nameIn.value = townName; if (seat.mn) mnIn.value = seat.mn; if (seat.evo) evoIn.value = seat.evo;
  nameIn.addEventListener('input', function () { townName = clean(nameIn.value); clearTimeout(nameT); nameT = setTimeout(function () { if (G) { keep(); report(); } }, 260); });
  [mnIn, evoIn].forEach(function (inp) { inp.addEventListener('input', function () {
    seat.mn = whole(mnIn.value); seat.evo = whole(evoIn.value); store('dashtown.seat', seat); changed(); }); });
  function say(btn, text) { var lab = btn.querySelector('span'), was = btn._was || (btn._was = lab.textContent); lab.textContent = text; clearTimeout(btn._t); btn._t = setTimeout(function () { lab.textContent = was; }, 2600); }
  function copy(btn, text, done, failed) {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { say(btn, done); }, function () { say(btn, failed); });
    else say(btn, failed);
  }
  $('copyBtn').addEventListener('click', function () {
    if (!G) return; keep();
    copy(this, location.origin + location.pathname + location.hash, 'Link copied', 'It is in the address bar');
  });
  $('cmdBtn').addEventListener('click', function () {
    if (!G) return; var c = RD.commands(G, picks);
    if (!c.length) { say(this, 'No choices yet'); return; }
    $('cmds').open = true; copy(this, c.join('\n'), many(c.length, 'line', 'lines') + ' copied', 'They are listed below');
  });
  /* the round's dates as a calendar file. It is made here on the page, so nothing is sent anywhere. */
  $('calBtn').addEventListener('click', function () {
    if (!G || !G.superblock) return;
    var open = isOpen(), sb = num(G.superblock), url = location.origin + '/#townhall', BS = String.fromCharCode(92), LF = String.fromCharCode(10), CRLF = String.fromCharCode(13, 10);
    function utc(t) { return new Date(t).toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z'; }
    function text(s) { return s.replace(/[;,]/g, function (c) { return BS + c; }).split(LF).join(BS + 'n'); }
    function fold(l) { var out = []; while (l.length > 74) { out.push(l.slice(0, 74)); l = ' ' + l.slice(74); } out.push(l); return out.join(CRLF); }
    function event(id, t, title, about, alarm) {
      return ['BEGIN:VEVENT', 'UID:' + id + '-' + G.superblock + '@dash-town.vercel.app', 'DTSTAMP:' + utc(Date.now()), 'DTSTART:' + utc(t), 'DTEND:' + utc(t + 1800000),
        'SUMMARY:' + text(title), 'DESCRIPTION:' + text(about + LF + LF + 'The ballot: ' + url), 'URL:' + url]
        .concat(alarm ? ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + text(alarm), 'TRIGGER:-P1D', 'END:VALARM'] : [], ['END:VEVENT']);
    }
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dash.Town//The Townhall//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    if (open && G.cutoffTs) lines = lines.concat(event('vote', G.cutoffTs, 'Dash vote closes for superblock ' + sb,
      'Votes cast after this time cannot change what superblock ' + sb + ' pays. The time is an estimate from the blocks still to come, so vote a day early to be safe.',
      'The Dash vote closes in a day'));
    if (G.payTs) lines = lines.concat(event('superblock', G.payTs, 'Dash superblock ' + sb + ' pays',
      'The superblock pays the proposals that led when voting closed. The time is an estimate from the blocks still to come.'));
    lines.push('END:VCALENDAR');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.map(fold).join(CRLF) + CRLF], { type: 'text/calendar;charset=utf-8' }));
    a.download = 'dash-vote-' + G.superblock + '.ics'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    say(this, 'Calendar file saved');
  });
  $('saveBtn').addEventListener('click', function () {
    if (!hall) { if (view.classList.contains('no-gl')) say(this, 'No picture on this device'); return; }
    var src = hall.shot(), c = document.createElement('canvas'), w = src.width, h = src.height, k = w / 900;
    c.width = w; c.height = h;
    var g = c.getContext('2d'); g.fillStyle = '#050b20'; g.fillRect(0, 0, w, h); g.drawImage(src, 0, 0);
    g.textBaseline = 'alphabetic'; g.fillStyle = '#f7f5ff'; g.font = '600 ' + Math.round(40 * k) + 'px Sora, system-ui, sans-serif';
    g.fillText(townName || 'Your town', 36 * k, h - 62 * k);
    g.fillStyle = '#dcdaf6'; g.font = '500 ' + Math.round(19 * k) + 'px Sora, system-ui, sans-serif';
    g.fillText('Built at Dash.Town' + (G ? ' from the ballot of superblock ' + num(G.superblock) : ''), 36 * k, h - 30 * k);
    var file = 'dash-town-' + ((townName || 'town').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'town') + '.png';
    c.toBlob(function (bl) {
      if (!bl) return; var a = document.createElement('a'), u = URL.createObjectURL(bl);
      a.href = u; a.download = file; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
    }, 'image/png');
  });

  readGov(); readChain();

  /* ── the closing line stands on a river of light ── */
  if (DD && DD.river && $('river')) DD.river($('river'), { strands: 22, amp: .12, alpha: .05, alpha2: .15, speed: .7 });
})();
