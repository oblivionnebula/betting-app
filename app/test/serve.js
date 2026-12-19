// Tiny local web server for browser tests that reload the page (BOARD T18).
// Headless Chromium sometimes loses localStorage across a reload of a file:// page; served from
// http://127.0.0.1 it doesn't. Only tests that reload use this — the rest stay on file://, the way Nebula opens the app.
// Serves files inside app/ only, GET only, on a random free port. Test-only; never used by the app.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { fileURLToPath } = require('url');

const ROOT = path.resolve(__dirname, '..'); // app/
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

// Resolve a request path to a file inside ROOT, or null (outside app/, missing, a folder, or a bad path).
function resolveInside(urlPath) {
  let rel;
  try { rel = decodeURIComponent(urlPath.split(/[?#]/)[0]); } catch (e) { return null; }
  if (rel.includes('\0')) return null;
  const p = path.resolve(ROOT, '.' + path.posix.normalize('/' + rel));
  if (p !== ROOT && !p.startsWith(ROOT + path.sep)) return null;
  try { if (!fs.statSync(p).isFile()) return null; } catch (e) { return null; }
  return p;
}

// Starts the server. Returns { origin, urlFor(fileUrlOrPath), close() }.
async function startServer() {
  const server = http.createServer((req, res) => {
    if (req.method !== 'GET') { res.writeHead(405, { Allow: 'GET' }); return res.end(); }
    const p = resolveInside(req.url);
    if (!p) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(p).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(p).pipe(res);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  // urlFor(FILE_URL) -> http://127.0.0.1:<port>/.test-index-<pid>.html (the fixture copy that sits in app/).
  function urlFor(file) {
    const abs = String(file).startsWith('file:') ? fileURLToPath(file) : path.resolve(ROOT, file);
    const rel = path.relative(ROOT, abs);
    if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('not inside app/: ' + file);
    return origin + '/' + rel.split(path.sep).map(encodeURIComponent).join('/');
  }
  // Exact-origin check for route guards: lets the page's own files through without opening up other hosts or ports.
  const isOwn = (u) => u === origin || u.startsWith(origin + '/');
  return {
    origin, urlFor, isOwn,
    close: () => new Promise((resolve) => { server.closeAllConnections(); server.close(() => resolve()); }),
  };
}

module.exports = { startServer, resolveInside, ROOT };
