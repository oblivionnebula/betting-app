// T18 Tester checks for the local test server (serve.js): only files inside app/, GET only, 127.0.0.1 only,
// exact-origin guard, and it really shuts down. Raw HTTP requests (no browser) so odd paths reach the server as typed.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const net = require('net');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { startServer, resolveInside, ROOT } = require('./serve.js');

// Send a raw request line exactly as written (http.request would normalise some paths).
function raw(port, method, target) {
  return new Promise((resolve, reject) => {
    const s = net.connect(port, '127.0.0.1', () => {
      s.write(method + ' ' + target + ' HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n');
    });
    let buf = '';
    s.on('data', (d) => { buf += d.toString('latin1'); });
    s.on('end', () => resolve({ status: Number((buf.match(/^HTTP\/1\.1 (\d+)/) || [])[1]), body: buf.split('\r\n\r\n').slice(1).join('\r\n\r\n') }));
    s.on('error', reject);
  });
}

let server, port;
test.before(async () => { server = await startServer(); port = Number(new URL(server.origin).port); });
test.after(async () => { if (server) await server.close(); });

test('serve: binds to 127.0.0.1 on a random port', () => {
  assert.match(server.origin, /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.ok(port > 0);
});

test('serve: a real file inside app/ is served (GET 200, right type)', async () => {
  const r = await raw(port, 'GET', '/index.html');
  assert.equal(r.status, 200);
  assert.match(r.body, /<html/i);
});

test('serve: path traversal out of app/ is refused (404)', async () => {
  // A secret-looking file next to app/ (in the repo root) and one in the OS temp folder.
  const targets = [
    '/../BRIEF.md', '/../CLAUDE.md', '/../../etc/passwd', '/../../../../../../etc/passwd',
    '/%2e%2e/BRIEF.md', '/%2E%2E/%2E%2E/etc/passwd', '/..%2fBRIEF.md', '/..%2F..%2Fetc%2Fpasswd',
    '/%252e%252e/BRIEF.md', '/..%5cBRIEF.md', '/..\\BRIEF.md', '/src/..%2f..%2f..%2fBRIEF.md',
    '//etc/passwd', '/%2fetc%2fpasswd', '/etc/passwd', 'http://127.0.0.1/../BRIEF.md',
    '/index.html%00.js', '/index.html\0', '/%00', '/%E0%A4%A', '/....//BRIEF.md', '/.%2e/BRIEF.md',
    '/' + path.resolve(ROOT, '..', 'BRIEF.md'), '/' + encodeURIComponent(path.resolve(ROOT, '..', 'BRIEF.md')),
  ];
  for (const t of targets) {
    const r = await raw(port, 'GET', t);
    assert.notEqual(r.status, 200, 'served ' + t);
    assert.doesNotMatch(r.body, /root:|Nebula/, 'leaked content for ' + t);
  }
});

test('serve: resolveInside never returns a path outside app/', () => {
  const bad = ['/../x', '/%2e%2e/x', '/..%2fx', '/..%5c..%5cx', '/a/../../x', '%', '/\0', '/' + os.tmpdir()];
  for (const b of bad) {
    const p = resolveInside(b);
    assert.ok(p === null || p.startsWith(ROOT + path.sep), b + ' -> ' + p);
  }
  assert.equal(resolveInside('/'), null, 'app/ itself is a folder');
  assert.equal(resolveInside('/src'), null);
  assert.equal(resolveInside('/src/'), null);
  assert.equal(resolveInside('/no-such-file.html'), null);
});

test('serve: a symlink inside app/ pointing outside is not followed out (documented gap check)', { skip: process.platform === 'win32' }, async (t) => {
  // Not a T18 requirement (no symlinks in the repo); recorded so a future symlink is noticed.
  const links = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name === '.git') continue;
      const p = path.join(d, e.name);
      if (e.isSymbolicLink()) links.push(p); else if (e.isDirectory()) walk(p);
    }
  }(ROOT));
  assert.deepEqual(links, [], 'symlinks inside app/ would be served through: ' + links.join(', '));
});

test('serve: only GET; POST, PUT, DELETE, PATCH get 405', async () => {
  for (const m of ['POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS']) {
    const r = await raw(port, m, '/index.html');
    assert.equal(r.status, 405, m);
  }
  const before = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  await raw(port, 'PUT', '/index.html');
  assert.equal(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), before, 'PUT changed nothing');
});

test('serve: folders get 404 (no directory listing)', async () => {
  for (const t of ['/', '/src', '/src/', '/test/', '/samples']) {
    const r = await raw(port, 'GET', t);
    assert.equal(r.status, 404, t);
  }
});

test('serve: not reachable on other interfaces', async (t) => {
  const others = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && a.address !== '127.0.0.1') others.push(a.address);
  }
  others.push('::1');
  for (const host of others) {
    const ok = await new Promise((resolve) => {
      const s = net.connect({ port, host, timeout: 1000 }, () => { s.destroy(); resolve(true); });
      s.on('error', () => resolve(false));
      s.on('timeout', () => { s.destroy(); resolve(false); });
    });
    assert.equal(ok, false, 'server reachable on ' + host);
  }
});

test('serve: isOwn matches the exact origin only', () => {
  const o = server.origin;
  assert.equal(server.isOwn(o + '/index.html'), true);
  assert.equal(server.isOwn(o + '/'), true);
  for (const u of [
    'http://127.0.0.1:' + (port + 1) + '/x', 'http://127.0.0.1:' + port + '0/x', 'http://127.0.0.1/x',
    'http://localhost:' + port + '/x', 'https://127.0.0.1:' + port + '/x', o + '.evil.com/x', o + '@evil.com/x',
    'http://127.0.0.1.evil.com:' + port + '/x', 'file:///etc/passwd', 'https://api.open-meteo.com/v1',
  ]) assert.equal(server.isOwn(u), false, u);
});

test('serve: urlFor refuses files outside app/', () => {
  assert.throws(() => server.urlFor('file:///etc/passwd'), /not inside app/);
  assert.throws(() => server.urlFor('../BRIEF.md'), /not inside app/);
  assert.equal(server.urlFor('index.html'), server.origin + '/index.html');
});

test('serve: close() really frees the port, even with an open keep-alive connection', async () => {
  const s = await startServer();
  const p = Number(new URL(s.origin).port);
  const agent = new http.Agent({ keepAlive: true });
  await new Promise((resolve, reject) => http.get({ host: '127.0.0.1', port: p, path: '/index.html', agent }, (res) => { res.resume(); res.on('end', resolve); }).on('error', reject));
  const t0 = Date.now();
  await s.close();
  assert.ok(Date.now() - t0 < 2000, 'close took too long');
  agent.destroy();
  const refused = await new Promise((resolve) => {
    const c = net.connect(p, '127.0.0.1', () => { c.destroy(); resolve(false); });
    c.on('error', () => resolve(true));
  });
  assert.equal(refused, true, 'port still open after close()');
});
