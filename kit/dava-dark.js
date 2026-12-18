/* ═══════════════════════════════════════════════════════════════════════════
   DAVA-DARK v3: the motion engine
   motes   the synapse field: each mote integrates, fires past a threshold and
           sends spikes along its threads; threads that carry spikes strengthen
           (fire together, wire together). The pointer excites what it nears.
   axon    a timeline as a myelinated line: the spike hops orb to orb
   MOTION  the ladder of motion, twelve rungs; ? opens the legend
   river   the energy river: a silk of strands on a slow, breathing wave
   reveal  content arrives (rise, unblur) when it scrolls into view; it is
           visible without JS, and a failsafe shows everything after 2.4s
   light   a soft violet spotlight follows the pointer across glass
   count   numbers count up when first seen
   Every loop runs only while its element is on screen and the tab is visible,
   and holds its frame while the page scrolls (DavaDark.scrolling()).
   Reduced motion: one still frame, no drift.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var DD = window.DavaDark = window.DavaDark || {};
  var reduce = DD.reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  /* the mote spectrum: purple binds, ice and azure light, pink and amber life */
  var PURPLES = ['#c084fc', '#d8effc', '#9cc3ef', '#a855f7', '#f18ac6', '#7282ed', '#f8f1fb', '#fdc26f'];

  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  /* While the page scrolls, every loop holds its last frame and the ambient drift pauses, so the scroll gets the
     whole frame. Loops resume 150ms after the last scroll event and the drift 240ms after. The handler only records
     the time and reads no layout. Pseudo-elements and the small breathers pause through html.dd-held in the CSS. */
  var scrolledAt = 0, amb = [], ambHeld = false, ambT = 0;
  function ambient(run) {
    if (!run) amb = [].slice.call(document.querySelectorAll('.dd-nebula,.dd-haze,.dd-bokeh,svg circle.n'));
    for (var i = 0; i < amb.length; i++) amb[i].style.animationPlayState = run ? '' : 'paused';
    document.documentElement.classList.toggle('dd-held', !run);
  }
  addEventListener('scroll', function () {
    scrolledAt = performance.now();
    if (!ambHeld) { ambHeld = true; ambient(false); }
    clearTimeout(ambT); ambT = setTimeout(function () { ambHeld = false; ambient(true); }, 240);
  }, { passive: true });
  DD.scrolling = function () { return performance.now() - scrolledAt < 150; };

  /* a rAF loop that only runs while `el` is on screen and the page is visible, and holds while the page scrolls */
  DD.loop = function (el, frame) {
    var onScreen = true, raf = 0, last = 0, stopped = false;
    function tick(t) {
      raf = 0;
      if (stopped || !onScreen || document.hidden) return;
      if (t - scrolledAt < 150) { last = 0; raf = requestAnimationFrame(tick); return; }
      var dt = last ? Math.min(48, t - last) : 16.7; last = t;
      frame(t, dt);
      raf = requestAnimationFrame(tick);
    }
    function go() { if (!raf && !stopped && onScreen && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { onScreen = es[es.length - 1].isIntersecting; go(); }, { rootMargin: '80px' }).observe(el);
    }
    document.addEventListener('visibilitychange', go);
    go();
    return { stop: function () { stopped = true; }, kick: go };
  };

  /* soft glow sprites, one per colour, drawn once */
  var sprites = {};
  function sprite(c) {
    if (sprites[c]) return sprites[c];
    var s = document.createElement('canvas'); s.width = s.height = 64;
    var g = s.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.14, rgba(c, .95));
    r.addColorStop(.42, rgba(c, .28)); r.addColorStop(1, rgba(c, 0));
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return (sprites[c] = s);
  }

  var pointer = { x: -1e4, y: -1e4 };
  addEventListener('pointermove', function (e) { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
  addEventListener('pointerleave', function () { pointer.x = pointer.y = -1e4; });

  /* ── motes: the synapse field ────────────────────────────────────────────
     Each mote is a small neuron. It holds a charge that leaks; a spike that
     reaches it adds to the charge; past the threshold it fires and sends
     spikes along its threads. Threads that carry spikes strengthen and glow,
     so the field slowly learns the paths it uses (fire together, wire
     together). The pointer excites the motes near it: attention is input. */
  DD.motes = function (cv, o) {
    o = o || {};
    var ctx = cv.getContext('2d'), P = [], spikes = [], trails = [], W = 0, H = 0, dpr = 1, ids = 0, wts = {};
    var pal = o.palette || PURPLES, link = o.link || 128, fixed = o.fixed !== false;
    function spawn(anywhere) {
      var z = .35 + Math.random() * .65;
      return { id: ids++, x: Math.random() * W, y: anywhere ? Math.random() * H : H + 24, z: z,
        r: (.7 + Math.random() * 1.6) * z, vx: (Math.random() - .5) * .07, vy: -(.04 + Math.random() * .16) * z,
        ph: Math.random() * 6.283, tw: .4 + Math.random() * 1.1, c: pal[(Math.random() * pal.length) | 0],
        v: Math.random() * .4, refr: 0, flash: 0, ring: 1 };
    }
    function size() {
      /* a phone's address bar sliding away fires resize; when the canvas keeps its size, nothing is rebuilt */
      if (W && cv.clientWidth === W && cv.clientHeight === H) return;
      dpr = Math.min(o.dpr || 1.5, window.devicePixelRatio || 1);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = Math.max(1, W * dpr | 0); cv.height = Math.max(1, H * dpr | 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.min(o.max || (W < 700 ? 44 : 110), W * H / (o.density || 15000)));
      while (P.length < n) P.push(spawn(true));
      P.length = n;
    }
    function key(a, b) { return a.id < b.id ? a.id + ':' + b.id : b.id + ':' + a.id; }
    function fire(a, via) {
      if (a.refr > 0 || a.z < .6) return;
      a.v = 0; a.refr = 1700; a.flash = 1; a.ring = 0;
      if (via) wts[via] = Math.min(1, (wts[via] || 0) + .28);
      var D2 = link * link, sent = 0;
      for (var j = 0; j < P.length && sent < 3 && spikes.length < 16; j++) {
        var b = P[j]; if (b === a || b.z < .6) continue;
        var dx = a.x - b.x, dy = a.y - b.y; if (dx * dx + dy * dy < D2) { spikes.push({ a: a, b: b, t: 0, k: key(a, b), c: a.c }); sent++; }
      }
    }
    function draw(dt) {
      var k = dt / 16.7, i, j, a, b, dx, dy, d2, D2 = link * link;
      var rect = fixed ? null : cv.getBoundingClientRect();
      var mx = pointer.x - (rect ? rect.left : 0), my = pointer.y - (rect ? rect.top : 0);
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < P.length; i++) {
        a = P[i];
        if (!reduce) {
          a.ph += .012 * k * a.tw;
          a.x += (a.vx + Math.sin(a.ph) * .05) * k; a.y += a.vy * k;
          dx = a.x - mx; dy = a.y - my; d2 = dx * dx + dy * dy;
          if (d2 < 19600) { var f = (1 - d2 / 19600) * .35 * k / Math.sqrt(d2 + 1); a.x += dx * f; a.y += dy * f; a.v += (1 - d2 / 19600) * .012 * k; }
          a.v *= Math.exp(-dt / 2600); if (a.refr > 0) a.refr -= dt;
          a.flash *= Math.exp(-dt / 380); a.ring += dt / 900;
          if (a.v >= 1) fire(a);
          if (a.y < -24 || a.x < -40 || a.x > W + 40) { P[i] = spawn(false); }
        }
      }
      if (!reduce && dt && Math.random() < (o.rate || .55) * dt / 1000) { a = P[(Math.random() * P.length) | 0]; if (a) a.v += .75 + Math.random() * .4; }
      /* no standing threads: a path exists only while a signal crosses it, then
         lingers for a breath (the field remembering), so the sky never becomes a mesh */
      ctx.lineCap = 'round';
      for (i = trails.length - 1; i >= 0; i--) {
        var tr = trails[i]; tr.life -= dt / 1500; if (tr.life <= 0) { trails.splice(i, 1); continue; }
        var cxp = (tr.a.x + tr.b.x) / 2 - (tr.b.y - tr.a.y) * .14, cyp = (tr.a.y + tr.b.y) / 2 + (tr.b.x - tr.a.x) * .14;
        ctx.strokeStyle = tr.c; ctx.globalAlpha = tr.life * tr.life * (.1 + tr.w * .16); ctx.lineWidth = .6 + tr.w * .7;
        ctx.beginPath(); ctx.moveTo(tr.a.x, tr.a.y); ctx.quadraticCurveTo(cxp, cyp, tr.b.x, tr.b.y); ctx.stroke();
      }
      for (i = spikes.length - 1; i >= 0; i--) {
        var q = spikes[i], wq = wts[q.k] || 0; q.t += (.016 + wq * .014) * k;
        if (q.t >= 1) {
          spikes.splice(i, 1);
          trails.push({ a: q.a, b: q.b, c: q.c, w: wq, life: 1 });
          var tg = q.b; if (tg.refr <= 0) { tg.v += .5 + wq * .45; if (tg.v >= 1) fire(tg, q.k); }
          continue;
        }
        /* the signal travels the same gentle arc the trail will keep */
        var mxq = (q.a.x + q.b.x) / 2 - (q.b.y - q.a.y) * .14, myq = (q.a.y + q.b.y) / 2 + (q.b.x - q.a.x) * .14;
        for (var c = 0; c < 4; c++) {
          var tt = Math.max(0, q.t - c * .035), uu = 1 - tt;
          var px = uu * uu * q.a.x + 2 * uu * tt * mxq + tt * tt * q.b.x, py = uu * uu * q.a.y + 2 * uu * tt * myq + tt * tt * q.b.y;
          var sz = (c ? 11 - c * 2 : 13) * (1 + wq * .4);
          ctx.globalAlpha = (c ? .5 - c * .1 : .95) * (.7 + wq * .3);
          ctx.drawImage(sprite(q.c), px - sz / 2, py - sz / 2, sz, sz);
        }
      }
      for (i = 0; i < P.length; i++) {
        a = P[i];
        /* far motes are stars: small, crisp, slow to twinkle; near ones carry a soft light */
        var s = a.r * (a.z < .6 ? 5 : 8.5) * (.85 + .15 * Math.sin(a.ph * 2)) * (1 + a.flash * 2.2 + a.v * .25);
        ctx.globalAlpha = Math.min(1, (a.z < .6 ? .35 : .45) + .35 * Math.sin(a.ph * 1.3) + a.flash * .6);
        ctx.drawImage(sprite(a.c), a.x - s / 2, a.y - s / 2, s, s);
        if (a.ring < 1 && a.flash > .05) {
          var fs = 26 + a.ring * 30; ctx.globalAlpha = (1 - a.ring) * (1 - a.ring) * .32;
          ctx.drawImage(sprite(a.c), a.x - fs / 2, a.y - fs / 2, fs, fs);
        }
      }
      for (var kk in wts) { wts[kk] *= Math.exp(-dt / 30000); if (wts[kk] < .01) delete wts[kk]; }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    /* paint once at mount and on resize, so the field exists before any frame does */
    size(); draw(0); addEventListener('resize', function () { size(); draw(0); });
    if (reduce) return { stop: function () {} };
    return DD.loop(cv, function (t, dt) { draw(dt); });
  };

  /* ── river: a silk of light on a slow wave ───────────────────────────── */
  DD.river = function (cv, o) {
    o = o || {};
    var ctx = cv.getContext('2d'), W = 0, H = 0, dpr = 1, T = Math.random() * 1000;
    var N = o.strands || 30, amp = o.amp || .16, speed = o.speed || 1;
    var stops = o.stops || ['#5782b5', '#7282ed', '#a855f7', '#f18ac6', '#fdc26f', '#d8effc', '#9cc3ef', '#7282ed'];
    function size() {
      /* a phone's address bar sliding away fires resize; when the canvas keeps its size, nothing is rebuilt */
      if (W && cv.clientWidth === W && cv.clientHeight === H) return;
      dpr = Math.min(o.dpr || 1.5, window.devicePixelRatio || 1);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = Math.max(1, W * dpr | 0); cv.height = Math.max(1, H * dpr | 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function y(x, p, t) {
      var u = x / W, env = .35 + .65 * Math.sin(Math.PI * u);
      var spread = (.25 + .75 * (.5 + .5 * Math.sin(u * 7.1 + t * .23))) * H * .085;
      return H * (o.y || .5)
        + H * amp * env * (Math.sin(u * 6.3 + t * .41 + p * 1.6) * .62 + Math.sin(u * 13.7 - t * .29 + p * 2.9) * .38)
        + (p - .5) * spread * 2;
    }
    function draw(dt) {
      T += dt / 1000 * speed;
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      var g = ctx.createLinearGradient(0, 0, W, 0);
      for (var s = 0; s < stops.length; s++) g.addColorStop(s / (stops.length - 1), stops[s]);
      ctx.strokeStyle = g; ctx.lineCap = 'round';
      var step = Math.max(5, W / 220), x, i;
      ctx.globalAlpha = o.glow || .06;
      for (var w = 0; w < 3; w++) {
        ctx.lineWidth = H * (.05 + w * .045); ctx.beginPath();
        for (x = -10; x <= W + 10; x += step) { var yy = y(x, .5, T + w * .3); x < 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); }
        ctx.stroke();
      }
      ctx.lineWidth = 1.1;
      for (i = 0; i < N; i++) {
        var p = i / (N - 1);
        ctx.globalAlpha = (o.alpha || .1) + (o.alpha2 || .26) * Math.sin(p * Math.PI);
        ctx.beginPath();
        for (x = -10; x <= W + 10; x += step) { var v = y(x, p, T); x < 0 ? ctx.moveTo(x, v) : ctx.lineTo(x, v); }
        ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    /* paint once at mount and on resize: the river is there even if no frame ever comes */
    size(); draw(0); addEventListener('resize', function () { size(); draw(0); });
    if (reduce) return { stop: function () {} };
    return DD.loop(cv, function (t, dt) { draw(dt); });
  };

  /* ── count-up ───────────────────────────────────────────────────────── */
  DD.count = function (el) {
    var to = parseFloat(el.getAttribute('data-count')), dec = (el.getAttribute('data-count').split('.')[1] || '').length;
    var pre = el.getAttribute('data-prefix') || '', suf = el.getAttribute('data-suffix') || '';
    if (reduce || isNaN(to)) { el.textContent = pre + to.toFixed(dec) + suf; return; }
    var t0 = 0, dur = 1400, end = pre + to.toFixed(dec) + suf, done = false;
    function f(t) { if (done) return; t0 = t0 || t; var u = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - u, 4);
      el.textContent = pre + (to * e).toFixed(dec) + suf; if (u < 1) requestAnimationFrame(f); else done = true; }
    requestAnimationFrame(f);
    /* the true number lands even if frames never come (background tab, throttled pane) */
    setTimeout(function () { done = true; el.textContent = end; }, dur + 250);
  };


  /* ── the ladder of motion ────────────────────────────────────────────────
     Twelve motions, one per leverage point, from her atlas (#17 to #28).
     Move at the rung the moment means: a figure arriving is M12, a signal
     reaching the person who can act is M6, stillness is M1. Elements say
     which rung they move at with data-rung="M6"; the legend reads them. */
  DD.MOTION = [
    ['M12', 17, 'Parameters', 'A number arrives', 'Counts land on their true value. The smallest move: a value changes and the structure stays.'],
    ['M11', 18, 'Buffer Size', 'A vessel fills', 'Rings and meters rise to their level, the way a stock buffers a flow.'],
    ['M10', 19, 'Physical Structure', 'The structure draws itself', 'Lines, loops and charts draw on, so the plumbing appears before the numbers.'],
    ['M9', 20, 'Delays', 'The signal waits at the gap', 'A spike leaps node to node along a myelinated line: hop, pause, hop. A delay you can see.'],
    ['M8', 21, 'Balancing Loop Strength', 'It breathes back to rest', 'Halos swell and settle; springs overshoot a little and return.'],
    ['M7', 22, 'Reinforcing Loop Gain', 'One firing becomes many', 'Cascades in the world and avalanches in the sky: a change that feeds itself.'],
    ['M6', 23, 'Information Flows', 'A spike crosses a synapse', 'Pulses run the threads and buses: information reaching whoever can act on it.'],
    ['M5', 24, 'Rules of the System', 'Things arrive in order', 'Reveals follow a rule: one after another, never all at once.'],
    ['M4', 25, 'Self-Organization', 'What fires together wires together', 'Pathways that carry signals brighten with use. The field learns while you watch.'],
    ['M3', 26, 'Goals of the System', 'Everything turns toward one light', 'One warm point per page, the lever, where the eye keeps returning.'],
    ['M2', 27, 'Paradigm', 'The light at the rim', 'The shimmer in headlines and the iridescent rim: the lens everything else is seen through.'],
    ['M1', 28, 'Transcending Paradigms', 'Stillness that still speaks', 'With reduced motion, every page holds one still frame that tells the whole story.']
  ];

  /* ── the axon: a timeline that carries a spike, node to node ─────────── */
  DD.axon = function (tl, o) {
    o = o || {};
    var orbs = [].slice.call(tl.querySelectorAll('.dd-orb'));
    if (orbs.length < 2 || reduce) return { spike: function () {} };
    tl.classList.add('dd-axon');
    var sp = document.createElement('i'); sp.className = 'dd-axon-spike'; sp.setAttribute('aria-hidden', 'true'); tl.appendChild(sp);
    var busy = false, seen = false, onScreen = false, timer = 0;
    function centers() {
      var r = tl.getBoundingClientRect();
      return orbs.map(function (b) { var q = b.getBoundingClientRect(); return [q.left + q.width / 2 - r.left, q.top + q.height / 2 - r.top]; });
    }
    function flash(b) { orbs.forEach(function (x) { x.classList.remove('spike'); }); b.classList.add('spike'); setTimeout(function () { b.classList.remove('spike'); }, 450); }
    function run() {
      if (busy || !sp.animate) return; busy = true;
      var c = centers(), i = 0;
      sp.style.transform = 'translate(' + c[0][0] + 'px,' + c[0][1] + 'px)'; sp.style.opacity = '1';
      (function hop() {
        flash(orbs[i]);
        if (i === c.length - 1) { setTimeout(function () { sp.style.opacity = '0'; busy = false; if (o.onDone) o.onDone(); }, 260); return; }
        var a = c[i], b = c[++i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), dur = 80 + d * .45;
        sp.animate([{ transform: 'translate(' + a[0] + 'px,' + a[1] + 'px)' }, { transform: 'translate(' + b[0] + 'px,' + b[1] + 'px)' }],
          { duration: dur, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' });
        /* the node of Ranvier: the signal waits, then leaps. A timer drives the
           sequence, so a hidden tab can slow it but never strand it. */
        setTimeout(hop, dur + 170);
      })();
    }
    function cycle() { clearTimeout(timer); if (onScreen && !document.hidden) { run(); timer = setTimeout(cycle, o.every || 11000); } }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        onScreen = es[0].isIntersecting;
        if (onScreen && !seen) { seen = true; setTimeout(cycle, o.delay || 500); }
        else if (onScreen) cycle(); else clearTimeout(timer);
      }, { threshold: .35 }).observe(tl);
    }
    return { spike: run };
  };

  /* ── the legend: press ? to read the motion on this page ─────────────── */
  DD.legend = function () {
    var sheet = document.querySelector('.dd-legend');
    if (sheet) return sheet;
    var present = {};
    [].forEach.call(document.querySelectorAll('[data-rung]'), function (el) { present[el.getAttribute('data-rung')] = 1; });
    present.M1 = 1;
    sheet = document.createElement('div');
    sheet.className = 'dd-legend dd-glass dd-blur'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'false');
    sheet.setAttribute('aria-labelledby', 'dd-legend-title'); sheet.hidden = true;
    var rows = DD.MOTION.filter(function (m) { return present[m[0]]; }).map(function (m) {
      return '<li data-for="' + m[0] + '"><span class="dd-legend-rung">' + m[0] + '</span><div><p class="dd-legend-name">' + m[3] +
        '</p><p class="dd-legend-meta"><span class="dd-key">#' + m[1] + ' ' + m[2] + '</span> · ' + m[4] + '</p></div></li>';
    }).join('');
    sheet.innerHTML = '<div class="dd-legend-head"><p class="dd-h3" id="dd-legend-title">Read the motion</p>' +
      '<button type="button" class="dd-btn dd-btn-glass dd-btn-sm" data-dd-legend-close aria-label="Close the legend">Close</button></div>' +
      '<p class="dd-legend-lead">Every movement on this page is one rung of the leverage ladder, from her atlas. Hover a rung to light what moves at it.</p>' +
      '<ol class="dd-legend-list">' + rows + '</ol>';
    document.body.appendChild(sheet);
    var opener = null;
    function hl(r, on) { [].forEach.call(document.querySelectorAll('[data-rung="' + r + '"]'), function (el) { el.classList.toggle('dd-rung-hl', on); }); }
    sheet.addEventListener('pointerover', function (e) { var li = e.target.closest('li[data-for]'); [].forEach.call(sheet.querySelectorAll('li'), function (x) { hl(x.getAttribute('data-for'), x === li); }); });
    sheet.addEventListener('pointerleave', function () { DD.MOTION.forEach(function (m) { hl(m[0], false); }); });
    sheet.querySelector('[data-dd-legend-close]').addEventListener('click', function () { DD.legendToggle(false); });
    var hideT = 0;
    DD.legendToggle = function (show) {
      show = show === undefined ? sheet.hidden : show;
      if (show) { clearTimeout(hideT); opener = document.activeElement; sheet.hidden = false; requestAnimationFrame(function () { sheet.classList.add('in'); }); sheet.querySelector('[data-dd-legend-close]').focus(); }
      else { sheet.classList.remove('in'); DD.MOTION.forEach(function (m) { hl(m[0], false); }); hideT = setTimeout(function () { sheet.hidden = true; }, reduce ? 0 : 320); if (opener && opener.focus) opener.focus(); }
    };
    return sheet;
  };

  /* ── init: sky, reveal, light, counts, gates ─────────────────────────── */
  /* the mark leans toward the pointer, a few degrees, and settles when it leaves */
  function marks() {
    [].forEach.call(document.querySelectorAll('.dd-mark'), function (m) {
      var img = m.querySelector('img'); if (!img) return;
      m.addEventListener('pointermove', function (e) { var r = m.getBoundingClientRect(); img.style.setProperty('--rx', ((e.clientX - r.left) / r.width - .5) * 22 + 'deg'); img.style.setProperty('--ry', (.5 - (e.clientY - r.top) / r.height) * 22 + 'deg'); });
      m.addEventListener('pointerleave', function () { img.style.setProperty('--rx', '0deg'); img.style.setProperty('--ry', '0deg'); });
    });
  }
  /* streaks: two or three ribbons of light crossing behind a panel, each a long bezier drawn once and
     sent along its own path on its own clock (M6). Seeded, so a page draws the same ribbons every visit.
     DD.streaks(section, { n: 3, hues: ['#f18ac6','#c084fc','#9cc3ef','#fdc26f'], seed: 7 }) */
  DD.streaks = function (host, o) {
    o = o || {};
    var n = o.n || 3, H = o.hues || ['#f18ac6', '#c084fc', '#9cc3ef', '#fdc26f'], seed = o.seed || 7;
    function R() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    var box = document.createElement('div'); box.className = 'dd-streaks'; box.setAttribute('aria-hidden', 'true');
    var id = 'st' + Math.floor(R() * 1e6), defs = '', paths = '';
    for (var i = 0; i < n; i++) {
      var y0 = 20 + R() * 60, y1 = 20 + R() * 60, c1 = R() * 100, c2 = R() * 100, a = H[i % H.length], b = H[(i + 1) % H.length];
      var d = 'M-10,' + y0.toFixed(1) + ' C30,' + c1.toFixed(1) + ' 70,' + c2.toFixed(1) + ' 110,' + y1.toFixed(1);
      defs += '<linearGradient id="' + id + i + '" x1="0" x2="1"><stop stop-color="' + a + '" stop-opacity="0"/><stop offset=".35" stop-color="' + a + '"/><stop offset=".65" stop-color="' + b + '"/><stop offset="1" stop-color="' + b + '" stop-opacity="0"/></linearGradient>';
      var dur = (12 + R() * 10).toFixed(1) + 's', off = (-R() * 12).toFixed(1) + 's', w = (1.2 + R() * 1.6).toFixed(1);
      paths += '<path class="s" d="' + d + '" stroke="url(#' + id + i + ')" stroke-width="' + w + '" vector-effect="non-scaling-stroke" style="--d:' + dur + ';--o:' + off + '"/>';
    }
    box.innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><defs>' + defs + '</defs>' + paths + '</svg>';
    var cs = getComputedStyle(host); if (cs.position === 'static') host.style.position = 'relative';
    host.insertBefore(box, host.firstChild);
    if (!host.hasAttribute('data-dd-anim')) host.setAttribute('data-dd-anim', '');
    return box;
  };
  /* bokeh: a few out-of-focus lights with a brighter rim, scattered once, never a ring around anything */
  DD.bokeh = function (host, o) {
    o = o || {};
    var n = o.n || 7, H = o.hues || ['#f18ac6', '#fdc26f', '#9cc3ef', '#c084fc', '#d8effc'], seed = o.seed || 11, out = [];
    function R() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    for (var i = 0; i < n; i++) {
      var d = document.createElement('i'); d.className = 'dd-bokeh disc'; d.setAttribute('aria-hidden', 'true');
      var sz = 14 + R() * 42;
      d.style.cssText = 'left:' + (R() * 100).toFixed(1) + '%;top:' + (R() * 100).toFixed(1) + '%;width:' + sz.toFixed(0) + 'px;height:' + sz.toFixed(0) + 'px;--c:' + H[i % H.length] + ';animation-delay:' + (-R() * 14).toFixed(1) + 's;opacity:' + (.3 + R() * .35).toFixed(2);
      host.appendChild(d); out.push(d);
    }
    return out;
  };

  DD.init = function (o) {
    o = o || {};
    var doc = document.documentElement, body = document.body;
    if (o.sky !== false && !document.querySelector('.dd-sky')) {
      var sky = document.createElement('div'); sky.className = 'dd-sky';
      sky.setAttribute('aria-hidden', 'true');
      sky.innerHTML = '<i class="dd-nebula n1"></i><i class="dd-nebula n2"></i><i class="dd-nebula n3"></i><i class="dd-nebula n4"></i><canvas class="dd-motes"></canvas><i class="dd-grain"></i>';
      body.insertBefore(sky, body.firstChild);
    }
    var motes = document.querySelector('.dd-sky .dd-motes');
    if (motes && o.motes !== false) DD.motes(motes, o.motesOpts);
    var io = 'IntersectionObserver' in window;
    var reveals = [].slice.call(document.querySelectorAll('.dd-reveal'));
    [].forEach.call(document.querySelectorAll('[data-stagger]'), function (g) {
      [].forEach.call(g.querySelectorAll(':scope > .dd-reveal'), function (c, i) { c.style.setProperty('--i', i); });
    });
    if (io && !reduce) {
      doc.classList.add('dd-js');
      var ro = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); } });
      }, { threshold: .12, rootMargin: '0px 0px -6% 0px' });
      reveals.forEach(function (r) { ro.observe(r); });
      setTimeout(function () { reveals.forEach(function (r) { r.classList.add('in'); }); }, 2400);
    }
    [].forEach.call(document.querySelectorAll('[data-count]'), function (el) {
      if (!io) return DD.count(el);
      var co = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { DD.count(el); co.disconnect(); } }, { threshold: .4 });
      co.observe(el);
    });
    if (io) {
      var go = new IntersectionObserver(function (es) {
        es.forEach(function (e) { e.target.classList.toggle('dd-off', !e.isIntersecting); });
      }, { rootMargin: '60px' });
      [].forEach.call(document.querySelectorAll('[data-dd-anim]'), function (s) { go.observe(s); });
    }
    if (!reduce && window.matchMedia && matchMedia('(hover:hover)').matches) {
      document.addEventListener('pointermove', function (e) {
        var g = e.target.closest && e.target.closest('.dd-glass');
        if (!g) return;
        var r = g.getBoundingClientRect();
        g.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        g.style.setProperty('--my', (e.clientY - r.top) + 'px');
      }, { passive: true });
    }
    document.addEventListener('visibilitychange', function () {
      body.classList.toggle('dd-off', document.hidden);
    });
    [].forEach.call(document.querySelectorAll('.dd-timeline[data-axon]'), function (t) { DD.axon(t); });
    marks();
    if (o.legend !== false) {
      document.addEventListener('keydown', function (e) {
        var tag = (e.target && e.target.tagName) || '';
        if (e.key === '?' && !/INPUT|TEXTAREA|SELECT/.test(tag) && !(e.target && e.target.isContentEditable)) { DD.legend(); DD.legendToggle(); }
        else if (e.key === 'Escape' && document.querySelector('.dd-legend:not([hidden])')) DD.legendToggle(false);
      });
      document.addEventListener('click', function (e) { var d = e.target.closest && e.target.closest('[data-dd-legend]'); if (d) { d.classList.remove('trace'); void d.offsetWidth; d.classList.add('trace'); DD.legend(); DD.legendToggle(); } });
      /* the door to the legend wears her sigil: it breathes at rest (M8) and its loops trace once when pressed (M6) */
      document.querySelectorAll('[data-dd-legend]').forEach(function (d) { if (!d.querySelector('.dd-sigil')) d.insertAdjacentHTML('afterbegin', '<svg class="dd-sigil" viewBox="0 0 48 48" fill="none" aria-hidden="true">' +
        '<circle class="l a" cx="18" cy="24" r="11.5"/><circle class="l b" cx="30" cy="24" r="11.5"/>' +
        '<circle class="n" cx="24" cy="14.7" r="2"/><circle class="n" cx="24" cy="33.3" r="2"/></svg>'); });
    }
    if (!DD.signed) {
      DD.signed = true;
      try { console.log('%c\u25EF\u25EF  Dava-Dark', 'color:#c084fc;font:600 14px Inter,system-ui,sans-serif',
        '\nEvery movement here is one rung of the leverage ladder. Press ? on the page to read the motion.'); } catch (e) {}
    }
    return DD;
  };
})();
