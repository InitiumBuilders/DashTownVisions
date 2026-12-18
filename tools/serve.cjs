/* The site on this machine: its files, and the two readers under /api, so the page runs here the way it runs live.
   usage: node tools/serve.cjs [port]
   DT_FIXTURE=1 answers /api from tools/fixtures instead of the network, with the fixture's dates moved to today,
   so a check gives the same answer every time it runs. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), PORT = Number(process.argv[2]) || 4820, FIX = !!process.env.DT_FIXTURE;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg', '.md': 'text/markdown; charset=utf-8' };
const HIDDEN = /^\/(tools|api|\.git|\.vercel|shots|node_modules)(\/|$)|^\/(README|SPEC)\.md$|\.(log|txt|sh)$/;
/* DT_TOOLS=1 also serves the page the share image is drawn from */
const OPEN = process.env.DT_TOOLS ? /^\/tools\/og\.(html|js)$/ : null;
function hidden(p) { return HIDDEN.test(p) && !(OPEN && OPEN.test(p)); }

function fixture(name) {
  const j = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', name + '.json'), 'utf8'));
  if (name === 'gov') {
    const d = Date.now() - j.at;
    ['at', 'tipTs', 'cutoffTs', 'payTs'].forEach((k) => { if (j[k]) j[k] += d; });
    j.proposals.forEach((p) => { if (p.start) p.start += d; if (p.end) p.end += d; });
  } else if (name === 'chain') {
    const d = Date.now() - 60000 - j.blocks[0].ts;
    j.blocks.forEach((b) => { b.ts += d; });
    if (process.env.DT_NEXT_BLOCK) { j.height += 1; j.blocks.unshift({ height: j.height, ts: Date.now() - 5000, by: 'A test pool', txs: 3 }); j.blocks.length = 4; }
  }
  return j;
}
function api(name, req, res) {
  const shim = { code: 200, setHeader(k, v) { res.setHeader(k, v); }, status(c) { this.code = c; return this; },
    json(o) { res.statusCode = this.code; res.setHeader('content-type', TYPES['.json']); res.end(JSON.stringify(o)); } };
  if (FIX) { res.setHeader('cache-control', 'no-store'); return shim.json(fixture(name)); }
  Promise.resolve(require('../api/' + name + '.js')(req, shim)).catch(() => { res.statusCode = 500; res.end('{"ok":false}'); });
}

http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { res.statusCode = 400; return res.end(); }
  if (p === '/api/gov' || p === '/api/chain') return api(p.slice(5), req, res);
  /* a picture the page sends of itself lands in shots/, so it can be looked at at full size. This machine only. */
  if (p === '/__shot' && req.method === 'POST') {
    const name = (new URL(req.url, 'http://x').searchParams.get('name') || '').replace(/[^a-z0-9-]/gi, '').slice(0, 60) || 'shot', parts = [];
    let size = 0;
    req.on('data', (c) => { size += c.length; if (size < 4e7) parts.push(c); });
    req.on('end', () => { fs.mkdirSync(path.join(ROOT, 'shots'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'shots', name + '.png'), Buffer.concat(parts)); res.end('ok'); });
    return;
  }
  if (p.endsWith('/')) p += 'index.html';
  let f = path.join(ROOT, p), code = 200;
  const inside = f === ROOT || f.startsWith(ROOT + path.sep);
  if (!inside || hidden(p) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    if (inside && !hidden(p) && fs.existsSync(f + '.html')) f += '.html';
    else { f = path.join(ROOT, '404.html'); code = 404; }          /* the town's own page for an address that is not part of it */
  }
  res.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream');
  res.setHeader('cache-control', 'no-store');
  /* a film is read in pieces, the way the live host serves it */
  const size = fs.statSync(f).size, m = code === 200 && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  res.setHeader('accept-ranges', 'bytes');
  if (m && (m[1] || m[2])) {
    const a = m[1] ? +m[1] : Math.max(0, size - +m[2]), b = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
    if (a > b || a >= size) { res.statusCode = 416; res.setHeader('content-range', 'bytes */' + size); return res.end(); }
    res.statusCode = 206; res.setHeader('content-range', 'bytes ' + a + '-' + b + '/' + size); res.setHeader('content-length', b - a + 1);
    return fs.createReadStream(f, { start: a, end: b }).pipe(res);
  }
  res.statusCode = code; res.setHeader('content-length', size);
  fs.createReadStream(f).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log('dash-town on http://127.0.0.1:' + PORT + (FIX ? ' (fixtures)' : '')));
