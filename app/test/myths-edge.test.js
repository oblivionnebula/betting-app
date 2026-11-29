// Tester (2026-11-29), E4 Mythbusters edge cases: corrupt / blocked bl.learn.v1, lesson + myth progress kept together,
// double taps, keyboard only (Tab), all 7 answered at 360px, console errors. Served over http (not file://), see T18.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const path = require('path');
const V = require('../src/lesson-view.js');
const { MYTHS } = require('../src/myths.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

function fakeStorage(start) {
  const m = Object.assign({}, start || {});
  return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, _m: m };
}

test('myths edge: corrupt bl.learn.v1 values never crash and never count junk answers', () => {
  const bad = ['{not json', 'null', '[]', '"str"', '42', '{"myths":"abc"}', '{"myths":[1,2]}', '{"myths":null,"lessons":null}',
    '{"myths":{"favorites-safer":"maybe","x":"true"}}', '{"lessons":"x","myths":{"due-to-win":true}}', '{"myths":{"__proto__":"true"}}'];
  bad.forEach((raw) => {
    const st = fakeStorage({ 'bl.learn.v1': raw });
    const p = V.createProgress(() => st);
    assert.equal(p.mythsAnswered(), 0, raw);
    assert.doesNotThrow(() => V.mythsHtml(p), raw);
    assert.doesNotThrow(() => V.listHtml(p), raw);
    assert.equal(p.answerMyth('favorites-safer', 'false'), true, raw);
    assert.equal(p.mythsAnswered(), 1, raw);
    JSON.parse(st._m['bl.learn.v1']);
  });
});

test('myths edge: lesson progress survives myth saves/reset, and myth answers survive lesson saves', () => {
  const st = fakeStorage({ 'bl.learn.v1': JSON.stringify({ lessons: { 'odds-101': { done: true } } }) });
  let p = V.createProgress(() => st);
  p.answerMyth('hot-streaks', 'true');
  p.resetMyths();
  p.answerMyth('due-to-win', 'false');
  p = V.createProgress(() => st);
  assert.deepEqual(p.get('odds-101'), { done: true });
  p.markDone('lesson-x');
  p = V.createProgress(() => st);
  assert.equal(p.myth('due-to-win'), 'false');
  assert.deepEqual(p.get('odds-101'), { done: true });
  // Unknown myth ids (e.g. from a future/removed myth) don't push the count over 7.
  MYTHS.forEach((m) => p.answerMyth(m.id, 'true'));
  p.answerMyth('old-removed-myth', 'false');
  assert.equal(p.mythsAnswered(), 7);
  assert.match(V.mythsHtml(p), /7 of 7 answered/);
  // getItem itself throws (storage fully blocked)
  const q = V.createProgress(() => { throw new Error('blocked'); });
  assert.equal(q.answerMyth('due-to-win', 'false'), false);
  assert.equal(q.mythsAnswered(), 1);
});

function serve() {
  const root = path.join(__dirname, '..');
  const server = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]);
    const f = path.join(root, u === '/' ? 'index.html' : u);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}
let browser, server, origin;
test.before(async () => {
  if (!playwright) return;
  browser = await playwright.chromium.launch();
  server = await serve();
  origin = 'http://127.0.0.1:' + server.address().port;
});
test.after(async () => { if (browser) await browser.close(); if (server) server.close(); });

async function openPage(width, init) {
  const context = await browser.newContext({ viewport: { width, height: 740 }, hasTouch: true, isMobile: true });
  await context.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
  await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/net::ERR_FAILED|Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.goto(origin + '/index.html');
  return { page, context, errors };
}

test('myths edge browser: corrupt JSON in storage, all 7 answered at 360px, double taps, no sideways scroll', { skip }, async () => {
  const { page, context, errors } = await openPage(360, () => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('bl.learn.v1', '{broken'); } });
  await page.click('.seg[data-tab="start"]');
  assert.match(await page.locator('[data-myths-open]').innerText(), /0 of 7 answered/);
  await page.click('[data-myths-open]');
  // Double tap True on the first card: second tap must not answer anything else or throw.
  await page.dblclick('[data-myth="favorites-safer"][data-choice="true"]');
  assert.match(await page.locator('#myth-count').innerText(), /1 of 7 answered/, 'double tap counts once');
  // Rapid taps on both buttons of one card (programmatic, same frame).
  await page.evaluate(() => { document.querySelector('[data-myth="hot-streaks"][data-choice="true"]').click(); const f = document.querySelector('[data-myth="hot-streaks"][data-choice="false"]'); if (f) f.click(); });
  assert.match(await page.locator('#myth-hot-streaks').innerText(), /You said True/);
  for (const m of MYTHS.slice(2)) {
    await page.click('[data-myth="' + m.id + '"][data-choice="false"]');
    const v = await page.locator('#myth-' + m.id + '-v').evaluate((el) => { const r = el.getBoundingClientRect(); return [r.top, r.bottom, window.innerHeight]; });
    assert.ok(v[0] >= 0 && v[1] <= v[2], m.id + ' verdict visible after tap: ' + v);
  }
  assert.match(await page.locator('#myth-count').innerText(), /7 of 7 answered/);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no sideways scroll (all answered, 360)');
  const wide = await page.evaluate(() => [...document.querySelectorAll('#start-body *')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5).map((e) => e.className || e.tagName));
  assert.deepEqual(wide, [], 'nothing pokes past the right edge');
  const small = await page.locator('#start-body button:not(.term)').evaluateAll((bs) => bs.filter((b) => b.offsetParent).map((b) => [b.textContent.trim(), b.getBoundingClientRect().width, b.getBoundingClientRect().height]).filter(([, w, h]) => w < 44 || h < 44));
  assert.deepEqual(small, [], 'buttons 44px+');
  await page.reload();
  await page.click('.seg[data-tab="start"]');
  assert.match(await page.locator('[data-myths-open]').innerText(), /7 of 7 answered/);
  assert.deepEqual(errors, []);
  await context.close();
});

test('myths edge browser: keyboard only (Tab / Enter / Space) from the Mythbusters row', { skip }, async () => {
  const { page, context, errors } = await openPage(390);
  await page.click('.seg[data-tab="start"]');
  await page.focus('[data-myths-open]');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'myths-title');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-myth') + '/' + document.activeElement.getAttribute('data-choice')), 'favorites-safer/true');
  await page.keyboard.press('Tab');
  await page.keyboard.press(' ');
  assert.match(await page.locator('#myth-favorites-safer').innerText(), /You said False/);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'myth-favorites-safer-v');
  // Next Tab goes to the first glossary word in the answer, then on to the next card's True.
  const seen = [];
  for (let i = 0; i < 6; i++) { await page.keyboard.press('Tab'); seen.push(await page.evaluate(() => document.activeElement.getAttribute('data-term') || document.activeElement.getAttribute('data-myth') + '/' + document.activeElement.getAttribute('data-choice'))); }
  assert.ok(seen.includes('hot-streaks/true'), 'Tab reaches next card: ' + seen.join(', '));
  const ring = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle + ' ' + getComputedStyle(document.activeElement).boxShadow);
  assert.notEqual(ring.trim(), 'none none', 'focus is visible');
  // Reset by keyboard keeps lesson progress.
  await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('bl.learn.v1')); p.lessons = { 'odds-101': { done: true } }; localStorage.setItem('bl.learn.v1', JSON.stringify(p)); });
  await page.reload();
  await page.click('.seg[data-tab="start"]');
  await page.click('[data-myths-open]');
  await page.focus('[data-myths-reset]');
  await page.keyboard.press('Enter');
  const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('bl.learn.v1')));
  assert.deepEqual(saved.lessons, { 'odds-101': { done: true } }, 'lesson progress kept after myth reset');
  assert.equal(saved.myths, undefined);
  assert.ok(['myths-title'].includes(await page.evaluate(() => document.activeElement.id)), 'focus after reset on heading');
  assert.deepEqual(errors, []);
  await context.close();
});

test('myths edge browser: localStorage getter throws entirely (SecurityError) — app still works', { skip }, async () => {
  const { page, context, errors } = await openPage(390, () => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } });
  });
  if (await page.locator('#age-yes').isVisible()) await page.click('#age-yes');
  await page.click('.seg[data-tab="start"]');
  const entry = page.locator('[data-myths-open]');
  await entry.click({ timeout: 3000 });
  await page.click('[data-myth="due-to-win"][data-choice="false"]');
  assert.match(await page.locator('#myth-count').innerText(), /1 of 7 answered/);
  assert.match(await page.locator('#start-body').innerText(), /isn't saving/);
  assert.deepEqual(errors, [], 'no errors: ' + errors.join(' | '));
  await context.close();
});
