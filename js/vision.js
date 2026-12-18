/* ═══════════════════════════════════════════════════════════════════════════
   THE SHARED VISION · the page's own motion.
   tree     the treasury as a cut trunk: 136 rings, width = DASH paid that
            month, one point per payout (amber = named, hollow = unnamed).
            Rings are laid from the heartwood out once, then hold. Point at a
            ring (or focus the tree and use the arrow keys) to read it.
   seats    the Townhall: 3,180 seats, the median proposal's 326 lit.
   loops    arrows flow only while on screen.
   ways     the same payouts drawn three ways.
   players  two audio players, chapters for August's reading.
   Every loop pauses off screen; reduced motion draws one still frame.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DPR = Math.min(window.devicePixelRatio || 1, 2);
  var AMBER = '#fdc26f', ICE = '#d8effc', AZURE = '#9cc3ef';
  var TAU = Math.PI * 2;
  var MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  var DATA = null, gold = false;

  function fmt(n, d) { return n.toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function month(d) { var p = d.split('-'); return MONTHS[+p[1] - 1] + ' ' + p[0]; }
  function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function size(cv) {
    var r = cv.getBoundingClientRect(), w = Math.max(1, Math.round(r.width * DPR)), h = Math.max(1, Math.round(r.height * DPR));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    return { w: w, h: h };
  }
  function onScreen(el, fn) {
    if (!('IntersectionObserver' in window)) { fn(true); return; }
    new IntersectionObserver(function (es) { es.forEach(function (e) { fn(e.isIntersecting); }); }, { rootMargin: '80px' }).observe(el);
  }

  /* ── ring geometry, shared by the tree and the small Tree Town ───────── */
  function geometry(rings, R, r0) {
    var total = 0; rings.forEach(function (g) { total += g.dash; });
    var acc = 0, out = [];
    rings.forEach(function (g) {
      var a = r0 + (R - r0) * acc / total; acc += g.dash;
      out.push({ g: g, a: a, b: r0 + (R - r0) * acc / total });
    });
    return out;
  }
  function drawWood(ctx, cx, cy, geo, R, r0, scale, opts) {
    opts = opts || {};
    // pith
    var pith = ctx.createRadialGradient(cx, cy, 0, cx, cy, r0 * 1.6);
    pith.addColorStop(0, 'rgba(255,245,225,.95)'); pith.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = pith; ctx.beginPath(); ctx.arc(cx, cy, r0 * 1.6, 0, TAU); ctx.fill();
    geo.forEach(function (q, i) {
      var y = +q.g.d.slice(0, 4), t = (y - 2015) / 11;
      // earlywood band: deep navy that warms slightly toward the bark
      ctx.beginPath(); ctx.arc(cx, cy, q.b, 0, TAU); ctx.arc(cx, cy, Math.max(q.a, 0.1), 0, TAU, true);
      ctx.fillStyle = i % 2 ? 'rgba(' + (22 + 20 * t | 0) + ',' + (34 + 10 * t | 0) + ',' + (78 - 10 * t | 0) + ',.55)' : 'rgba(' + (14 + 14 * t | 0) + ',' + (24 + 8 * t | 0) + ',' + (60 - 8 * t | 0) + ',.55)';
      ctx.fill('evenodd');
      // latewood line, brighter at each new year
      var jan = q.g.d.slice(5, 7) === '01' || i === 0;
      ctx.beginPath(); ctx.arc(cx, cy, q.b, 0, TAU);
      ctx.strokeStyle = jan ? 'rgba(216,239,252,.62)' : 'rgba(156,195,239,.24)';
      ctx.lineWidth = (jan ? 1.2 : .7) * scale; ctx.stroke();
      if (q.g.p === 0) { // the month nothing was paid: an empty ring, drawn dashed
        ctx.setLineDash([3 * scale, 4 * scale]); ctx.strokeStyle = 'rgba(232,120,106,.75)'; ctx.lineWidth = 1.2 * scale;
        ctx.beginPath(); ctx.arc(cx, cy, q.a + 1.5 * scale, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      }
    });
    if (opts.points === false) return;
    var pr = opts.pr || 1.5;
    geo.forEach(function (q) {
      var n = q.g.a.length; if (!n) return;
      var mid = (q.a + q.b) / 2, rot = hash(q.g.n) * 6.283;
      for (var k = 0; k < n; k++) {
        var ang = rot + 6.283 * k / n, x = cx + Math.cos(ang) * mid, y = cy + Math.sin(ang) * mid;
        var named = q.g.a[k][1] || gold;
        ctx.beginPath(); ctx.arc(x, y, pr * scale, 0, TAU);
        if (named) { ctx.fillStyle = gold ? '#ffe7a3' : AMBER; ctx.fill(); }
        else { ctx.strokeStyle = 'rgba(216,239,252,.7)'; ctx.lineWidth = .8 * scale; ctx.stroke(); }
      }
    });
  }

  /* ── the tree ─────────────────────────────────────────────────────────── */
  function tree() {
    var cv = document.getElementById('treeCv'); if (!cv) return;
    var ctx = cv.getContext('2d'), rings = DATA.rings, geo, S, cx, cy, R, r0, base = document.createElement('canvas');
    var hover = -1, laid = reduce ? 1 : 0, visible = true, t0 = 0, raf = 0;
    var nEl = document.getElementById('rrN'), dEl = document.getElementById('rrDash'), mEl = document.getElementById('rrMeta');
    cv.tabIndex = 0;

    function layout() {
      S = size(cv); cx = S.w / 2; cy = S.h / 2; R = Math.min(S.w, S.h) * 0.43; r0 = R * 0.03;
      geo = geometry(rings, R, r0);
      base.width = S.w; base.height = S.h;
      var b = base.getContext('2d'); b.clearRect(0, 0, S.w, S.h);
      // a faint halo of light behind the trunk
      var halo = b.createRadialGradient(cx, cy, R * .6, cx, cy, R * 1.18);
      halo.addColorStop(0, 'rgba(114,130,237,.10)'); halo.addColorStop(1, 'rgba(114,130,237,0)');
      b.fillStyle = halo; b.fillRect(0, 0, S.w, S.h);
      drawWood(b, cx, cy, geo, R, r0, DPR, { pr: Math.max(1.1, R / 260) });
      // year labels along one ray, the instrument layer
      b.font = '600 ' + (11 * DPR) + 'px ui-monospace,Consolas,monospace'; b.textAlign = 'left'; b.textBaseline = 'middle';
      var ang = -0.62, seen = {};
      geo.forEach(function (q, i) {
        var y = q.g.d.slice(0, 4); if (seen[y] || +y % 2 && y !== '2015') return; seen[y] = 1;
        var r = q.a, x = cx + Math.cos(ang) * r, yy = cy + Math.sin(ang) * r;
        b.fillStyle = 'rgba(5,11,32,.75)'; b.fillRect(x - 2 * DPR, yy - 8 * DPR, 36 * DPR, 16 * DPR);
        b.fillStyle = 'rgba(226,222,248,.92)'; b.fillText(y, x + 1 * DPR, yy);
      });
      // the label for the empty ring
      var e = geo.filter(function (q) { return q.g.p === 0; })[0];
      if (e) {
        var ea = 2.3, ex = cx + Math.cos(ea) * e.a, ey = cy + Math.sin(ea) * e.a;
        var lx = 6 * DPR, ly = S.h - 12 * DPR;
        b.strokeStyle = 'rgba(232,120,106,.7)'; b.lineWidth = DPR; b.beginPath(); b.moveTo(ex, ey); b.lineTo(lx + 60 * DPR, ly - 12 * DPR); b.stroke();
        b.fillStyle = '#f0a196'; b.textAlign = 'left'; b.fillText('DEC 2015 · NOTHING PAID', lx, ly);
      }
    }
    function frame(now) {
      raf = 0;
      if (!t0) t0 = now;
      if (laid < 1) laid = Math.min(1, (now - t0) / 2600);
      ctx.clearRect(0, 0, S.w, S.h);
      if (laid < 1) { // the rings arrive from the heartwood outward: time, laid down
        var rr = r0 + (R * 1.02 - r0) * (1 - Math.pow(1 - laid, 3));
        ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TAU); ctx.clip(); ctx.drawImage(base, 0, 0); ctx.restore();
      } else ctx.drawImage(base, 0, 0);
      // the bark: December 2026's ring, still forming until superblock 2,592,096
      var pulse = reduce ? .5 : .5 + .5 * Math.sin(now / 900);
      ctx.setLineDash([2 * DPR, 6 * DPR]); ctx.strokeStyle = 'rgba(253,194,111,' + (.25 + .35 * pulse) + ')'; ctx.lineWidth = 1.4 * DPR;
      ctx.beginPath(); ctx.arc(cx, cy, R + 7 * DPR, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      if (hover >= 0) {
        var q = geo[hover];
        ctx.beginPath(); ctx.arc(cx, cy, q.b, 0, TAU); ctx.arc(cx, cy, Math.max(q.a, .1), 0, TAU, true);
        ctx.fillStyle = 'rgba(253,194,111,.35)'; ctx.fill('evenodd');
        ctx.beginPath(); ctx.arc(cx, cy, (q.a + q.b) / 2, 0, TAU); ctx.strokeStyle = AMBER; ctx.lineWidth = Math.max(1.5 * DPR, q.b - q.a); ctx.globalAlpha = .5; ctx.stroke(); ctx.globalAlpha = 1;
      }
      if (visible && !reduce) raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }
    function read(i) {
      hover = i;
      if (i < 0) {
        nEl.textContent = gold ? '777 · every ring lit' : 'all 136';
        dEl.textContent = '811,741.30 DASH';
        mEl.textContent = '2,138 payouts · 554 addresses · Sep 2015 to Nov 2026';
      } else {
        var g = geo[i].g;
        nEl.textContent = month(g.d) + ' · ring ' + (i + 1) + ' of 136';
        dEl.textContent = fmt(g.dash, g.dash % 1 ? 2 : 0) + ' DASH';
        mEl.textContent = g.p ? g.p + (g.p === 1 ? ' payout · ' : ' payouts · ') + g.named + ' named' : 'nothing was paid this month';
      }
      kick();
    }
    function pick(ev) {
      var r = cv.getBoundingClientRect(), x = (ev.clientX - r.left) * DPR - cx, y = (ev.clientY - r.top) * DPR - cy, d = Math.sqrt(x * x + y * y);
      if (d > R + 4 * DPR || d < r0) return read(-1);
      for (var i = 0; i < geo.length; i++) if (d <= geo[i].b + .5) return read(i);
      read(-1);
    }
    cv.addEventListener('pointermove', pick);
    cv.addEventListener('pointerdown', pick);
    cv.addEventListener('pointerleave', function () { read(-1); });
    cv.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); read(Math.min(135, hover + 1)); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); read(hover <= 0 ? 0 : hover - 1); }
      else if (e.key === 'Escape') read(-1);
    });
    cv.addEventListener('blur', function () { read(-1); });
    layout(); kick();
    onScreen(cv, function (v) { visible = v; if (v) kick(); });
    var rt; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { layout(); kick(); }, 120); });
    tree.redraw = function () { layout(); read(hover); };
  }

  /* ── the Townhall seats ───────────────────────────────────────────────── */
  function seats() {
    var cv = document.getElementById('seatsCv'); if (!cv) return;
    var ctx = cv.getContext('2d'), N = 3180, LIT = 326, shown = reduce ? LIT : 0, list = [], S, started = false;
    function layout() {
      S = size(cv); list = [];
      var cx = S.w / 2, cy = S.h * .96, Ro = Math.min(S.w / 2, S.h) * .97, Ri = Ro * .42, rows = 26, sum = 0, rad = [];
      for (var k = 0; k < rows; k++) { rad.push(Ri + (Ro - Ri) * k / (rows - 1)); sum += rad[k]; }
      var left = N;
      for (k = 0; k < rows; k++) {
        var n = k === rows - 1 ? left : Math.round(N * rad[k] / sum); left -= n;
        for (var j = 0; j < n; j++) { var a = Math.PI - Math.PI * (j + .5) / n; list.push({ a: a, x: cx + Math.cos(a) * rad[k], y: cy - Math.sin(a) * rad[k] }); }
      }
      list.sort(function (p, q) { return q.a - p.a; }); // light from the left, the way a vote count fills
      S.r = Math.max(1.2 * DPR, (Ro - Ri) / rows * .34);
    }
    function draw() {
      ctx.clearRect(0, 0, S.w, S.h);
      for (var i = 0; i < list.length; i++) {
        var p = list[i]; ctx.beginPath(); ctx.arc(p.x, p.y, S.r, 0, TAU);
        if (i < shown) { ctx.fillStyle = ICE; ctx.shadowColor = 'rgba(216,239,252,.8)'; ctx.shadowBlur = 6 * DPR; ctx.fill(); ctx.shadowBlur = 0; }
        else { ctx.fillStyle = 'rgba(120,132,190,.18)'; ctx.fill(); }
      }
    }
    function grow() {
      if (shown >= LIT) return draw();
      shown = Math.min(LIT, shown + 6); draw(); requestAnimationFrame(grow);
    }
    layout(); draw();
    onScreen(cv, function (v) { if (v && !started) { started = true; grow(); } });
    var rt; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { layout(); draw(); }, 120); });
  }

  /* ── three ways to draw it ────────────────────────────────────────────── */
  function ways() {
    var cvs = document.querySelectorAll('[data-way]');
    function paint() {
      cvs.forEach(function (cv) {
        var S = size(cv), ctx = cv.getContext('2d'), w = S.w, h = S.h, way = cv.getAttribute('data-way');
        ctx.clearRect(0, 0, w, h);
        if (way === 'tree') {
          var R = Math.min(w, h) * .42, r0 = R * .03;
          drawWood(ctx, w / 2, h / 2, geometry(DATA.rings, R, r0), R, r0, DPR * .7, { pr: Math.max(.8, R / 300) });
        } else if (way === 'quarter') {
          var st = DATA.street, max = 0; st.forEach(function (s) { max = Math.max(max, s.a); });
          var gx = w * .05, gw = (w - gx * 2) / st.length, ground = h * .86;
          ctx.fillStyle = 'rgba(156,195,239,.25)'; ctx.fillRect(0, ground, w, 1.5 * DPR);
          st.forEach(function (s, i) {
            var bh = (h * .1) + (h * .62) * Math.sqrt(s.a / max), x = gx + i * gw + gw * .08, bw = gw * .84;
            var hue = Math.floor(hash(i + 7) * 360);
            ctx.fillStyle = 'hsla(' + hue + ',55%,' + (s.t === 'Unnamed payout' ? 22 : 34) + '%,.95)';
            ctx.fillRect(x, ground - bh, bw, bh);
            ctx.fillStyle = 'hsla(' + hue + ',80%,70%,.9)'; ctx.fillRect(x, ground - bh, bw, 2 * DPR);
            // windows: dark until a builder posts a delivery note
            ctx.strokeStyle = 'rgba(5,11,32,.75)'; ctx.lineWidth = DPR;
            for (var yy = ground - bh + 8 * DPR; yy < ground - 8 * DPR; yy += 11 * DPR)
              for (var xx = x + 3 * DPR; xx < x + bw - 6 * DPR; xx += 7 * DPR) ctx.strokeRect(xx, yy, 3.2 * DPR, 5 * DPR);
          });
          ctx.fillStyle = 'rgba(210,206,233,.85)'; ctx.font = '600 ' + 10.5 * DPR + 'px ui-monospace,Consolas,monospace'; ctx.textAlign = 'left';
          ctx.fillText('NOV 2026 · 19 BUILDINGS · WINDOWS DARK UNTIL A NOTE IS POSTED', gx, h * .95);
        } else {
          var R2 = Math.min(w, h) * .46, cx = w / 2, cy = h / 2, geo = geometry(DATA.rings, R2, R2 * .03);
          geo.forEach(function (q) {
            var n = q.g.a.length, mid = (q.a + q.b) / 2, rot = hash(q.g.n) * 6.283;
            for (var k = 0; k < n; k++) {
              if (!q.g.a[k][1]) continue; // only lit windows
              var ang = rot + 6.283 * k / n, j = (hash(q.g.n * 31 + k) - .5) * (q.b - q.a + 4 * DPR);
              var x = cx + Math.cos(ang) * (mid + j), y = cy + Math.sin(ang) * (mid + j), big = q.g.a[k][0] > 1500;
              ctx.beginPath(); ctx.arc(x, y, (big ? 1.6 : 1) * DPR, 0, TAU);
              ctx.fillStyle = big ? '#fff3d6' : 'rgba(253,214,150,.85)'; ctx.shadowColor = AMBER; ctx.shadowBlur = (big ? 8 : 3) * DPR; ctx.fill();
            }
          });
          ctx.shadowBlur = 0;
        }
      });
    }
    paint();
    var rt; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(paint, 150); });
    ways.repaint = paint;
  }

  /* ── loops and the scale rings ────────────────────────────────────────── */
  function loops() {
    var svg = document.getElementById('loopSvg'); if (!svg) return;
    onScreen(svg, function (v) { svg.classList.toggle('run', v && !reduce); });
  }
  function scale() {
    var items = document.querySelectorAll('.sv-scale-list li'), rings = document.querySelectorAll('.sv-scale-svg circle:not(.core)');
    function on(s) {
      items.forEach(function (li) { li.classList.toggle('on', li.getAttribute('data-s') === s); });
      rings.forEach(function (c, i) { c.classList.toggle('on', String(5 - i) === s); });
    }
    items.forEach(function (li) {
      li.tabIndex = 0;
      li.addEventListener('mouseenter', function () { on(li.getAttribute('data-s')); });
      li.addEventListener('focus', function () { on(li.getAttribute('data-s')); });
    });
    on('1');
  }

  /* ── the players ──────────────────────────────────────────────────────── */
  function clock(s) { s = Math.max(0, Math.floor(s || 0)); var m = Math.floor(s / 60), r = s % 60; return m + ':' + (r < 10 ? '0' : '') + r; }
  function players() {
    var all = [].slice.call(document.querySelectorAll('[data-player]'));
    all.forEach(function (el) {
      var au = el.querySelector('audio'), btn = el.querySelector('[data-play]'), seek = el.querySelector('[data-seek]'),
        cur = el.querySelector('[data-cur]'), dur = el.querySelector('[data-dur]'), rate = el.querySelector('[data-rate]'),
        list = el.querySelector('[data-chlist]'), chapters = [], dragging = false, rates = [1, 1.25, 1.5, .85], ri = 0,
        label = btn.getAttribute('aria-label');
      function icon() {
        btn.querySelector('use').setAttribute('href', au.paused ? '#i-play' : '#i-pause');
        btn.setAttribute('aria-label', au.paused ? label : label.replace('Play', 'Pause'));
      }
      btn.addEventListener('click', function () {
        if (au.paused) { all.forEach(function (o) { var a = o.querySelector('audio'); if (a !== au) a.pause(); }); au.play(); } else au.pause();
      });
      au.addEventListener('play', icon); au.addEventListener('pause', icon); au.addEventListener('ended', icon);
      au.addEventListener('loadedmetadata', function () { dur.textContent = clock(au.duration); });
      au.addEventListener('timeupdate', function () {
        cur.textContent = clock(au.currentTime);
        if (!dragging && au.duration) seek.value = Math.round(1000 * au.currentTime / au.duration);
        seek.setAttribute('aria-valuetext', clock(au.currentTime) + ' of ' + clock(au.duration));
        if (chapters.length) {
          var k = 0; chapters.forEach(function (c, i) { if (au.currentTime >= c.t - .5) k = i; });
          [].forEach.call(list.querySelectorAll('button'), function (b, i) { b.setAttribute('aria-current', i === k && au.currentTime > 0 ? 'true' : 'false'); });
        }
      });
      seek.addEventListener('input', function () { dragging = true; if (au.duration) cur.textContent = clock(au.duration * seek.value / 1000); });
      seek.addEventListener('change', function () { dragging = false; if (au.duration) au.currentTime = au.duration * seek.value / 1000; });
      rate.addEventListener('click', function () { ri = (ri + 1) % rates.length; au.playbackRate = rates[ri]; rate.textContent = rates[ri] + '×'; });
      var src = el.getAttribute('data-chapters');
      if (src && list) fetch(src).then(function (r) { return r.json(); }).then(function (cs) {
        chapters = cs;
        cs.forEach(function (c) {
          var li = document.createElement('li'), b = document.createElement('button'), tm = document.createElement('time'), sp = document.createElement('span');
          b.type = 'button'; tm.textContent = clock(c.t); sp.textContent = c.title; b.appendChild(tm); b.appendChild(sp);
          b.addEventListener('click', function () { all.forEach(function (o) { var a = o.querySelector('audio'); if (a !== au) a.pause(); }); au.currentTime = c.t; au.play(); });
          li.appendChild(b); list.appendChild(li);
        });
      }).catch(function () {});
    });
  }

  /* ── 777: every ring lit, for whoever finds it ───────────────────────── */
  function egg() {
    var buf = '';
    addEventListener('keydown', function (e) {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      buf = (buf + e.key).slice(-3);
      if (buf === '777') { gold = !gold; document.body.classList.toggle('gold', gold); if (tree.redraw) tree.redraw(); if (ways.repaint) ways.repaint(); }
    });
  }

  fetch('data/rings.json').then(function (r) { return r.json(); }).then(function (d) {
    DATA = d; tree(); seats(); ways();
  }).catch(function () {
    var c = document.querySelector('.sv-tree .sv-cap'); if (c) c.textContent = 'The ring data did not load. Reload the page to try again.';
  });
  loops(); scale(); players(); egg();
})();
