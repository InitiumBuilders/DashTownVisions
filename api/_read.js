/* What the two readers share. A file whose name starts with an underscore is not an address of its own. */
'use strict';
const UA = { 'user-agent': 'DashTown/1.0 (+https://dash-town.vercel.app)' };
exports.INSIGHT = 'https://insight.dash.org/insight-api';
exports.CENTRAL = 'https://www.dashcentral.org/api/v1';
exports.BLOCK_MS = 157500;                      /* the network aims for a block every 157.5 seconds */

/* one read with a time limit. A miss is null, so one source failing never takes the other down with it */
exports.get = async function (url, ms) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms || 9000);
  try { const r = await fetch(url, { signal: c.signal, headers: UA }); return r.ok ? await r.json() : null; }
  catch (e) { return null; } finally { clearTimeout(t); }
};
exports.num = (v) => { const n = Number(v); return isFinite(n) ? n : null; };
exports.int = (v) => { const n = Number(v); return isFinite(n) ? Math.round(n) : 0; };
/* Text from the chain or from DashCentral is somebody else's writing: plain characters only, and not too many. */
exports.text = (v, max) => String(v == null ? '' : v).replace(/[\x00-\x1f\x7f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max || 120);
/* DashCentral gives times as UTC date strings; the chain gives seconds */
exports.when = (v) => {
  if (v == null || v === '') return null;
  const n = Number(v);
  if (isFinite(n) && n > 1e9) return n > 1e12 ? n : n * 1000;
  const t = Date.parse(String(v).trim().replace(' ', 'T') + 'Z');
  return isFinite(t) ? t : null;
};
/* a proposal's own link, kept only when it is a plain web address */
exports.link = (v) => {
  let u = String(v == null ? '' : v).trim();
  if (!u || /[\s<>"']/.test(u)) return null;
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  try { const x = new URL(u); return (x.protocol === 'https:' || x.protocol === 'http:') ? x.href.slice(0, 300) : null; } catch (e) { return null; }
};
