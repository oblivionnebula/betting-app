// Learn > Start here: Betting 101 lesson framework (quiz scoring, progress saved per device, storage blocked)
// and lesson 1 content (American odds math). Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const odds = require('../src/odds.js');
const glossary = require('../src/glossary.js');
const { LESSONS, COMING_SOON } = require('../src/lessons.js');
const V = require('../src/lesson-view.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const FILE_URL = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const L1 = LESSONS[0];

function fakeStorage(start) {
  const m = Object.assign({}, start || {});
  return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, _m: m };
}
const blocked = () => { throw new Error('blocked'); };

// ---- Framework ----
test('every lesson is valid data: 3-5 quiz questions, 3-4 choices, supported exercise, glossary words exist', () => {
  LESSONS.forEach((l) => {
    assert.deepEqual(V.checkLesson(l), [], l.id);
    V.termsIn(l).forEach((k) => assert.ok(glossary.TERMS[k], l.id + ': unknown glossary word ' + k));
    assert.doesNotMatch(JSON.stringify(l), /<[a-z/]/i, l.id + ': lesson data has no HTML');
    assert.doesNotMatch(JSON.stringify(l), /bet this|lock|guarantee|sure thing|can't lose/i, l.id + ': education only');
  });
  assert.ok(new Set(LESSONS.map((l) => l.id)).size === LESSONS.length, 'ids are unique');
  assert.ok(!COMING_SOON.some((t) => /decimal|fractional/i.test(t)), 'lesson 10 waits on Nebula (Q2)');
});

test('checkLesson catches broken lesson data', () => {
  const bad = JSON.parse(JSON.stringify(L1));
  bad.quiz = bad.quiz.slice(0, 2);
  assert.match(V.checkLesson(bad).join(' '), /3 to 5 questions/);
  const bad2 = JSON.parse(JSON.stringify(L1));
  bad2.quiz[0].answer = 7; bad2.exercise[0].kind = 'slider';
  const e = V.checkLesson(bad2).join(' ');
  assert.match(e, /answer is not one of the choices/);
  assert.match(e, /"slider" is not supported yet/);
});

test('quiz scoring counts right answers only (skipped or wrong = 0)', () => {
  const q = L1.quiz;
  assert.equal(V.scoreQuiz(q, q.map((x) => x.answer)), 4);
  assert.equal(V.scoreQuiz(q, q.map((x, i) => (i === 0 ? (x.answer + 1) % x.choices.length : x.answer))), 3);
  assert.equal(V.scoreQuiz(q, []), 0);
});

test('typed amounts: $, commas and cents allowed; not-a-number is null', () => {
  assert.equal(V.checkAmount('150', 150), true);
  assert.equal(V.checkAmount('$150.00', 150), true);
  assert.equal(V.checkAmount(' 1,000 ', 1000), true);
  assert.equal(V.checkAmount('80.01', 80), false);
  assert.equal(V.checkAmount('abc', 80), null);
  assert.equal(V.checkAmount('', 80), null);
  assert.equal(V.checkAmount('-80', 80), null);
});

test('progress: Done with the best score, saved under bl.learn.v1 and restored', () => {
  const st = fakeStorage();
  const p = V.createProgress(() => st);
  assert.equal(V.statusText(p.get('american-odds')), 'Not started');
  assert.equal(p.finish('american-odds', 3, 4), true);
  assert.equal(V.statusText(p.get('american-odds')), 'Done · 3/4');
  p.finish('american-odds', 2, 4);
  assert.equal(V.statusText(p.get('american-odds')), 'Done · 3/4', 'best score kept');
  assert.deepEqual(JSON.parse(st._m['bl.learn.v1']), { lessons: { 'american-odds': { done: true, best: 3, total: 4 } } });
  const again = V.createProgress(() => st); // "reload"
  assert.equal(V.statusText(again.get('american-odds')), 'Done · 3/4');
  again.finish('american-odds', 4, 4);
  assert.equal(V.statusText(again.get('american-odds')), 'Done · 4/4');
});

test('progress keeps other keys in bl.learn.v1 and survives broken saved text', () => {
  const st = fakeStorage({ 'bl.learn.v1': JSON.stringify({ lessons: {}, myths: { favorites: 'false' } }) });
  V.createProgress(() => st).finish('american-odds', 1, 4);
  assert.deepEqual(JSON.parse(st._m['bl.learn.v1']).myths, { favorites: 'false' });
  const broken = fakeStorage({ 'bl.learn.v1': '{not json' });
  const p = V.createProgress(() => broken);
  assert.equal(p.get('american-odds'), null);
  assert.equal(p.finish('american-odds', 2, 4), true);
});

test('storage blocked: nothing throws, progress lasts for the visit only', () => {
  const p = V.createProgress(blocked);
  assert.equal(p.get('american-odds'), null);
  assert.equal(p.finish('american-odds', 3, 4), false, 'reports it could not save');
  assert.equal(V.statusText(p.get('american-odds')), 'Done · 3/4');
  assert.equal(V.createProgress(blocked).get('american-odds'), null, 'gone after reload');
});

test('inline text: glossary marks become underlined words, numbers get the number font, everything escaped', () => {
  const h = V.inline('[[minus-odds|Minus odds]] like −110 risk $110 to win $100 (52.4%) <b>');
  assert.match(h, /<button type="button" class="term" data-term="minus-odds">Minus odds<\/button>/);
  assert.match(h, /<span class="num">−110<\/span>/);
  assert.match(h, /<span class="num">\$110<\/span>/);
  assert.match(h, /<span class="num">52\.4%<\/span>/);
  assert.match(h, /&lt;b&gt;/);
  assert.match(V.inline('[[juice]]'), />Juice<\/button>/, 'no label = the glossary name');
});

// ---- Lesson 1 content: every number matches odds.js ----
function money(n) { return '$' + (Number.isInteger(Math.round(n * 100) / 100) ? String(Math.round(n)) : n.toFixed(2)); }

test('lesson 1 example: −110, +120, −200, +250 on $100 with the right break-even %', () => {
  assert.equal(L1.title, 'Reading American odds');
  assert.equal(L1.quiz.length, 4);
  const rows = L1.example.lines;
  [-110, 120, -200, 250].forEach((o, i) => {
    const risk = o < 0 ? -o : 100, win = odds.profit(o, risk);
    assert.equal(rows[i], odds.formatOdds(o) + ': risk ' + money(risk) + ' to win ' + money(win) + '. Break-even ' + odds.formatPct(odds.breakEven(o)) + '.');
  });
});

test('lesson 1 exercise and quiz answers match the odds math', () => {
  assert.deepEqual(L1.exercise.map((x) => x.answer), [odds.profit(150, 100), odds.profit(-125, 100)]);
  assert.equal(L1.exercise[1].answer, 80);
  const [q1, q2, q3, q4] = L1.quiz;
  assert.equal(q1.choices[q1.answer], odds.formatMoney(odds.profit(-248, 100))); // $40.32
  assert.equal(q1.choices[q1.answer], '$40.32');
  assert.equal(q2.choices[q2.answer], money(odds.profit(205, 100))); // $205
  const hardest = q3.choices.map((c) => odds.parseAmericanOdds(c)).sort((a, b) => odds.breakEven(b) - odds.breakEven(a))[0];
  assert.equal(q3.choices[q3.answer], odds.formatOdds(hardest));
  assert.match(q3.why, new RegExp(odds.formatPct(odds.breakEven(-200)).replace('.', '\\.')));
  assert.equal(q4.choices[q4.answer], odds.formatPct(odds.breakEven(-110)));
});

// ---- Browser ----
async function setup(browser, init) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await context.addInitScript(init);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(FILE_URL);
  return { context, page, errors };
}
// Answers the quiz: right on every question except the indexes in `wrong`.
async function takeQuiz(page, wrong) {
  for (let i = 0; i < L1.quiz.length; i++) {
    const q = L1.quiz[i];
    const pick = wrong.includes(i) ? (q.answer + 1) % q.choices.length : q.answer;
    await page.click('.quiz-choice[data-choice="' + pick + '"]');
    assert.match(await page.textContent('.quiz-msg'), wrong.includes(i) ? /Not quite\./ : /Right\./);
    await page.click('[data-quiz-next]');
  }
}

test('browser: Start here is first, lesson 1 works end to end, Done · 3/4 survives reload', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await setup(browser, () => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
    const segs = await page.$$eval('.seg-row[aria-label="Learn"] .seg:not([hidden])', (els) => els.map((e) => e.textContent));
    assert.equal(segs[0], 'Start here');
    assert.ok(segs.includes('Our Picks'), 'Our Picks still reachable');
    await page.click('.seg[data-tab="start"]');
    assert.ok(await page.locator('[data-intro="start"] .page-intro-title').isVisible());
    const row = page.locator('[data-lesson-open="american-odds"]');
    assert.match(await row.innerText(), /Reading American odds[\s\S]*4\s*min[\s\S]*Not started/);
    assert.ok((await row.boundingBox()).height >= 44);
    await row.click();
    assert.match(await page.textContent('.lesson-progress'), /Lesson 1 of 9/);
    assert.ok(await page.locator('.lesson-explain .term[data-term="minus-odds"]').isVisible(), 'glossary words underlined');
    assert.match(await page.textContent('.lesson-example'), /Example — made-up prices/);
    await page.fill('#ex-0', '150'); await page.press('#ex-0', 'Enter');
    assert.match(await page.textContent('#ex-msg-0'), /Right\./);
    await page.fill('#ex-1', '125'); await page.click('.ex-form[data-ex="1"] button[type="submit"]');
    assert.match(await page.textContent('#ex-msg-1'), /Not quite\..*\$80/);
    await page.fill('#ex-1', 'abc'); await page.press('#ex-1', 'Enter');
    assert.match(await page.textContent('#ex-msg-1'), /Type a dollar amount/);
    assert.match(await page.textContent('.lesson-quiz'), /Question 1 of 4/);
    await takeQuiz(page, [2]);
    assert.match(await page.textContent('.lesson-quiz'), /You got 3 of 4 right\.[\s\S]*saved on this device/);
    assert.ok(await page.locator('.lesson-quiz [data-lesson-back]').isVisible());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390), 'fits 390 wide');
    assert.ok(await page.locator('.rg-footer').innerText().then((t) => /1-800-GAMBLER/.test(t)), 'footer stays');
    await page.click('.lesson-quiz [data-lesson-back]');
    assert.match(await page.locator('[data-lesson-open="american-odds"]').innerText(), /Done · 3\/4/);
    await page.reload();
    await page.click('.seg[data-tab="start"]');
    assert.match(await page.locator('[data-lesson-open="american-odds"]').innerText(), /Done · 3\/4/, 'kept after reload');
    await page.click('.seg[data-tab="picks"]:not([hidden]), .seg[data-tab="games"]');
    assert.ok(await page.locator('#screen-start').isHidden());
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser: with storage blocked the lesson still works and nothing crashes', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await setup(browser, () => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); });
    await page.click('#age-yes');
    await page.click('.seg[data-tab="start"]');
    await page.click('[data-lesson-open="american-odds"]');
    await takeQuiz(page, []);
    assert.match(await page.textContent('.lesson-quiz'), /You got 4 of 4 right\.[\s\S]*lasts until you close the page/);
    await page.click('.lesson-quiz [data-lesson-back]');
    assert.match(await page.locator('[data-lesson-open="american-odds"]').innerText(), /Done · 4\/4/, 'kept in memory for this visit');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
