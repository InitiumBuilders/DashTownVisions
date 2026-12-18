/* Dash.Town: the film that opens the town.
   Every visit starts with August's film, once in each browser session. The wide cut plays where the screen is
   wide and the tall cut where it is tall, and turning the device swaps the cut at the same moment of the film.
   It plays muted until the visitor turns the sound on, and it steps aside when they skip it, when it ends, or
   when the browser cannot play it. A visitor who asks for less motion or less data sees the film's last title
   card with a button to play it. The town behind it holds still while it plays. Nothing about the visitor is
   sent anywhere; the only thing kept is a note in this tab that the film has been shown. */
(function () {
  'use strict';
  var doc = document.documentElement, KEY = 'dashtown.film';
  var CUTS = {
    wide: { avc: '/film/dashtown-wide-v1.mp4', av1: '/film/dashtown-wide-v1-av1.mp4', poster: '/film/dashtown-wide-v1.jpg', w: 1920, h: 1080 },
    tall: { avc: '/film/dashtown-tall-v1.mp4', av1: '/film/dashtown-tall-v1-av1.mp4', poster: '/film/dashtown-tall-v1.jpg', w: 1080, h: 1920 }
  };
  var AV1 = 'video/mp4; codecs="av01.0.08M.10, mp4a.40.2"';
  var STATES = ['is-leaving', 'is-playing', 'is-paused', 'is-waiting', 'is-still'];
  function mq(q) { return window.matchMedia ? window.matchMedia(q) : { matches: false }; }
  function seen() { try { return sessionStorage.getItem(KEY) === 'seen'; } catch (e) { return false; } }
  function note() { try { sessionStorage.setItem(KEY, 'seen'); } catch (e) {} }
  var tallQ = mq('(max-aspect-ratio: 1/1)'), still = mq('(prefers-reduced-motion: reduce)').matches;
  var net = navigator.connection || {}, light = !!net.saveData || /(^|-)2g$/.test(net.effectiveType || '');

  var F = window.DashFilm = {
    on: false,
    open: function (o) { ready(function () { if (wire()) begin(o || {}); }); },
    close: function () { leave(); }
  };
  /* the film is in place before the first paint, so the page never flashes in front of it */
  var first = !seen() || location.hash === '#film';
  if (first) { F.on = true; doc.classList.add('film-on'); note(); }

  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }

  var box, v, soundB, skipB, playB, main, cut = '', src = '', from = null, waitT = 0, leaveT = 0, fadeId = 0, wired = false, away = null;
  function hold(on) { if (window.DashTown && window.DashTown.hold) window.DashTown.hold(on); }
  function flag(name, on) { box.classList.toggle(name, !!on); }
  function clear() { STATES.forEach(function (n) { flag(n, 0); }); }

  function wire() {
    if (wired) return true;
    box = document.getElementById('film');
    if (!box) return false;
    v = box.querySelector('video'); soundB = document.getElementById('filmSound');
    skipB = document.getElementById('filmSkip'); playB = document.getElementById('filmPlay');
    main = document.querySelector('main');
    v.muted = true; v.defaultMuted = true; v.playsInline = true;
    v.addEventListener('playing', function () { clearTimeout(waitT); flag('is-playing', 1); flag('is-waiting', 0); flag('is-paused', 0); flag('is-still', 0); });
    v.addEventListener('waiting', function () { clearTimeout(waitT); waitT = setTimeout(function () { if (F.on) flag('is-waiting', 1); }, 600); });
    v.addEventListener('pause', function () { if (F.on && !v.ended && !document.hidden) { flag('is-paused', 1); label(); } });
    v.addEventListener('ended', leave);
    v.addEventListener('error', failed);
    v.addEventListener('volumechange', label);
    v.addEventListener('click', toggle);
    soundB.addEventListener('click', function () { if (v.paused) play(true); else v.muted = !v.muted; });
    skipB.addEventListener('click', leave);
    playB.addEventListener('click', function () { play(true); });
    window.addEventListener('keydown', keys, true);   /* ahead of the page's own shortcuts, which wait while the film is up */
    /* the film waits while the page is out of sight, and goes on from the same moment when the visitor is back */
    document.addEventListener('visibilitychange', function () {
      if (!F.on) return;
      if (document.hidden) { if (!v.paused) { away = !v.muted; v.pause(); } }
      else if (away !== null) { var s = away; away = null; play(s); }
    });
    /* nothing behind the film scrolls while it plays */
    box.addEventListener('wheel', function (e) { e.preventDefault(); }, { passive: false });
    box.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });
    if (tallQ.addEventListener) tallQ.addEventListener('change', turn); else if (tallQ.addListener) tallQ.addListener(turn);
    /* "Watch the film", from anywhere on the page */
    document.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('[data-film]');
      if (!t || F.on) return;
      e.preventDefault(); from = t; begin({ sound: true });
    });
    wired = true;
    return true;
  }

  ready(function () {
    if (!wire()) { F.on = false; doc.classList.remove('film-on'); return; }
    if (first) begin({});
  });

  /* which copy this browser plays: AV1 where it plays well, H.264 everywhere else */
  function choose(c, done) {
    var f = CUTS[c], mc = navigator.mediaCapabilities;
    if (!v.canPlayType || !v.canPlayType(AV1)) { done(f.avc); return; }
    if (!mc || !mc.decodingInfo) { done(c === 'wide' ? f.av1 : f.avc); return; }
    mc.decodingInfo({ type: 'file', video: { contentType: AV1, width: f.w, height: f.h, bitrate: 1500000, framerate: 30 } }).then(function (r) {
      /* a phone plays AV1 only on hardware made for it; a wide screen also plays it when the browser expects it to run smoothly */
      done(r.supported && (r.powerEfficient || (c === 'wide' && r.smooth)) ? f.av1 : f.avc);
    }, function () { done(f.avc); });
  }
  function set(s) { if (src !== s) { src = s; v.src = s; } }

  function begin(o) {
    clearTimeout(leaveT); cancelAnimationFrame(fadeId);
    F.on = true; doc.classList.add('film-on'); clear();
    if (main) main.inert = true;
    hold(true);
    try { box.focus({ preventScroll: true }); } catch (e) { box.focus(); }
    cut = tallQ.matches ? 'tall' : 'wide';
    v.volume = 1;
    if ((still || light) && !o.sound) { card(); return; }
    v.removeAttribute('poster');
    choose(cut, function (s) { if (F.on) { set(s); play(!!o.sound); } });
  }

  /* the film's last title card, with a button to play it */
  function card() { v.poster = CUTS[cut].poster; flag('is-still', 1); label(); }

  function play(sound) {
    if (document.hidden) { away = !!sound; return; }   /* a page opened in a background tab waits for its visitor */
    if (!src) { choose(cut, function (s) { if (F.on) { set(s); play(sound); } }); return; }
    v.muted = !sound; flag('is-still', 0); flag('is-paused', 0); label();
    var p = v.play();
    if (p && p.then) p.then(null, function (e) {
      if (!F.on || (e && e.name === 'AbortError')) return;
      if (!v.muted) { play(false); return; }   /* the browser wants a tap before it plays sound, so the film plays muted */
      card();                                   /* it holds even a muted film until a tap */
    });
  }
  function toggle() { if (!F.on) return; if (v.paused) play(!v.muted); else v.pause(); }

  function label() {
    soundB.classList.toggle('is-on', !v.muted);
    soundB.querySelector('span').textContent = v.muted ? 'Sound on' : 'Sound off';
    playB.querySelector('span').textContent = v.currentTime > 1 && !v.ended ? 'Play' : 'Play the film';
  }

  /* a copy the browser refuses: the H.264 copy from the same moment, and if that fails too, the town */
  function failed() {
    if (!F.on || !src) return;
    var f = CUTS[cut];
    if (src === f.av1) { var t = v.currentTime || 0, sound = !v.muted; set(f.avc); from0(t); play(sound); return; }
    leave();
  }
  /* where a new copy starts. Before its metadata is in, a browser may not take the time, so it is set again when the metadata arrives. */
  function from0(t) {
    if (!(t > 0)) return;
    var s0 = src;
    try { v.currentTime = t; } catch (e) {}
    if (v.readyState < 1) v.addEventListener('loadedmetadata', function once() {
      v.removeEventListener('loadedmetadata', once);
      if (src === s0 && Math.abs(v.currentTime - t) > .5) { try { v.currentTime = t; } catch (e) {} }
    });
  }

  /* the device turned: the other cut, from the same moment */
  function turn() {
    if (!F.on || !box) return;
    var c = tallQ.matches ? 'tall' : 'wide';
    if (c === cut) return;
    cut = c;
    if (box.classList.contains('is-still')) { v.poster = CUTS[c].poster; if (src) { src = ''; v.removeAttribute('src'); v.load(); } return; }
    var t = v.currentTime || 0, going = !v.paused, sound = !v.muted;
    choose(c, function (s) { if (!F.on) return; set(s); from0(t); if (going) play(sound); });
  }

  function keys(e) {
    if (!F.on) return;
    e.stopPropagation();
    var k = e.key, onButton = e.target && e.target.closest && e.target.closest('button');
    if (k === 'Escape') { e.preventDefault(); leave(); return; }
    if (k === 'm' || k === 'M') { v.muted = !v.muted; return; }
    if (!onButton && (k === ' ' || k === 'k' || k === 'K')) { e.preventDefault(); toggle(); return; }
    if (!onButton && /^(PageUp|PageDown|ArrowUp|ArrowDown|Home|End)$/.test(k)) e.preventDefault();
  }

  /* the film fades into the town; its sound fades with it, and the copy is let go so it stops downloading */
  function leave() {
    if (!F.on || !box) return;
    F.on = false; away = null; clearTimeout(waitT);
    flag('is-leaving', 1);
    if (main) main.inert = false;
    hold(false);
    var back = from, ms = still ? 150 : 800, v0 = v.volume, t0 = performance.now();
    from = null;
    (function fade(now) {
      var k = Math.min(1, (now - t0) / ms);
      try { v.volume = v0 * (1 - k); } catch (e) {}
      if (k < 1) fadeId = requestAnimationFrame(fade);
    })(t0);
    leaveT = setTimeout(function () {
      cancelAnimationFrame(fadeId);
      doc.classList.remove('film-on'); clear();
      v.pause(); v.removeAttribute('src'); v.removeAttribute('poster'); src = '';
      try { v.load(); } catch (e) {}
      if (back && back.focus) { try { back.focus({ preventScroll: true }); } catch (e) {} }
      if (location.hash === '#film' && history.replaceState) history.replaceState(null, '', location.pathname + location.search);
    }, ms);
  }
})();
