// Learn > Start here > Mythbusters (spec E4): 7 myth cards, True / False taps, verdict + 2–3 bullets,
// answers saved per device in bl.learn.v1 (with lesson progress), "N of 7 answered", reset, and the ≡ menu item.
// Browser checks load the app from a local web server (not file://), so reloads keep localStorage (see T18).
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const path = require('path');
const glossary = require('../src/glossary.js');
const odds = require('../src/odds.js');
const { MYTHS, VERDICTS } = require('../src/myths.js');
const V = require('../src/lesson-view.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

function fakeStorage(start) {
  const m = Object.assign({}, start || {});
  return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, _m: m };
}
const blocked = () => { throw new Error('blocked'); };

// ---- Data ----
test('myths: the seven statements from the spec, each False or Not quite with 2–3 bullets and real glossary words', () => {
  assert.deepEqual(MYTHS.map((m) => m.statement), [
    'Favorites are safer bets.',
    'Hot streaks mean a team or player will keep winning.',
    'The public always loses.',
    'A team that has lost a lot is "due" to win.',
    'A trend that has hit lately proves there\'s value.',
    'A winning record means you\'re making money.',
    'Sharp bettors are always right.'
  ]);
  assert.equal(new Set(MYTHS.map((m) => m.id)).size, 7, 'ids are unique');
  MYTHS.forEach((m) => {
    assert.ok(VERDICTS.includes(m.verdict), m.id + ': verdict ' + m.verdict);
    assert.ok(m.bullets.length >= 2 && m.bullets.length <= 3, m.id + ': 2–3 bullets');
    m.bullets.forEach((b) => assert.ok(b.length <= 170, m.id + ': short bullet (' + b.length + ' chars): ' + b));
    const keys = V.termsIn(m);
    assert.ok(keys.length >= 1, m.id + ': has a glossary word');
    keys.forEach((k) => assert.ok(glossary.TERMS[k], m.id + ': unknown glossary word ' + k));
    assert.doesNotMatch(JSON.stringify(m), /<[a-z/]/i, m.id + ': no HTML in data');
    assert.doesNotMatch(JSON.stringify(m), /bet this|lock|guarantee|sure thing|can't lose|BetMGM|DraftKings|FanDuel/i, m.id + ': education only');
  });
});

test('myths: numbers are price math, labeled "Say…" examples, or our own backtests exactly as in DECISIONS.md', () => {
  const decisions = fs.readFileSync(path.join(__dirname, '..', '..', 'DECISIONS.md'), 'utf8');
  const all = MYTHS.map((m) => m.bullets.join(' ')).join(' ');
  // Our own results: each figure appears in DECISIONS.md.
  assert.match(decisions, /18 bets, 9–9, 50% vs ~53\.5% break-even, −\$113 at \$100\/bet/);
  assert.match(all, /9–9 \(50%\) in 18 bets\. It needed about 53\.5%, so it lost \$113/);
  assert.match(decisions, /50–49 \(50\.5%\) vs 53\.5% needed, −\$552 at \$100\/bet/);
  assert.match(all, /went 50–49, a winning record\. It needed 53\.5%, so it lost \$552/);
  assert.match(decisions, /went Over only 5\/13 \(books adjust fast\)/);
  assert.match(all, /went Over only 5 of 13 times\. Books adjust fast/);
  assert.match(decisions, /moneylines are fairly priced \(all buckets lose after vig\)/);
  // Price math matches odds.js.
  assert.equal(odds.formatPct(odds.breakEven(-200)), '66.7%');
  assert.equal(odds.formatPct(odds.breakEven(-110)), '52.4%');
  assert.match(all, /−200: you risk \$200 to win \$100, so it must win 66\.7%/);
  assert.equal(6 * odds.profit(-200, 200) - 4 * 200, -200); // 6–4 at −200, risking $200 to win $100
  assert.match(all, /go 6–4: \+\$600 − \$800 = −\$200/);
  // Any other percentage sits in a bullet that's a labeled hypothetical ("Say…" / "If…").
  const known = /^(66\.7|52\.4|53\.5|50|60|55)%$/;
  MYTHS.forEach((m) => m.bullets.forEach((b) => {
    (b.match(/\d+(?:\.\d+)?%/g) || []).forEach((n) => assert.match(n, known, m.id + ': unexpected number ' + n));
    if (/\b(60|55)%/.test(b)) assert.match(b, /\b(Say|If)\b/, m.id + ': made-up % must be labeled: ' + b);
  }));
});

// ---- Progress (same bl.learn.v1 store as Betting 101) ----
test('myths: answers save under bl.learn.v1 next to lesson progress, count, reset, and survive storage being blocked', () => {
  const st = fakeStorage({ 'bl.learn.v1': JSON.stringify({ lessons: { 'american-odds': { done: true } } }) });
  const p = V.createProgress(() => st);
  assert.equal(p.mythsAnswered(), 0);
  assert.equal(p.answerMyth('favorites-safer', 'false'), true, 'saved on the device');
  assert.equal(p.answerMyth('public-loses', 'true'), true);
  assert.equal(p.answerMyth('public-loses', 'maybe'), true, 'a bad value forgets the answer');
  assert.equal(p.myth('public-loses'), null);
  p.answerMyth('public-loses', 'true');
  const saved = JSON.parse(st._m['bl.learn.v1']);
  assert.deepEqual(saved, { lessons: { 'american-odds': { done: true } }, myths: { 'favorites-safer': 'false', 'public-loses': 'true' } });
  // A second visit reads both, and marking a lesson done keeps the myths.
  const p2 = V.createProgress(() => st);
  assert.equal(p2.mythsAnswered(), 2);
  assert.equal(p2.myth('favorites-safer'), 'false');
  p2.markDone('moneyline');
  assert.equal(JSON.parse(st._m['bl.learn.v1']).myths['public-loses'], 'true');
  assert.ok(p2.get('american-odds').done);
  // Reset clears myths only.
  p2.resetMyths();
  assert.deepEqual(JSON.parse(st._m['bl.learn.v1']), { lessons: { 'american-odds': { done: true }, moneyline: { done: true } } }, 'reset clears myths only');
  // Myths-only or broken saves.
  assert.equal(V.createProgress(() => fakeStorage({ 'bl.learn.v1': '{"myths":{"due-to-win":"false","old-myth":"true","x":5}}' })).mythsAnswered(), 1);
  assert.equal(V.createProgress(() => fakeStorage({ 'bl.learn.v1': '{ broken' })).mythsAnswered(), 0);
  // Blocked storage: works in memory, reports "not saved".
  const pb = V.createProgress(blocked);
  assert.equal(pb.answerMyth('due-to-win', 'false'), false);
  assert.equal(pb.mythsAnswered(), 1);
  assert.equal(pb.resetMyths(), false);
  // Pure helper doesn't change its input.
  const before = { lessons: {} };
  const after = V.recordMyth(before, 'hot-streaks', 'true');
  assert.deepEqual(before, { lessons: {} });
  assert.equal(after.myths['hot-streaks'], 'true');
});

test('myths: HTML shows True / False before an answer, then the verdict and bullets with glossary buttons', () => {
  const p = V.createProgress(() => fakeStorage());
  let h = V.mythsHtml(p);
  assert.match(h, /0 of 7 answered/);
  assert.equal((h.match(/data-choice="true"/g) || []).length, 7);
  assert.equal((h.match(/data-choice="false"/g) || []).length, 7);
  assert.doesNotMatch(h, /data-myths-reset/, 'nothing to reset yet');
  p.answerMyth('favorites-safer', 'false');
  p.answerMyth('due-to-win', 'true');
  h = V.mythsHtml(p);
  assert.match(h, /2 of 7 answered/);
  assert.match(h, /data-myths-reset/);
  const fav = V.mythCardHtml(MYTHS[0], 0, 'false');
  assert.match(fav, /You said False\. Verdict: <\/span><b class="myth-verdict-word">Not quite<\/b>/);
  assert.match(fav, /Good call\./);
  assert.equal((fav.match(/<li>/g) || []).length, 3, 'three bullets');
  assert.match(fav, /class="term" data-term="break-even"/);
  assert.doesNotMatch(fav, /data-choice/, 'buttons gone once answered');
  const due = V.mythCardHtml(MYTHS[3], 3, 'true');
  assert.match(due, /You said True\. Verdict: <\/span><b class="myth-verdict-word">False<\/b>/);
  // The Start here list shows the Mythbusters entry with its count.
  assert.match(V.listHtml(p), /data-myths-open[\s\S]*2 of 7 answered/);
});

// ---- Browser (served over http, phone width) ----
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

async function openPage(width) {
  const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: true, isMobile: true });
  await context.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
  await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(origin + '/index.html');
  return { page, context, errors };
}
const focusedId = (page) => page.evaluate(() => document.activeElement && document.activeElement.id);

for (const width of [360, 390]) {
  test('myths browser: Start here > Mythbusters, tap answers, 44px targets, no sideways scroll, saved after reload at ' + width + 'px', { skip }, async () => {
    const { page, context, errors } = await openPage(width);
    await page.click('.seg[data-tab="start"]');
    const entry = page.locator('[data-myths-open]');
    await assert.doesNotReject(entry.waitFor());
    assert.match(await entry.innerText(), /0 of 7 answered/);
    await entry.click();
    assert.equal(await focusedId(page), 'myths-title');
    assert.equal(await page.locator('.myth-card').count(), 7);
    const sizes = await page.locator('.myth-btns .btn, #start-body [data-lesson-back]').evaluateAll((bs) => bs.map((b) => [b.getBoundingClientRect().width, b.getBoundingClientRect().height]));
    sizes.forEach(([w, h]) => assert.ok(w >= 44 && h >= 44, 'tap target ' + w + 'x' + h));

    // Tap False on "Favorites are safer bets": verdict + bullets show, focus goes to the verdict.
    await page.click('[data-myth="favorites-safer"][data-choice="false"]');
    const card = page.locator('#myth-favorites-safer');
    assert.match(await card.innerText(), /Verdict: Not quite/);
    assert.equal(await card.locator('.myth-bullets li').count(), 3);
    assert.equal(await focusedId(page), 'myth-favorites-safer-v');
    assert.match(await page.locator('#myth-count').innerText(), /1 of 7 answered/);

    // Keyboard: focus the next True button and press Enter.
    await page.focus('[data-myth="hot-streaks"][data-choice="true"]');
    await page.keyboard.press('Enter');
    assert.match(await page.locator('#myth-hot-streaks').innerText(), /You said True\. Verdict: Not quite/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no sideways scroll');

    // A glossary word in a bullet opens the help sheet.
    await card.locator('.term[data-term="break-even"]').click();
    assert.equal(await page.locator('#sheet-backdrop').isVisible(), true, 'help sheet opens');
    await page.click('#sheet-close');

    // Reload: answers kept.
    await page.reload();
    await page.click('.seg[data-tab="start"]');
    assert.match(await page.locator('[data-myths-open]').innerText(), /2 of 7 answered/);
    await page.click('[data-myths-open]');
    assert.match(await page.locator('#myth-favorites-safer').innerText(), /Verdict: Not quite/);

    // Reset and try again.
    await page.click('[data-myths-reset]');
    assert.match(await page.locator('#myth-count').innerText(), /0 of 7 answered/);
    assert.equal(await page.locator('[data-choice="false"]').count(), 7);
    assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('bl.learn.v1'))).myths, undefined, 'answers cleared');

    // Back goes to the Start here list with focus on the Mythbusters row.
    await page.locator('#start-body [data-lesson-back]').first().click();
    assert.equal(await page.evaluate(() => document.activeElement.hasAttribute('data-myths-open')), true);
    assert.match(await page.locator('body').innerText(), /1-800-GAMBLER/, 'footer stays');
    assert.deepEqual(errors, []);
    await context.close();
  });
}

test('myths browser: ≡ menu "Mythbusters" opens the screen with focus on its heading; no longer "Coming soon"', { skip }, async () => {
  const { page, context, errors } = await openPage(390);
  await page.click('#menu-btn');
  assert.doesNotMatch(await page.locator('.menu-soon-list').innerText(), /Mythbusters/);
  await page.click('[data-menu-go="myths"]');
  assert.equal(await page.locator('#menu-backdrop').isVisible(), false);
  assert.equal(await page.locator('#screen-start').isVisible(), true);
  assert.equal(await focusedId(page), 'myths-title');
  assert.equal(await page.locator('.myth-card').count(), 7);
  const top = await page.locator('#myths-title').evaluate((el) => el.getBoundingClientRect().top);
  assert.ok(top >= 0 && top < 300, 'heading scrolled into view (top ' + top + ')');
  await page.click('#menu-btn');
  assert.equal(await page.getAttribute('[data-menu-go="myths"]', 'aria-current'), 'page');
  assert.deepEqual(errors, []);
  await context.close();
});

test('myths browser: storage blocked still works and says answers last for this visit', { skip }, async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 800 } });
  await context.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
  await context.addInitScript(() => {
    localStorage.setItem('bl-age-ok', 'yes');
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'bl.learn.v1') throw new Error('blocked'); return orig.call(this, k, v); };
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(origin + '/index.html');
  await page.click('.seg[data-tab="start"]');
  await page.click('[data-myths-open]');
  await page.click('[data-myth="sharps-always-right"][data-choice="false"]');
  assert.match(await page.locator('#myth-sharps-always-right').innerText(), /Verdict: False/);
  assert.match(await page.locator('#start-body').innerText(), /isn't saving/);
  assert.deepEqual(errors, []);
  await context.close();
});
