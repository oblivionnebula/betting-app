// E13a: one search box (Glossary tab) finds Betting 101 lessons and glossary words; myths plug in later (E13b).
// Unit checks on library-search.js, then browser checks on the built single file with every network request blocked.
// Run: node --test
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

// ---------- Unit ----------

test('E13a normalize: lowercase, every dash -> "-", spaces collapsed; keeps . + - $', () => {
  assert.equal(S.normalize('  Over   −150 '), 'over -150');
  assert.equal(S.normalize('–110 — +150'), '-110 - +150');
  assert.equal(S.normalize('$49.5 .5'), '$49.5 .5');
  assert.equal(S.normalize(null), '');
});

test('E13a empty query: every word in alphabetical order, no lessons, no myths', () => {
  const r = find('');
  assert.deepEqual(r.words, ALPHA);
  assert.deepEqual(r.lessons, []);
  assert.deepEqual(r.myths, []);
  assert.equal(r.total, ALPHA.length);
});

test('E13a "vig": word juice only; lesson 6 first (title), plus 5, 11, 15', () => {
  const r = find('vig');
  assert.deepEqual(r.words, ['juice']);
  assert.equal(r.lessons[0].id, 'implied-vig');
  assert.equal(r.lessons[0].where, 'title');
  assert.equal(r.lessons[0].n, 6);
  for (const id of ['parlays', 'closing-line-value', 'parlay-chances']) assert.ok(ids(r).includes(id), id);
});

test('E13a "juice" finds lesson 6 through its [[juice|vig]] link', () => {
  const l = find('juice').lessons.find((x) => x.id === 'implied-vig');
  assert.ok(l, 'implied-vig listed');
  assert.equal(l.where, 'link');
  assert.match(l.snippet, /vig/);
});

test('E13a "-150" and "−150" give the same lessons: 1 and 6, both from the quiz, no words', () => {
  const a = find('-150'), b = find('−150');
  assert.deepEqual(ids(a), ['american-odds', 'implied-vig']);
  assert.deepEqual(b.lessons, a.lessons);
  assert.ok(a.lessons.every((l) => l.where === 'quiz' && l.snippet.startsWith('In the quiz: ')));
  assert.deepEqual(a.words, []);
});

test('E13a "over 49.5": every word must appear; finds line-movement', () => {
  assert.ok(ids(find('over 49.5')).includes('line-movement'));
  assert.equal(find('vig zzzz').total, 0, 'one missing word = no match');
});

test('E13a "zzzz" finds nothing; one letter finds words only', () => {
  assert.equal(find('zzzz').total, 0);
  const v = find('v');
  assert.ok(v.words.length > 0);
  assert.deepEqual(v.lessons, []);
  assert.deepEqual(find('v', { myths: [{ id: 'm', title: 'v', text: [] }] }).myths, []);
});

test('E13a lesson order: title matches first, then course order', () => {
  const r = find('parlay');
  const firstRest = r.lessons.findIndex((l) => l.where !== 'title');
  const titled = firstRest < 0 ? r.lessons : r.lessons.slice(0, firstRest);
  assert.ok(titled.length >= 2 && titled.every((l) => l.where === 'title'));
  assert.ok(r.lessons.slice(titled.length).every((l) => l.where !== 'title'));
  [titled, r.lessons.slice(titled.length)].forEach((part) => part.forEach((l, i) => { if (i) assert.ok(l.n > part[i - 1].n); }));
});

test('E13a myths plug in: fake myth found by "favorites"; no myths array -> myths []', () => {
  const myths = [{ id: 'favorites', title: 'Favorites are safer bets', text: ['A short price means you risk more to win less.'] }];
  const r = find('favorites', { myths });
  assert.equal(r.myths.length, 1);
  assert.equal(r.myths[0].id, 'favorites');
  assert.equal(r.total, r.lessons.length + r.words.length + 1);
  assert.deepEqual(find('favorites').myths, []);
  assert.deepEqual(find('favorites', { myths: [] }).myths, []);
  assert.deepEqual(S.search('vig', { terms: glossary.TERMS }).myths, [], 'missing lessons/myths: no error');
});

test('E13a every snippet is at most 101 characters and has no [[ marks', () => {
  const queries = ['vig', 'juice', '-150', 'over', 'parlay', 'push', 'the', 'bet', 'line', 'odds', '$100', '%', 'over 49.5', 'cut'];
  let n = 0;
  for (const q of queries) for (const l of find(q).lessons) {
    n++;
    assert.ok(l.snippet.length <= 101, q + ': ' + l.snippet);
    assert.ok(!l.snippet.includes('[['), q + ': ' + l.snippet);
    assert.ok(!l.title.includes('[['), l.title);
  }
  assert.ok(n > 40, 'checked ' + n + ' snippets');
});

test('T32 the "In the quiz: " label is never searched, so it cannot pick the "where it matched" line', () => {
  // "in team": lesson 1's first quiz question has "team" but not "in"; only the label added "in". The line must really have both.
  const ao = find('in team').lessons.find((l) => l.id === 'american-odds');
  assert.equal(ao.snippet, 'In the quiz: You bet $100 on Team B at +200 and it wins. What is your profit?');
  assert.notEqual(find('in −150').lessons[0].where, 'quiz', '"in" only came from the label');
  assert.deepEqual(find('quiz').lessons, [], 'no lesson text says "quiz"');
  assert.deepEqual(find('in the quiz').lessons, []);
  // Whenever one line has every word, the shown line (label removed) has every word.
  const unlabel = (x) => S.normalize(x.replace(/^In the quiz: /, ''));
  let n = 0;
  for (const q of ['in team', 'the -150', 'in what', 'in does', 'the quiz', 'in the', 'the parlay', 'in win']) {
    for (const l of find(q).lessons) {
      if (l.where === 'title' || l.where === 'link') continue;
      const lesson = LESSONS.find((x) => x.id === l.id);
      const lines = [lesson.rule].concat(lesson.explain, lesson.example.title, lesson.example.lines, ...lesson.quiz.map((z) => [z.q, z.why]));
      const ws = S.normalize(q).split(' ');
      const plainLine = (x) => S.normalize(String(x).replace(/\[\[([a-z0-9-]+)\|([^\]]+)\]\]/g, '$2'));
      if (!lines.some((x) => x && ws.every((w) => plainLine(x).includes(w)))) continue;
      n++;
      if (!l.snippet.endsWith('…')) assert.ok(ws.every((w) => unlabel(l.snippet).includes(w)), q + ' / ' + l.id + ': ' + l.snippet);
    }
  }
  assert.ok(n > 20, 'checked ' + n);
});

// ---------- Browser ----------

let browser;
test.before(async () => { if (playwright) browser = await playwright.chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

async function openGlossary(width) {
  const { FILE_URL } = require('./fixture-app.js');
  const context = await browser.newContext({ viewport: { width, height: 800 } });
  const outside = [];
  await context.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith('file:')) return route.continue();
    outside.push(u);
    return route.abort(); // network off
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(FILE_URL);
  if (await page.locator('#age-gate').isVisible()) await page.click('#age-yes');
  await page.click('.tab[data-tab="glossary"]');
  return { page, context, errors, outside };
}
const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const progress = (page) => page.evaluate(() => { try { return localStorage.getItem('bl.learn.v1'); } catch (e) { return 'blocked'; } });

for (const width of [390, 320]) {
  test('E13a browser at ' + width + 'px: empty box, vig, juice, -150, zzzz, keyboard open, offline', { skip }, async () => {
    const { page, context, errors, outside } = await openGlossary(width);
    // 1. Empty box: the same alphabetical word list, no headings, not auto-focused.
    const terms = await page.$$eval('#gloss-list .gloss-item', (b) => b.map((x) => x.getAttribute('data-open-term')));
    assert.deepEqual(terms, ALPHA);
    assert.equal(await page.locator('.lib-item').count(), 0);
    for (const id of ['#lib-lessons-group', '#lib-words-head', '#lib-myths-group']) assert.ok(await page.locator(id).isHidden(), id);
    assert.notEqual(await page.evaluate(() => document.activeElement && document.activeElement.id), 'gloss-search');
    assert.equal((await page.textContent('#lib-status')).trim(), '');
    assert.equal(await page.$eval('#gloss-search', (el) => getComputedStyle(el).fontSize), '16px');

    // 2. vig: Lessons first, lesson 6 on top, then Words with only Juice.
    await page.fill('#gloss-search', 'vig');
    assert.equal(await page.locator('.gloss-item').count(), 1);
    assert.match(await page.textContent('.gloss-item'), /Juice/);
    const rows = await page.$$eval('#lib-lessons .lib-item b', (b) => b.map((x) => x.textContent));
    assert.equal(rows[0], 'Lesson 6 · Implied probability and the vig');
    for (const n of [5, 11, 15]) assert.ok(rows.some((r) => r.startsWith('Lesson ' + n + ' ·')), 'lesson ' + n);
    assert.match(await page.textContent('#lib-lessons-head'), /^Lessons \(\d+\)$/);
    assert.equal(await page.textContent('#lib-words-head'), 'Words (1)');
    assert.ok(await page.locator('#lib-myths-group').isHidden());
    const order = await page.evaluate(() => {
      const a = document.getElementById('lib-lessons-group'), b = document.getElementById('lib-words-head');
      return !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    assert.ok(order, 'Lessons above Words');
    assert.match(await page.textContent('#lib-status'), /^\d+ lessons, 1 word$/);
    const tall = await page.$$eval('.lib-item', (b) => b.every((x) => x.getBoundingClientRect().height >= 44));
    assert.ok(tall, 'rows 44px+');
    assert.ok(await noSideScroll(page), 'no sideways scroll (vig)');

    // juice still lists lesson 6.
    await page.fill('#gloss-search', 'juice');
    assert.ok(await page.locator('[data-lib-lesson="implied-vig"]').count() === 1);

    // 3. -150 and −150: lessons 1 and 6, quiz lines, no words.
    for (const q of ['-150', '−150']) {
      await page.fill('#gloss-search', q);
      assert.deepEqual(await page.$$eval('.lib-item', (b) => b.map((x) => x.getAttribute('data-lib-lesson'))), ['american-odds', 'implied-vig']);
      const lines = await page.$$eval('.lib-item span', (s) => s.map((x) => x.textContent));
      assert.ok(lines.every((l) => l.startsWith('In the quiz: ')), lines.join(' | '));
      assert.equal(await page.locator('.gloss-item').count(), 0);
      assert.ok(await page.locator('#lib-words-head').isHidden());
    }

    // 5. zzzz: only the empty line; status says Nothing found.
    await page.fill('#gloss-search', 'zzzz');
    assert.ok(await page.locator('#gloss-empty').isVisible());
    assert.equal((await page.textContent('#gloss-empty')).trim(), 'Nothing in the lessons or words matches that yet. Try a shorter word, or tap ? to ask.');
    assert.equal(await page.locator('.lib-item, .gloss-item').count(), 0);
    assert.equal((await page.textContent('#lib-status')).trim(), 'Nothing found');

    // 4 + 6. Keyboard: from the box, Tab to lesson 6 and press Enter -> Start here, lesson 6, title focused, progress unchanged.
    const before = await progress(page);
    await page.fill('#gloss-search', 'vig');
    await page.focus('#gloss-search');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-lib-lesson')), 'implied-vig');
    await page.keyboard.press('Enter');
    assert.ok(await page.locator('#screen-start').isVisible());
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), 'lesson-title');
    assert.match(await page.textContent('#lesson-title'), /Implied probability and the vig/);
    assert.equal(await progress(page), before, 'opening a lesson does not change progress');
    assert.ok(await noSideScroll(page), 'no sideways scroll (lesson)');
    await page.click('[data-lesson-back]');
    assert.ok(await page.locator('[data-lesson-open="implied-vig"]').count() === 1, 'Back to Betting 101 shows the list');

    // Glossary tab again: the vig search is still there.
    await page.click('.tab[data-tab="glossary"]');
    assert.equal(await page.inputValue('#gloss-search'), 'vig');
    assert.ok(await page.locator('[data-lib-lesson="implied-vig"]').isVisible());

    // Tapping (mouse) a lesson row opens it too.
    await page.click('[data-lib-lesson="parlays"]');
    assert.match(await page.textContent('#lesson-title'), /parlay/i);

    // Words still open the sheet.
    await page.click('.tab[data-tab="glossary"]');
    await page.click('.gloss-item');
    assert.ok(await page.locator('#sheet-backdrop').isVisible());
    await page.keyboard.press('Escape');

    const bad = outside.filter((u) => !ALLOWED_HOSTS.includes(new URL(u).hostname));
    assert.deepEqual(bad, [], 'only allowed hosts requested');
    assert.deepEqual(errors, []);
    await context.close();
  });
}

for (const width of [390, 320]) {
  test('T32 browser at ' + width + 'px: double tap on a lesson row keeps focus on the opened lesson title', { skip }, async () => {
    const { page, context, errors } = await openGlossary(width);
    const before = await progress(page);
    for (const id of ['implied-vig', 'parlays']) {
      await page.click('.tab[data-tab="glossary"]');
      await page.fill('#gloss-search', 'vig');
      await page.dblclick('[data-lib-lesson="' + id + '"]');
      assert.ok(await page.locator('#screen-start').isVisible());
      assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), 'lesson-title', id);
      assert.ok(await page.locator('#sheet-backdrop').isHidden(), 'the 2nd tap did not open a word sheet');
    }
    // The next single tap works as normal (only the 2nd tap of the double tap is ignored).
    await page.click('[data-lesson-back]');
    assert.equal(await page.locator('[data-lesson-open="parlays"]').count(), 1, 'Back to Betting 101 shows the list');
    assert.equal(await progress(page), before, 'opening a lesson does not change progress');
    assert.deepEqual(errors, []);
    await context.close();
  });
}
