/* Dash.Town: the arithmetic of a round. The browser and the tests run this same file.

   The rules are the network's, as the Dash docs give them (Understanding Dash Governance):
   · a proposal passes when yes leads no by the pass line, a tenth of all votes and never fewer than ten;
   · a superblock pays the passing proposals in order of that lead, each in full while it still fits the budget,
     and none in part; one that does not fit is skipped, and a smaller one behind it can still be paid;
   · it pays a proposal only if the superblock's time falls inside the proposal's payment window, give or take two hours.

   Nothing here predicts a vote. It only does the sums on the votes that have been cast, and on the ones a visitor says they hold. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.DashRound = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var CYCLE_MS = 16616 * 157.5 * 1000, EDGE_MS = 2 * 3600 * 1000;
  var HASH = /^[0-9a-f]{64}$/, LETTER = { yes: 'y', no: 'n', abstain: 'a' }, WORD = { y: 'yes', n: 'no', a: 'abstain' };

  /* can this superblock pay the proposal at all? Where the window's start is not known it is worked out from its end. */
  function payable(p, payTs) {
    if (!payTs || !p.end) return true;
    var start = p.start || (p.end - (p.total || 1) * CYCLE_MS);
    return start - EDGE_MS <= payTs && payTs <= p.end + EDGE_MS;
  }

  /* The round as the network would pay it if the vote closed now.
     mine = { weight, picks }: the visitor's votes are added on top, as if none of them had been cast yet. */
  function settle(g, mine) {
    var w = mine && mine.weight > 0 ? Math.floor(mine.weight) : 0, picks = (mine && mine.picks) || {};
    var rows = g.proposals.map(function (p) {
      var v = w ? picks[p.hash] : null, net = p.yes - p.no + (v === 'yes' ? w : 0) - (v === 'no' ? w : 0);
      return { p: p, net: net, short: Math.max(0, g.line - net), pass: net >= g.line, payable: payable(p, g.payTs), paid: false, rank: 0 };
    });
    var order = rows.filter(function (r) { return r.pass && r.payable; })
      .sort(function (a, b) { return b.net - a.net || (a.p.hash < b.p.hash ? 1 : -1); });
    var left = g.budget, paid = 0, count = 0;
    order.forEach(function (r, i) {
      r.rank = i + 1;
      if (r.p.ask <= left + 1e-9) { r.paid = true; left -= r.p.ask; paid += r.p.ask; count++; }
    });
    var by = {}; rows.forEach(function (r) { by[r.p.hash] = r; });
    return { rows: rows, by: by, order: order, passing: rows.filter(function (r) { return r.pass; }).length,
      inLine: order.length, count: count, paid: paid, left: Math.max(0, left) };
  }

  /* the town a visitor would build: what their yes votes add up to against this superblock's budget */
  function plan(g, picks) {
    var out = { yes: 0, no: 0, abstain: 0, sum: 0, later: 0, total: g.proposals.length };
    g.proposals.forEach(function (p) {
      var v = picks[p.hash];
      if (v === 'yes') { out.yes++; if (payable(p, g.payTs)) out.sum += p.ask; else out.later++; }
      else if (v === 'no') out.no++;
      else if (v === 'abstain') out.abstain++;
    });
    out.chosen = out.yes + out.no + out.abstain;
    out.open = out.total - out.chosen;
    out.over = Math.max(0, out.sum - g.budget);
    out.room = Math.max(0, g.budget - out.sum);
    return out;
  }

  /* the commands a masternode owner types into Dash Core to cast the plan. Only hashes that came from the chain get in. */
  function commands(g, picks) {
    var out = [];
    g.proposals.forEach(function (p) {
      var v = picks[p.hash];
      if (HASH.test(p.hash) && LETTER[v]) out.push('gobject vote-many ' + p.hash + ' funding ' + v);
    });
    return out;
  }

  /* a plan in a link: the first eight characters of each proposal's hash and one letter */
  function encode(g, picks) {
    return g.proposals.filter(function (p) { return LETTER[picks[p.hash]]; })
      .map(function (p) { return p.hash.slice(0, 8) + LETTER[picks[p.hash]]; }).join('.');
  }
  function decode(g, s) {
    var picks = {}, lost = 0;
    String(s == null ? '' : s).split('.').forEach(function (t) {
      var m = /^([0-9a-f]{8})([yna])$/.exec(t);
      if (!m) { if (t) lost++; return; }
      var hit = g.proposals.filter(function (p) { return p.hash.slice(0, 8) === m[1]; });
      if (hit.length === 1) picks[hit[0].hash] = WORD[m[2]]; else lost++;
    });
    return { picks: picks, lost: lost };
  }

  return { CYCLE_MS: CYCLE_MS, payable: payable, settle: settle, plan: plan, commands: commands, encode: encode, decode: decode };
});
