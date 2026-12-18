/* The newest blocks on the Dash chain, read from a node through insight.dash.org.
   The page asks for this while the town is on screen, so the town can move when a block is found. */
'use strict';
const { INSIGHT, get, int, text } = require('./_read.js');

function shape(j) {
  const bl = ((j && j.blocks) || []).filter((b) => b && int(b.height) > 0);
  if (!bl.length) return null;
  return { ok: true, height: int(bl[0].height),
    blocks: bl.slice(0, 4).map((b) => ({ height: int(b.height), ts: int(b.time) * 1000, by: text(b.poolInfo && b.poolInfo.poolName, 40), txs: int(b.txlength) })) };
}

module.exports = async (req, res) => {
  const out = shape(await get(INSIGHT + '/blocks?limit=4', 7000));
  if (!out) { res.setHeader('Cache-Control', 'no-store'); return res.status(502).json({ ok: false, why: 'the chain could not be read' }); }
  res.setHeader('Cache-Control', 'public, s-maxage=20, stale-while-revalidate=120');
  return res.status(200).json(out);
};
module.exports.shape = shape;
