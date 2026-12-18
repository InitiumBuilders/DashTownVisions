/* The ballot of the round that is open now.

   The numbers come from a Dash Core node, read through insight.dash.org: every proposal with its votes and its
   payment window, the pass line, this superblock's budget and its height. DashCentral adds what a node does not
   keep: each proposal's title and owner, how many masternodes there are, and its own estimate of the two dates.
   If the node cannot be reached the ballot falls back to DashCentral's copy of it, and says so in `src`.

   Nothing is stored here and nothing about the visitor is passed on. */
'use strict';
const { INSIGHT, CENTRAL, BLOCK_MS, get, num, int, text, when, link } = require('./_read.js');
const HASH = /^[0-9a-f]{64}$/;

function shape(list, info, tip, budget, pub, now) {
  const I = (info && info.result) || {}, G = (pub && pub.general) || {}, B = (budget && budget.budget) || {};
  const central = {};
  ((budget && budget.proposals) || []).forEach((p) => { if (p && HASH.test(String(p.hash))) central[p.hash] = p; });
  const node = Array.isArray(list) && list.length > 0;

  let proposals;
  if (node) {
    /* type 1 is a proposal; a node also holds the triggers that pay a superblock */
    proposals = list.filter((o) => o && HASH.test(String(o.Hash)) && o.DataObject && Number(o.DataObject.type) === 1).map((o) => {
      const d = o.DataObject, c = central[o.Hash] || {}, name = text(d.name, 60);
      return { hash: o.Hash, name: name, title: text(c.title || d.name, 140), owner: text(c.owner_username, 40),
        ask: num(d.payment_amount) || 0, yes: int(o.YesCount), no: int(o.NoCount), abstain: int(o.AbstainCount),
        start: when(d.start_epoch), end: when(d.end_epoch), total: int(c.total_payment_count) || null,
        page: 'https://www.dashcentral.org/p/' + encodeURIComponent(name), more: link(d.url), talk: int(c.comment_amount) };
    });
  } else {
    proposals = Object.keys(central).map((h) => {
      const c = central[h], name = text(c.name, 60);
      return { hash: h, name: name, title: text(c.title || c.name, 140), owner: text(c.owner_username, 40),
        ask: num(c.monthly_amount) || 0, yes: int(c.yes), no: int(c.no), abstain: int(c.abstain),
        start: null, end: when(c.date_end), total: int(c.total_payment_count) || null,
        page: 'https://www.dashcentral.org/p/' + encodeURIComponent(name), more: link(c.url), talk: int(c.comment_amount) };
    });
  }
  if (!proposals.length && !budget) return null;

  const nodes = int(G.consensus_masternodes) || null, votes = int(G.consensus_masternodes_weighted) || null;
  /* an evonode carries four votes and a masternode one, so the two counts give the number of each */
  let evo = null, regular = null;
  if (nodes && votes && votes >= nodes && (votes - nodes) % 3 === 0) { evo = (votes - nodes) / 3; regular = nodes - evo; }

  /* the pass line: the node's own figure; failing that, what DashCentral's count of votes still needed implies */
  let line = int(I.fundingthreshold) || null;
  if (!line) {
    const c = Object.keys(central).map((h) => central[h]).find((p) => !p.will_be_funded && num(p.remaining_yes_votes_until_funding) > 0);
    if (c) line = int(c.yes) - int(c.no) + int(c.remaining_yes_votes_until_funding);
    else if (votes) line = Math.max(10, Math.floor(votes / 10));
  }

  const cycle = int(I.superblockcycle) || 16616, close = int(I.superblockmaturitywindow) || 1662;
  const superblock = int(I.nextsuperblock) || int(B.superblock) || null;
  const t0 = tip && tip.blocks && tip.blocks[0];
  const height = (t0 && int(t0.height)) || int(G.consensus_blockheight) || null;
  const tipTs = (t0 && int(t0.time) * 1000) || now;
  const cutoffHeight = superblock ? superblock - close : null;

  /* Two estimates of each date: ours from the heights, DashCentral's from its own clock. The page shows the earlier
     one, because a vote cast after the real cutoff does not count for this superblock. */
  const est = (h) => (h && height) ? tipTs + (h - height) * BLOCK_MS : null;
  const ahead = Object.keys(central).map((h) => when(central[h].voting_deadline)).filter((t) => t && t > now);
  const pick = (a, b) => (a && b) ? Math.min(a, b) : (a || b || null);
  const closed = !!(cutoffHeight && height && height >= cutoffHeight);
  const cutoffTs = closed ? est(cutoffHeight) : pick(est(cutoffHeight), ahead.length ? Math.min.apply(null, ahead) : null);
  const payTs = pick(est(superblock), when(B.payment_date));

  return {
    ok: true, at: now, src: { node: node, central: !!budget },
    height: height, tipTs: tipTs, superblock: superblock, cutoffHeight: cutoffHeight, cycle: cycle, closed: closed,
    cutoffTs: cutoffTs, payTs: payTs,
    budget: num(I.governancebudget) || num(B.total_amount) || null, line: line, fee: num(I.proposalfee) || 1,
    nodes: nodes, votes: votes, regular: regular, evo: evo,
    proposals: proposals
  };
}

module.exports = async (req, res) => {
  const [list, info, tip, budget, pub] = await Promise.all([
    get(INSIGHT + '/gobject/list'), get(INSIGHT + '/gobject/info'), get(INSIGHT + '/blocks?limit=1', 6000),
    get(CENTRAL + '/budget'), get(CENTRAL + '/public', 6000)
  ]);
  const out = shape(list, info, tip, budget, pub, Date.now());
  if (!out || !out.line || !out.budget) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ ok: false, why: 'the ballot could not be read' });
  }
  /* one read of the sources every two minutes at most, however many people have the page open */
  res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=900');
  return res.status(200).json(out);
};
module.exports.shape = shape;
