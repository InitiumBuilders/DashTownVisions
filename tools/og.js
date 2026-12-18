/* The share image: the town as the saved chain data draws it, held still for the camera. */
(function () {
  var t = window.__og = DashTown.mount(document.getElementById('cv'), { scene: 'town', frame: { cx: .755, half: .3 } });
  if (!t) return;
  fetch('/api/gov').then(function (r) { return r.json(); }).then(function (g) {
    var s = DashRound.settle(g, null);
    t.round({ regular: g.regular, evo: g.evo, lots: g.proposals.map(function (p) { var r = s.by[p.hash]; return { hash: p.hash, lead: r.net / g.line, pick: 0, paid: r.paid }; }) });
    t.block(24, false);
    window.__ogReady = true;
  });
})();
