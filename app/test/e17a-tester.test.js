// Tess's checks for E17a (Betting 101 lessons 21-22), on top of research-lessons.test.js.
// Numbers are rebuilt from the bet results, not read from the math comments. Browser: 320, 390 and 1280 px, double taps,
// half-finished quiz + reload, broken and full storage, keyboard only, library search, back/next around 20-21-22, network.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { LESSONS } = require('../src/lessons.js');
const glossary = require('../src/glossary.js');
const S = require('../src/library-search.js');
const plain = require('../src/plain.js');
const { FILE_URL } = require('./fixture-app.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const ALLOWED_HOSTS = ['api.open-meteo.com', 'site.api.espn.com'];
const KEY = 'bl.learn.v1';
const L21 = LESSONS[20], L22 = LESSONS[21];
const read = (p) => fs.readFileSync(path.join(__dirname, '../..', p), 'utf8');
const numbers = (s) => s.match(/\d[\d,]*(?:\.\d+)?/g) || [];

// ---- Numbers ----
test('Tess E17a: v2 and v3 money follows from the W–L at −115, and v2 matches the saved results file', () => {
  const pnl = (w, l) => w * 100 * 100 / 115 - l * 100;
  assert.equal(Math.round(pnl(50, 49)), -552);
  assert.equal(Math.round(pnl(21, 19)), -74);
  assert.equal((Math.sqrt(120 / 220) * 100).toFixed(2), '73.85', 'round 1: each leg of a 2-leg teaser at −120');
  const r = JSON.parse(read('backtests/median_gap_v2_results.json')).results.PRIMARY_15pct;
  assert.deepEqual([r.bets, r.won, r.lost, r.pnl, r.roi, r.clv_positive, r.clv_negative], [99, 50, 49, -552, -0.056, 46, 27]);
  assert.deepEqual(r.range95.map((x) => Math.round(x * 100)), [41, 60]);
});

test('Tess E17a: round 2 line agrees with the round 2 report: 6 rules, all FAIL, all lost money, closest 51.2%', () => {
  const rows = read('backtests/round2_report.md').split('\n').filter((l) => /^\| R\d .*\| FAIL \|$/.test(l)).map((l) => l.split('|').map((c) => c.trim()));
  assert.equal(rows.length, 6);
  rows.forEach((c) => assert.match(c[7], /^−\$/, c[1] + ' lost money'));
  const closest = rows.slice().sort((a, b) => (parseFloat(b[4]) - parseFloat(b[5])) - (parseFloat(a[4]) - parseFloat(a[5])))[0];
  assert.deepEqual([closest[4], closest[5]], ['51.2%', '51.9%']);
});

test('Tess E17a: every number in the two examples is in its DECISIONS.md entry or is listed arithmetic', () => {
  const d = read('DECISIONS.md');
  const cut = (h) => { const i = d.indexOf(h); assert.ok(i >= 0, h); return d.slice(i, d.indexOf('\n## ', i + 1)); };
  const line = (h) => d.split('\n').find((x) => x.includes(h));
  const from21 = new Set(numbers(cut('## 2026-11-28 — Model search (pre') + cut('## 2026-11-28 — Model search round 2')));
  const from22 = new Set(numbers(line('"Median Gap v2"') + line('Pre-registered backtest v3')));
  const derived21 = { 13: '7 + 6', 0: 'none passed', 28: 'Nov 28', 2025: 'window end' };
  const derived22 = { '9,900': '99 × 100', '5.6': '552 ÷ 9,900', '5.52': '552 ÷ 100', 41: 'range', 60: 'range', 37: 'range', 68: 'range' };
  [[L21, from21, derived21], [L22, from22, derived22]].forEach(([l, ok, derived]) => {
    const text = [l.example.title].concat(l.example.lines).join(' ').replace(/v[23]\b|Round \d/g, '');
    numbers(text).map((n) => n.replace(/,$/, '')).forEach((n) => assert.ok(ok.has(n) || n in derived, l.id + ': unexplained number ' + n));
  });
});

test('Tess E17a: claims stay inside DECISIONS.md while nothing has passed', () => {
  assert.equal(plain.MODEL_PROVEN, false, 'if a rule ever passes, lessons 21–22 must be reworded');
  const text = [L21, L22].map((l) => [l.title, l.rule].concat(l.explain, l.example.title, l.example.lines).join(' ')).join(' ');
  assert.match(text, /no proven edge/);
  assert.match(text, /Also not proven/);
  assert.match(text, /not proof the rule works/);
  assert.doesNotMatch(text, /promising|profitable|we beat|winning rule|has an edge|every test|all our tests/i);
});

// ---- Library search ----
test('Tess E17a: library search finds lessons 21 and 22 by title, word, number and quiz text', () => {
  const find = (q) => S.search(q, { terms: glossary.TERMS, findTerm: glossary.findTerm, lessons: LESSONS }).lessons;
  [['testing a betting rule', 21, 'title'], ['Track Record', 22, 'title'], ['overfitting', 21], ['out-of-sample', 21], ['76.4%', 21], ['no proven edge', 21],
    ['live paper pick', 22], ['hypothetical', 22], ['median gap', 22], ['-5.6%', 22], ['−5.6%', 22], ['backtest', 21], ['backtest', 22], ['roi', 22]].forEach(([q, n, where]) => {
    const hit = find(q).find((l) => l.n === n);
    assert.ok(hit, q + ' finds lesson ' + n);
    if (where) assert.equal(hit.where, where, q);
    assert.doesNotMatch(hit.snippet, /\[\[|undefined/, q);
  });
});

// ---- Browser ----
let server;
test.before(async () => { server = await startServer(); });
test.after(async () => { if (server) await server.close(); });

async function open(browser, o) {
  const context = await browser.newContext({ viewport: { width: o.width || 390, height: 844 }, hasTouch: !!o.touch });
  const asked = [], errors = [];
  await context.route('**/*', (r) => {
    const u = r.request().url();
    if (u.startsWith('file:') || server.isOwn(u)) return r.continue();
    asked.push(u); return r.abort();
  });
  if (o.init) await context.addInitScript(o.init);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(o.served ? server.urlFor(FILE_URL) : FILE_URL);
  if (await page.locator('#age-yes').isVisible()) await page.click('#age-yes');
  await page.click('.seg[data-tab="start"]');
  return { page, asked, errors };
}
const noSideways = (page) => page.evaluate(() => {
  const w = document.documentElement.clientWidth;
  const out = [...document.querySelectorAll('#start-body *')].filter((e) => e.getClientRects().length && !e.closest('.visually-hidden') && (e.getBoundingClientRect().right > w + 1 || e.getBoundingClientRect().left < -1));
  return { page: document.documentElement.scrollWidth <= w, out: out.map((e) => e.className || e.tagName) };
});
const at = async (page, n) => assert.match(await page.textContent('.lesson-progress'), new RegExp('Lesson ' + n + ' of 24'));
const saved = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);

for (const width of [320, 390, 1280]) {
  test('Tess E17a browser at ' + width + 'px: 20 → 21 → 22 and back, nothing cut off in any quiz state, 44px targets, footer, no new requests', { skip }, async () => {
    const browser = await playwright.chromium.launch();
    try {
      const { page, asked, errors } = await open(browser, { width });
      const before = asked.length;
      await page.click('[data-lesson-open="matchup-home-away"]');
      for (const [n, l] of [[21, L21], [22, L22]]) {
        await page.click('[data-lesson-next="' + l.id + '"]');
        await at(page, n);
        assert.equal(await page.evaluate(() => document.activeElement.id), 'lesson-title', 'focus moves to the new title');
        assert.deepEqual(await noSideways(page), { page: true, out: [] }, 'lesson ' + n);
        for (const [i, q] of l.quiz.entries()) {
          await page.click('[data-quiz-pick="' + (q.answer + 1) % 3 + '"]'); // wrong, the longest feedback
          assert.match(await page.textContent('#quiz-feedback'), /Not quite\./);
          assert.ok((await page.textContent('#quiz-feedback')).includes(q.why), l.id + ' why ' + (i + 1));
          assert.deepEqual(await noSideways(page), { page: true, out: [] }, 'lesson ' + n + ' question ' + (i + 1));
          await page.click('[data-quiz-next]');
        }
        assert.match(await page.textContent('#quiz-score'), /You got 0 of 3\./);
        const small = await page.locator('#start-body button:visible:not(.term)').evaluateAll((b) => b.filter((e) => e.getBoundingClientRect().height < 43.5).map((e) => e.textContent));
        assert.deepEqual(small, [], 'buttons at least 44px tall');
      }
      assert.equal(await page.locator('[data-lesson-next="own-estimate"]').count(), 1, 'E18a: lesson 22 leads on to lesson 23');
      assert.match(await page.locator('.rg-footer').innerText(), /21\+[\s\S]*1-800-GAMBLER/);
      await page.click('#lesson-end [data-lesson-back]');
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-lesson-open')), 'reading-records', 'back puts you on row 22');
      assert.match(await page.textContent('.course-head'), /Done so far: 2 of 24/, 'Next marked 20 and 21 done, 22 was never marked');
      assert.equal(await page.locator('[data-lesson-open="reading-records"] .lesson-status').innerText(), 'Quiz 0/3');
      assert.deepEqual(asked.slice(before).filter((u) => !ALLOWED_HOSTS.includes(new URL(u).hostname)), []);
      assert.ok(asked.every((u) => ALLOWED_HOSTS.includes(new URL(u).hostname)), asked.join(' '));
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}

for (const touch of [false, true]) {
  test('Tess E17a: double ' + (touch ? 'taps' : 'clicks') + ' move one step at a time on 20, 21 and 22', { skip }, async () => {
    const browser = await playwright.chromium.launch();
    try {
      const { page, errors } = await open(browser, { touch });
      const twice = async (sel) => {
        if (!touch) return page.dblclick(sel);
        const el = page.locator(sel); await el.scrollIntoViewIfNeeded();
        const b = await el.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
        await page.touchscreen.tap(x, y); await page.touchscreen.tap(x, y);
      };
      await twice('[data-lesson-open="matchup-home-away"]'); await at(page, 20);
      await twice('[data-lesson-next]'); await at(page, 21);
      await twice('[data-quiz-pick="2"]');
      await twice('[data-quiz-next]');
      assert.match(await page.textContent('.quiz-count'), /Question 2 of 3/);
      assert.equal(await page.locator('.quiz-choice.is-right, .quiz-choice.is-wrong').count(), 0, 'question 2 not answered by the second tap');
      await twice('[data-lesson-done]');
      assert.equal(await page.locator('#lesson-done').count(), 1); await at(page, 21);
      await twice('[data-lesson-next]'); await at(page, 22);
      await twice('#lesson-end [data-lesson-back]');
      assert.equal(await page.locator('.lesson-row').count(), 24, 'stays on the list');
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}

test('Tess E17a: a half-finished quiz plus reload saves nothing, starts again at question 1, and a worse retry keeps the best', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await open(browser, { served: true });
    const start = async () => { await page.reload(); if (await page.locator('#age-yes').isVisible()) await page.click('#age-yes'); await page.click('.seg[data-tab="start"]'); await page.click('[data-lesson-open="reading-records"]'); };
    const run = async (wrong) => { for (const [i, q] of L22.quiz.entries()) { await page.click('[data-quiz-pick="' + (q.answer + (i < wrong ? 1 : 0)) % 3 + '"]'); await page.click('[data-quiz-next]'); } };
    await page.click('[data-lesson-open="reading-records"]');
    await page.click('[data-quiz-pick="2"]'); await page.click('[data-quiz-next]'); await page.click('[data-quiz-pick="0"]');
    await start();
    const s = await saved(page);
    assert.ok(!s || !s.lessons || !s.lessons['reading-records'], 'nothing saved for a partial quiz');
    assert.match(await page.textContent('.quiz-count'), /Question 1 of 3/);
    await run(1);
    assert.match(await page.textContent('#quiz-score'), /2 of 3/);
    await page.click('[data-quiz-again]');
    await run(3);
    assert.match(await page.textContent('#quiz-score'), /0 of 3/);
    await page.click('[data-lesson-done]');
    await start();
    assert.deepEqual((await saved(page)).lessons['reading-records'], { done: true, quiz: { best: 2, total: 3 } });
    assert.match(await page.textContent('.quiz-note'), /Your best: 2 of 3/);
    assert.equal(await page.locator('#lesson-end .lesson-done').count(), 1);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

for (const [name, init] of [
  ['full (saving throws)', () => { Storage.prototype.setItem = () => { throw new Error('QuotaExceededError'); }; }],
  ['broken (not JSON)', () => { localStorage.setItem('bl.learn.v1', '{oops'); }],
  ['odd values for the new ids', () => { localStorage.setItem('bl.learn.v1', JSON.stringify({ lessons: { 'testing-rules': 'x', 'reading-records': { done: false, quiz: { best: 99, total: 3 } } } })); }],
]) {
  test('Tess E17a: storage ' + name + ': lessons 21 and 22 still work for the visit', { skip }, async () => {
    const browser = await playwright.chromium.launch();
    try {
      const { page, errors } = await open(browser, { served: true, init });
      for (const id of ['testing-rules', 'reading-records']) {
        assert.equal(await page.locator('[data-lesson-open="' + id + '"] .lesson-status').innerText(), 'Not started');
        await page.click('[data-lesson-open="' + id + '"]');
        await page.click('[data-lesson-done]');
        if (name.startsWith('full')) assert.match(await page.textContent('#lesson-done'), /isn't saving/);
        await page.click('#lesson-end [data-lesson-back]');
        assert.equal(await page.locator('[data-lesson-open="' + id + '"] .lesson-status').innerText(), 'Done');
      }
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}

test('Tess E17a: keyboard only: open 21, quiz, done, next, all five words on 22 with focus back, quiz, done, back', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await open(browser, {});
    const tabTo = async (sel) => {
      for (let i = 0; i < 80; i++) {
        if (await page.evaluate((q) => document.activeElement.matches(q), sel)) return;
        await page.keyboard.press('Tab');
      }
      assert.fail('Tab never reached ' + sel);
    };
    const press = async (sel, key) => { await tabTo(sel); await page.keyboard.press(key || 'Enter'); };
    const quiz = async (l) => {
      for (const q of l.quiz) {
        await press('[data-quiz-pick="' + q.answer + '"]', 'Space');
        assert.ok(await page.evaluate(() => document.activeElement.matches('[data-quiz-next]')), 'focus on Next after answering');
        await page.keyboard.press('Enter');
      }
      assert.equal(await page.evaluate(() => document.activeElement.id), 'quiz-score');
      assert.match(await page.textContent('#quiz-score'), /3 of 3/);
    };
    await press('[data-lesson-open="testing-rules"]');
    await at(page, 21);
    await quiz(L21);
    await press('[data-lesson-done]');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'lesson-done');
    await press('[data-lesson-next="reading-records"]');
    await at(page, 22);
    for (const k of ['break-even', 'roi', 'unit', 'line', 'clv']) {
      await press('.lesson-explain .term[data-term="' + k + '"]');
      await page.locator('#sheet-backdrop').waitFor({ state: 'visible' });
      assert.ok((await page.locator('#sheet').innerText()).includes(glossary.TERMS[k].term), k);
      await page.keyboard.press('Escape');
      await page.locator('#sheet-backdrop').waitFor({ state: 'hidden' });
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-term')), k, 'focus returns to ' + k);
    }
    await quiz(L22);
    await press('[data-lesson-done]');
    await press('#lesson-end [data-lesson-back]');
    assert.equal(await page.locator('[data-lesson-open="reading-records"] .lesson-status').innerText(), 'Done · quiz 3/3');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('Tess E17a: library search on screen opens lessons 21 and 22; Next and Back work from there', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await open(browser, { width: 320 });
    for (const [q, id, n] of [['overfitting', 'testing-rules', 21], ['track record', 'reading-records', 22]]) {
      await page.click('.tab[data-tab="glossary"]');
      await page.fill('#gloss-search', q);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 320), q + ' results fit 320');
      await page.click('[data-lib-lesson="' + id + '"]');
      await at(page, n);
    }
    assert.equal(await page.locator('[data-lesson-next="own-estimate"]').count(), 1, 'E18a: lesson 22 leads on to lesson 23');
    await page.click('#lesson-end [data-lesson-back]');
    assert.equal(await page.locator('.lesson-row').count(), 24);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
