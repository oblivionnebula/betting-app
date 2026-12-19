// E13a (Tess): try to break the library search — odd input, injection, rapid typing, double tap,
// keyboard-only, 320/390/1280px, seeded progress untouched, Back/return keeps the text, network off,
// public build. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../src/library-search.js');
const glossary = require('../src/glossary.js');
const { LESSONS } = require('../src/lessons.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const ALLOWED_HOSTS = ['api.open-meteo.com', 'site.api.espn.com'];
const SRC = { terms: glossary.TERMS, findTerm: glossary.findTerm, lessons: LESSONS };
const find = (q, extra) => S.search(q, Object.assign({}, SRC, extra || {}));
const ids = (r) => r.lessons.map((l) => l.id);
const ALPHA = Object.keys(glossary.TERMS).sort((a, b) => glossary.TERMS[a].term.localeCompare(glossary.TERMS[b].term));

// ---------- Unit: odd input ----------

test('E13a Tess: spaces only / tabs / newlines behave like an empty box', () => {
  for (const q of ['   ', '\t', '\n \n', undefined, null]) {
    const r = find(q);
    assert.deepEqual(r.words, ALPHA, JSON.stringify(q));
    assert.deepEqual(r.lessons, []);
    assert.deepEqual(r.myths, []);
  }
});

test('E13a Tess: uppercase and extra spaces give the same results', () => {
  assert.deepEqual(find('VIG'), find('vig'));
  assert.deepEqual(find('  Vig  '), find('vig'));
  assert.deepEqual(ids(find('JUICE')), ids(find('juice')));
  assert.ok(ids(find('JUICE')).includes('implied-vig'));
  assert.deepEqual(find('over    49.5'), find('over 49.5'));
});

test('E13a Tess: en dash and em dash minus behave like "-"', () => {
  const a = find('-150');
  assert.deepEqual(find('–150').lessons, a.lessons);
  assert.deepEqual(find('—150').lessons, a.lessons);
});

test('E13a Tess: very long text and regex/HTML characters do not throw and find nothing odd', () => {
  const long = 'parlay '.repeat(2000);
  const t0 = Date.now();
  const r = find(long);
  assert.ok(Date.now() - t0 < 2000, 'long query is fast');
  assert.ok(r.total >= 0);
  assert.equal(find('x'.repeat(10000)).total, 0);
  for (const q of ['.*', '(', '[[', ']]', '[[juice', '|', '\\', '<script>alert(1)</script>', '"><img src=x onerror=alert(1)>', '?', '$$$', '%', '\u0000']) {
    const res = find(q);
    assert.ok(Array.isArray(res.lessons) && Array.isArray(res.words), q);
    for (const l of res.lessons) assert.ok(!l.snippet.includes('[['), q + ' ' + l.snippet);
  }
  assert.equal(find('[[').lessons.length, 0, 'raw [[ marks are not searchable');
  assert.equal(find('<script>').total, 0);
});

test('E13a Tess: every typed word must appear, including for a linked word', () => {
  assert.equal(find('vig zzzz').total, 0);
  assert.equal(find('juice zzzz').total, 0);
  assert.ok(ids(find('juice implied')).includes('implied-vig'));
});

test('E13a Tess: one character = words only; two = lessons appear', () => {
  for (const q of ['v', 'a', '-', '5', ' p ']) assert.deepEqual(find(q).lessons, [], q);
  assert.ok(find('pa').lessons.length > 0);
});

test('E13a Tess: lesson order is title matches first, then course order', () => {
  for (const q of ['parlay', 'odds', 'line', 'the', 'vig', 'bet']) {
    const r = find(q);
    const firstRest = r.lessons.findIndex((l) => l.where !== 'title');
    if (firstRest >= 0) assert.ok(r.lessons.slice(firstRest).every((l) => l.where !== 'title'), q + ' titles first');
    const titled = r.lessons.filter((l) => l.where === 'title').map((l) => l.n);
    const rest = r.lessons.filter((l) => l.where !== 'title').map((l) => l.n);
    assert.deepEqual(titled, [...titled].sort((a, b) => a - b), q);
    assert.deepEqual(rest, [...rest].sort((a, b) => a - b), q);
    assert.equal(new Set(ids(r)).size, r.lessons.length, q + ' no duplicates');
  }
});

test('E13a Tess: myths hook tolerates bad shapes (no crash) and returns nothing for empty', () => {
  assert.deepEqual(find('favorites', { myths: [] }).myths, []);
  assert.deepEqual(find('favorites', { myths: null }).myths, []);
  const r = find('favorites', { myths: [null, {}, { id: 'x' }, { id: 'favorites', title: 'Favorites are safer bets', text: 'not an array' }] });
  assert.deepEqual(r.myths.map((m) => m.id), ['favorites']);
  assert.equal(find('f', { myths: [{ id: 'favorites', title: 'Favorites are safer bets', text: [] }] }).myths.length, 0, '1 char: no myths');
});

// ---------- Browser ----------

let browser;
test.before(async () => { if (playwright) browser = await playwright.chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

const SEED = JSON.stringify({ lessons: { moneyline: { done: true }, 'american-odds': { done: true } } });

async function open(width, opts) {
  opts = opts || {};
  const { FILE_URL } = require('./fixture-app.js');
  const context = await browser.newContext({ viewport: { width, height: 800 } });
  const outside = [];
  await context.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith('file:')) return route.continue();
    outside.push(u);
    return route.abort();
  });
  if (opts.seed) {
    await context.addInitScript((seed) => {
      if (!sessionStorage.getItem('seeded')) { localStorage.setItem('bl.learn.v1', seed); sessionStorage.setItem('seeded', '1'); }
    }, opts.seed);
  }
  const page = await context.newPage();
  const errors = [], dialogs = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss(); });
  await page.goto(opts.url || FILE_URL);
  if (await page.locator('#age-gate').isVisible()) await page.click('#age-yes');
  await page.click('.tab[data-tab="glossary"]');
  return { page, context, errors, outside, dialogs };
}
const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const progress = (page) => page.evaluate(() => localStorage.getItem('bl.learn.v1'));
const badHosts = (outside) => outside.filter((u) => !ALLOWED_HOSTS.includes(new URL(u).hostname));

test('E13a Tess browser: spaces only, HTML/script text, very long text, uppercase, punctuation', { skip }, async () => {
  const { page, context, errors, dialogs, outside } = await open(390);
  const wordCount = ALPHA.length;

  await page.fill('#gloss-search', '     ');
  assert.equal(await page.locator('#gloss-list .gloss-item').count(), wordCount, 'spaces only = full list');
  assert.ok(await page.locator('#lib-words-head').isHidden());
  assert.ok(await page.locator('#lib-lessons-group').isHidden());
  assert.equal((await page.textContent('#lib-status')).trim(), '');

  for (const q of ['<script>window.__x=1</script>', '"><img src=x onerror="window.__x=1">', '<b>vig</b>']) {
    await page.fill('#gloss-search', q);
    assert.equal(await page.evaluate(() => window.__x), undefined, 'no script ran: ' + q);
    assert.equal(await page.locator('#screen-glossary img, #screen-glossary script').count(), 0, 'no injected element: ' + q);
    assert.ok(await page.locator('#gloss-empty').isVisible(), q);
    assert.equal((await page.textContent('#lib-status')).trim(), 'Nothing found');
  }

  await page.fill('#gloss-search', 'parlay '.repeat(500));
  assert.ok(await noSideScroll(page), 'long text: no sideways scroll');
  await page.fill('#gloss-search', 'x'.repeat(5000));
  assert.ok(await page.locator('#gloss-empty').isVisible());
  assert.ok(await noSideScroll(page));

  await page.fill('#gloss-search', 'VIG');
  assert.equal(await page.$eval('#lib-lessons .lib-item b', (b) => b.textContent), 'Lesson 6 · Implied probability and the vig');
  assert.equal(await page.locator('.gloss-item').count(), 1);

  for (const q of ['.*', '((', '[[', '\\', '??']) {
    await page.fill('#gloss-search', q);
    assert.equal(await page.locator('.lib-item').count(), find(q).lessons.length, q);
  }

  // Escape in an empty box does nothing harmful.
  await page.fill('#gloss-search', '');
  await page.focus('#gloss-search');
  await page.keyboard.press('Escape');
  assert.ok(await page.locator('#screen-glossary').isVisible());
  assert.equal(await page.locator('#gloss-list .gloss-item').count(), wordCount);

  assert.deepEqual(dialogs, []);
  assert.deepEqual(errors, []);
  assert.deepEqual(badHosts(outside), []);
  await context.close();
});

test('E13a Tess browser: rapid typing ends on the right results; 1 char shows words only', { skip }, async () => {
  const { page, context, errors } = await open(390);
  await page.focus('#gloss-search');
  await page.keyboard.type('p', { delay: 0 });
  assert.equal(await page.locator('.lib-item').count(), 0, '1 char: no lessons');
  assert.ok(await page.locator('#lib-lessons-group').isHidden());
  assert.match(await page.textContent('#lib-status'), /^\d+ words?$/);
  await page.keyboard.type('arlay', { delay: 0 });
  assert.deepEqual(await page.$$eval('.lib-item', (b) => b.map((x) => x.getAttribute('data-lib-lesson'))), ids(find('parlay')));
  // Delete back fast to empty.
  for (let i = 0; i < 6; i++) await page.keyboard.press('Backspace');
  assert.equal(await page.inputValue('#gloss-search'), '');
  assert.equal(await page.locator('#gloss-list .gloss-item').count(), ALPHA.length);
  assert.equal(await page.locator('.lib-item').count(), 0);
  assert.ok(await page.locator('#lib-words-head').isHidden());
  assert.deepEqual(errors, []);
  await context.close();
});

test('E13a Tess browser: double tap on a lesson row opens it once, nothing else happens, progress untouched', { skip }, async () => {
  const { page, context, errors } = await open(390, { seed: SEED });
  const before = await progress(page);
  assert.equal(before, SEED);
  await page.fill('#gloss-search', 'vig');
  await page.dblclick('[data-lib-lesson="implied-vig"]');
  assert.ok(await page.locator('#screen-start').isVisible());
  assert.match(await page.textContent('#lesson-title'), /Implied probability and the vig/);
  assert.equal(await progress(page), before, 'double tap does not change progress');
  // Second tap must not have answered a quiz question or pressed a lesson button.
  assert.equal(await page.locator('[data-quiz-pick][aria-pressed="true"], .quiz-picked, .quiz-right, .quiz-wrong').count(), 0);
  assert.deepEqual(errors, []);
  await context.close();
});

for (const width of [320, 390, 1280]) {
  test('E13a Tess browser at ' + width + 'px: keyboard only, Space opens, Back + return keeps text, seeded progress unchanged', { skip }, async () => {
    const { page, context, errors, outside } = await open(width, { seed: SEED });
    const before = await progress(page);
    await page.focus('#gloss-search');
    await page.keyboard.type('vig');
    assert.ok(await noSideScroll(page), 'no sideways scroll on results');
    // Tab order: box -> lesson rows -> word rows.
    const nLessons = await page.locator('.lib-item').count();
    const seen = [];
    for (let i = 0; i < nLessons + 1; i++) {
      await page.keyboard.press('Tab');
      seen.push(await page.evaluate(() => document.activeElement.getAttribute('data-lib-lesson') || document.activeElement.getAttribute('data-open-term')));
    }
    assert.deepEqual(seen, ids(find('vig')).concat(['juice']));
    // Back to lesson 5 (shift+tab from juice twice lands on lesson rows) — open the 2nd lesson with Space.
    await page.focus('[data-lib-lesson="' + ids(find('vig'))[1] + '"]');
    await page.keyboard.press('Space');
    assert.ok(await page.locator('#screen-start').isVisible());
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), 'lesson-title');
    assert.ok(await noSideScroll(page), 'no sideways scroll on lesson');
    assert.equal(await progress(page), before);
    // Back to Betting 101 by keyboard.
    await page.focus('[data-lesson-back]');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('[data-lesson-open="implied-vig"]').count(), 1);
    assert.equal(await progress(page), before);
    // Glossary tab again keeps the text and the results.
    await page.click('.tab[data-tab="glossary"]');
    assert.equal(await page.inputValue('#gloss-search'), 'vig');
    assert.equal(await page.locator('.lib-item').count(), nLessons);
    assert.match(await page.textContent('#lib-status'), /lessons?, 1 word$/);
    assert.ok(await noSideScroll(page));
    assert.deepEqual(badHosts(outside), []);
    assert.deepEqual(errors, []);
    await context.close();
  });
}

test('E13a Tess: public build (with and without prices) has the search and it works', { skip }, async () => {
  const fs = require('fs');
  const path = require('path');
  const { pathToFileURL } = require('url');
  const { buildHtml } = require('../build.js');
  const { DATA_FILE } = require('./fixture-app.js');
  for (const prices of [false, true]) {
    const file = path.join(__dirname, '..', '.test-e13a-public-' + process.pid + '-' + prices + '.html');
    fs.writeFileSync(file, buildHtml({ dataFile: DATA_FILE, public: true, prices }));
    try {
      const { page, context, errors, outside } = await open(390, { url: pathToFileURL(file).href });
      await page.fill('#gloss-search', '−150');
      assert.deepEqual(await page.$$eval('.lib-item', (b) => b.map((x) => x.getAttribute('data-lib-lesson'))), ['american-odds', 'implied-vig']);
      await page.click('[data-lib-lesson="american-odds"]');
      assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), 'lesson-title');
      assert.deepEqual(badHosts(outside), []);
      assert.deepEqual(errors, []);
      await context.close();
    } finally { fs.unlinkSync(file); }
  }
});

test('E13a Tess: committed app/index.html matches a fresh non-public build', () => {
  const fs = require('fs');
  const { buildHtml, OUT } = require('../build.js');
  assert.equal(fs.readFileSync(OUT, 'utf8'), buildHtml({ public: false, prices: false }), 'run node app/build.js and commit app/index.html');
});
