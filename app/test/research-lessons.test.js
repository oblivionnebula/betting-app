// E17a acceptance checks: Betting 101 lessons 21 (Testing a betting rule) and 22 (Reading a track record).
// Spec: docs/specs/e17-research-classroom.md. The lesson text and math comments must match the spec word for word; every
// number is recomputed here; every real number must be in DECISIONS.md and in the lesson; lessons 1–20 are pinned to the
// copy taken before E17a. Browser: rows, example label, Next chain 20 → 21 → 22 → 23 (E18a), underlined words,
// saved progress, storage blocked, 390 px fit, footer, no outside requests.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { LESSONS, COMING_SOON } = require('../src/lessons.js');
const glossary = require('../src/glossary.js');
const plain = require('../src/plain.js');
const teams = require('../src/teams.js');
const V = require('../src/lesson-view.js');
const BEFORE = require('./fixtures/lessons-before-e17a.json'); // lessons 1–20 exactly as they were before E17a
const { FILE_URL } = require('./fixture-app.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const KEY = 'bl.learn.v1';
const ALLOWED_HOSTS = ['api.open-meteo.com', 'site.api.espn.com']; // the existing allow-list (browser.test.js, T24)
const L21 = LESSONS.find((l) => l.id === 'testing-rules');
const L22 = LESSONS.find((l) => l.id === 'reading-records');
const NEW = [L21, L22];
const LABEL = 'Our own results — real tests, practice only';
const MADE_UP = 'Example — made-up prices';
const TERMS = ['break-even', 'roi', 'unit', 'line', 'clv']; // lesson 22, in reading order
const PROMISE = /lock|guarantee|free money|sure thing|can't lose/i; // substring match: also catches block, clock, unlock
const BOOKS = /betmgm|draftkings|fanduel|caesars|bet365|pointsbet|espn bet|fanatics/i;

const read = (p) => fs.readFileSync(path.join(__dirname, p), 'utf8');
const be = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100));
const shown = (s) => s.replace(/\[\[[^|\]]+\|([^\]]*)\]\]/g, '$1');
const pieces = (l) => [l.title, l.rule].concat(l.explain, l.example.title, l.example.lines, l.quiz.flatMap((q) => [q.q].concat(q.choices, q.why)));
const right = (l, n) => l.quiz[n].choices[l.quiz[n].answer];
const src = read('../src/lessons.js');
const block = src.slice(src.indexOf('// Lesson 21 (E17a)'), src.indexOf('// Lesson 23 (E18a)')); // both lessons with math comments
const decisions = read('../../DECISIONS.md');
const row = (start) => { const r = decisions.split('\n').filter((x) => x.includes(start)); assert.equal(r.length, 1, start); return r[0]; };
const section = (head) => { const i = decisions.indexOf(head); assert.ok(i >= 0, head); const j = decisions.indexOf('\n## ', i + 1); return decisions.slice(i, j < 0 ? undefined : j); };

// ---- Data ----
test('E17a: lessons 1–20 unchanged; 21–22 appended after them (E18a adds 23–24, E18b 25–26), right shape, no video, tool, exercise, group or Advanced label', () => {
  assert.equal(LESSONS.length, 26);
  assert.deepEqual(JSON.parse(JSON.stringify(LESSONS.slice(0, 20))), BEFORE);
  assert.deepEqual(LESSONS.slice(20, 22).map((l) => [l.id, l.title, l.minutes]), [['testing-rules', 'Testing a betting rule', 3], ['reading-records', 'Reading a track record', 3]]);
  NEW.forEach((l) => {
    assert.deepEqual(V.checkLesson(l), [], l.id);
    assert.deepEqual(Object.keys(l).sort(), Object.keys(LESSONS[19]).sort(), l.id + ': same shape as lesson 20');
    assert.equal(l.video, null);
    assert.equal(l.example.label, LABEL);
    assert.equal(l.explain.length, 5); assert.equal(l.quiz.length, 3);
    l.explain.forEach((b) => assert.ok(shown(b).length <= 140, l.id + ': bullet ≤ 140: ' + b));
    l.quiz.forEach((q) => assert.ok(q.why.length <= 120, l.id + ': why ≤ 120: ' + q.why));
    assert.doesNotMatch(JSON.stringify(Object.assign({}, l, { explain: [] })), /\[\[/, l.id + ': links only in explain');
    assert.doesNotMatch(JSON.stringify(l), /advanced/i);
  });
  assert.deepEqual(V.termsIn(L21), []);
  assert.deepEqual(V.termsIn(L22), TERMS);
  TERMS.forEach((k) => assert.ok(glossary.TERMS[k], k));
  assert.deepEqual(COMING_SOON, []);
  assert.match(src, /E10[\s\S]*var COMING_SOON = \[\];/, 'COMING_SOON keeps its E10 comment');
});

test('E17a: every sentence, quiz choice and math comment is the spec, word for word', () => {
  const spec = read('../../docs/specs/e17-research-classroom.md');
  const at = ['### Lesson 21', '### Lesson 22', '### Files and tests (E17a)'].map((h) => spec.indexOf(h));
  NEW.forEach((l, i) => {
    const s = spec.slice(at[i], at[i + 1]);
    pieces(l).forEach((p) => assert.ok(s.includes('`' + p + '`'), l.id + ' differs from the spec: ' + p));
    l.quiz.forEach((q, n) => assert.ok(s.includes('`' + right(l, n) + '`*'), l.id + ' quiz ' + (n + 1) + ': the starred answer'));
    const comments = [...s.matchAll(/^`(\/\/.*)`$/gm)].map((m) => m[1]);
    assert.ok(comments.length >= 4);
    comments.forEach((c) => assert.ok(block.includes(c + '\n'), 'math comment: ' + c));
  });
  assert.deepEqual(NEW.map((l) => l.quiz.map((q) => q.answer)), [[2, 1, 0], [2, 0, 1]]);
});

// ---- Example label ----
test('example label: 21–22 say "Our own results", lessons 1–20 still say made-up prices, and the label is escaped', () => {
  LESSONS.slice(0, 22).forEach((l, i) => { // 23 on: handicapping-lessons.test.js
    const h = V.lessonHtml(l, { done: false });
    assert.ok(h.includes('<p class="eyebrow">' + (i < 20 ? MADE_UP : LABEL) + '</p><p class="lesson-ex-title">'), l.id);
    if (i >= 20) assert.doesNotMatch(h, /made-up prices/, l.id);
    else assert.equal(l.example.label, undefined, l.id);
  });
  const odd = V.lessonHtml(Object.assign({}, L21, { example: Object.assign({}, L21.example, { label: '<b>x</b>' }) }), { done: false });
  assert.match(odd, /<p class="eyebrow">&lt;b&gt;x&lt;\/b&gt;<\/p>/);
});

// ---- Numbers ----
test('lesson 21: 2.55 points above, 0.7 short, 7 + 6 = 13, 20 × 5% = 1; real numbers are in DECISIONS.md', () => {
  assert.equal((76.4 - 73.85).toFixed(2), '2.55'); assert.equal((51.9 - 51.2).toFixed(1), '0.7');
  assert.equal(7 + 6, 13); assert.equal(20 * 5 / 100, 1); assert.equal(right(L21, 1), 'About 1');
  assert.equal((be(-108) * 100).toFixed(1), '51.9', '51.9% is about a −108 price');
  const ex = [L21.example.title].concat(L21.example.lines).join('\n');
  const r1 = section('## 2026-11-28 — Model search (pre-registered'), r2 = section('## 2026-11-28 — Model search round 2');
  [['7 hypotheses', '7 rules'], ['2016–2025', '2016–2025'], ['None passed', 'None passed'], ['76.4%', '76.4%'], ['73.85%', '73.85%'], ['one season = 46% of profit', 'one season made 46% of the profit']]
    .forEach(([d, t]) => { assert.ok(r1.includes(d), 'DECISIONS round 1: ' + d); assert.ok(ex.includes(t), 'lesson 21: ' + t); });
  assert.ok(r1.includes('p < 0.007') && r1.includes('p 0.10'), 'the bar and the p in the math comment');
  [['6 rules', '6 more rules'], ['all lost money', 'All 6 lost money'], ['51.2% (closest)', 'closest won 51.2%'], ['about 51.9%', 'about 51.9%']]
    .forEach(([d, t]) => { assert.ok(r2.includes(d), 'DECISIONS round 2: ' + d); assert.ok(ex.includes(t), 'lesson 21: ' + t); });
  assert.match(ex, /7 \+ 6 = 13 rules, 0 passed\. So we have no proven edge/);
});

test('lesson 22: 50.5%, −5.6%, −5.52 units, 41–60%, 37–68%, 53.5%; quiz −$1,000 and 3%; real numbers are in DECISIONS.md', () => {
  const range = (w, n) => { const p = w / n, m = 1.96 * Math.sqrt(p * (1 - p) / n); return [p - m, p + m].map((x) => x * 100); };
  assert.equal(50 + 49, 99); assert.equal((50 / 99 * 100).toFixed(1), '50.5');
  assert.equal((be(-115) * 100).toFixed(1), '53.5');
  assert.equal(99 * 100, 9900); assert.equal((-552 / 9900 * 100).toFixed(1), '-5.6'); assert.equal((-552 / 100).toFixed(2), '-5.52');
  assert.deepEqual(range(50, 99).map((x) => x.toFixed(1)), ['40.7', '60.4']); assert.deepEqual(range(50, 99).map(Math.round), [41, 60]);
  assert.equal(21 + 19, 40); assert.equal(21 / 40 * 100, 52.5);
  assert.deepEqual(range(21, 40).map((x) => x.toFixed(1)), ['37.0', '68.0']); assert.deepEqual(range(21, 40).map(Math.round), [37, 68]);
  assert.equal(46 + 27, 73); assert.equal(99 - 73, 26);
  const ex = [L22.example.title].concat(L22.example.lines).join('\n');
  ['50 ÷ 99 = 50.5%', '−552 ÷ 9,900 = −5.6%', '−5.52', 'about 41–60%', 'includes 53.5%', '52.5%', 'about 37–68%'].forEach((t) => assert.ok(ex.includes(t), t));
  const v2 = row('Pre-registered backtest "Median Gap v2"'), v3 = row('Pre-registered backtest v3');
  assert.match(v2, /^\| 2026-11-27 /); assert.match(v3, /^\| 2026-11-27 /);
  [['99 bets', '99 bets'], ['50–49', '50 won, 49 lost'], ['50.5%', '50.5%'], ['53.5% needed', 'needed 53.5%'], ['−$552 at $100/bet', 'down $552'], ['46 times vs 27', '46 times and against us 27']]
    .forEach(([d, t]) => { assert.ok(v2.includes(d), 'DECISIONS v2: ' + d); assert.ok(ex.includes(t), 'lesson 22: ' + t); });
  [['40 bets', '40 bets'], ['21–19 (52.5%)', '21–19 = 52.5%'], ['−$74', 'down $74']]
    .forEach(([d, t]) => { assert.ok(v3.includes(d), 'DECISIONS v3: ' + d); assert.ok(ex.includes(t), 'lesson 22: ' + t); });
  // Quiz 1 and 2, with the mix-ups.
  assert.equal((be(-200) * 100).toFixed(1), '66.7'); assert.equal(60 * 50 - 40 * 100, -1000); assert.equal(right(L22, 0), 'No: it\'s down $1,000');
  assert.equal(150 / (50 * 100) * 100, 3); assert.equal(150 / 100 * 100, 150); assert.equal(150 / 100, 1.5);
  assert.deepEqual(L22.quiz[1].choices, ['3%', '150%', '1.5%']);
  // Pointers to other lessons go to the right place.
  assert.equal(LESSONS[16].title, 'Averages and sample size'); assert.equal(LESSONS[10].id, 'closing-line-value');
});

// ---- Wording ----
test('E17a wording: no promise words, no team, player or sportsbook names, no HTML; invented quiz numbers say Made-up', () => {
  const names = new Set(Object.values(teams.TEAMS).flatMap((t) => [t[0], t[0].split(' ').pop()]));
  const gz = fs.readFileSync(path.join(__dirname, '../../data/nflverse/stats_player_week_2026.csv.gz'));
  const rows = require('zlib').gunzipSync(gz).toString('utf8').split('\n');
  const col = rows[0].split(',').indexOf('player_display_name');
  assert.ok(col >= 0);
  const players = new Set(rows.slice(1).map((r) => (r.split(',')[col] || '').trim()).filter((n) => n.includes(' ')));
  assert.ok(players.size > 500);
  assert.doesNotMatch(block, PROMISE); assert.doesNotMatch(block, BOOKS); assert.equal(plain.bannedIn(block), null);
  names.forEach((n) => assert.ok(!new RegExp('\\b' + n + '\\b').test(block), 'mentions ' + n));
  players.forEach((n) => assert.ok(!block.includes(n), 'mentions ' + n));
  NEW.forEach((l) => {
    assert.doesNotMatch(JSON.stringify(l), /<[a-z/]/i);
    l.quiz.filter((q) => /\d/.test(q.q + q.choices.join(''))).forEach((q) => assert.match(q.q, /^Made-up/));
  });
});

// ---- Browser ----
let server;
test.before(async () => { server = await startServer(); });
test.after(async () => { if (server) await server.close(); });

async function open(browser, url, init, arg) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const outside = [];
  await context.route('**/*', (r) => {
    const u = r.request().url();
    if (u.startsWith('file:') || server.isOwn(u)) return r.continue();
    outside.push(new URL(u).hostname); return r.abort();
  });
  await context.addInitScript(init || (() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } }), arg);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url);
  if (await page.locator('#age-yes').isVisible().catch(() => false)) await page.click('#age-yes');
  await page.click('.seg[data-tab="start"]');
  return { page, errors, outside };
}
async function hideTip(page) { await page.mouse.move(0, 0); if (await page.locator('#tooltip').isVisible()) await page.keyboard.press('Escape'); await page.locator('#tooltip').waitFor({ state: 'hidden' }); }
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= 390);

test('browser: 26 rows, 21–22 without chip or heading; Next goes 20 → 21 → 22 → 23; labels and words', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors, outside } = await open(browser, FILE_URL);
    const rows = page.locator('.lesson-row[data-lesson-open]');
    assert.deepEqual(await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-lesson-open'))), BEFORE.map((l) => l.id).concat('testing-rules', 'reading-records', 'own-estimate', 'estimate-vs-price', 'change-your-mind', 'estimate-range'));
    assert.match(await rows.nth(20).innerText(), /^21\s+Testing a betting rule\s+3\s*min\s+Not started$/);
    assert.match(await rows.nth(21).innerText(), /^22\s+Reading a track record\s+3\s*min\s+Not started$/);
    assert.equal(await page.locator('.lesson-row .chip-video').count(), 9, 'still 9 video chips');
    assert.equal(await rows.evaluateAll((els) => new Set(els.map((e) => e.closest('ul, ol'))).size), 1, 'all rows in one list');
    assert.doesNotMatch(await page.textContent('#main'), /Advanced/);
    assert.ok(await fits(page));

    await page.click('[data-lesson-open="matchup-home-away"]');
    assert.equal(await page.textContent('.lesson-example .eyebrow'), MADE_UP);
    await page.click('[data-lesson-next="testing-rules"]');
    assert.match(await page.textContent('.lesson-progress'), /Lesson 21 of 26/);
    assert.equal(await page.textContent('.lesson-example .eyebrow'), LABEL);
    assert.match(await page.textContent('.lesson-example'), /13 rules, 0 passed\. So we have no proven edge/);
    assert.equal(await page.locator('.lesson-video, .ev-tool').count(), 0);
    assert.ok(await fits(page), 'lesson 21 fits 390 wide');

    await page.click('[data-lesson-next="reading-records"]');
    assert.match(await page.textContent('.lesson-progress'), /Lesson 22 of 26/);
    assert.equal(await page.textContent('.lesson-example .eyebrow'), LABEL);
    for (const k of TERMS) {
      await page.click('.lesson-explain .term[data-term="' + k + '"]');
      assert.ok((await page.locator('#sheet').innerText()).includes(glossary.TERMS[k].term), k);
      await page.keyboard.press('Escape');
      await hideTip(page);
    }
    assert.equal(await page.locator('[data-lesson-next="own-estimate"]').count(), 1, 'E18a: lesson 22 leads on to lesson 23');
    assert.doesNotMatch(await page.textContent('#lesson-end'), /every lesson/, 'E18b: end-of-course note is on lesson 26');
    assert.ok(await fits(page), 'lesson 22 fits 390 wide');
    assert.match(await page.locator('.rg-footer').innerText(), /1-800-GAMBLER/);
    assert.deepEqual(outside.filter((h) => !ALLOWED_HOSTS.includes(h)), []);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser (served on 127.0.0.1): Done without quiz on 21, quiz 2 of 3 + Done on 22, kept after reload; other saves untouched', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const before = { lessons: { moneyline: { done: true }, 'usage-role': { done: true, quiz: { best: 3, total: 3 } } }, myths: { favorites: 'false' } };
    const { page, errors } = await open(browser, server.urlFor(FILE_URL), (seed) => {
      try {
        localStorage.setItem('bl-age-ok', 'yes');
        if (!sessionStorage.getItem('seeded')) { localStorage.setItem('bl.learn.v1', seed); sessionStorage.setItem('seeded', '1'); } // first load only
      } catch (e) { /* none */ }
    }, JSON.stringify(before));
    await page.click('[data-lesson-open="testing-rules"]');
    await page.click('[data-lesson-done]');
    await page.click('#lesson-end [data-lesson-back]');
    await page.click('[data-lesson-open="reading-records"]');
    for (const [i, q] of L22.quiz.entries()) { await page.click('[data-quiz-pick="' + (i === 0 ? (q.answer + 1) % 3 : q.answer) + '"]'); await page.click('[data-quiz-next]'); }
    assert.match(await page.textContent('#quiz-score'), /You got 2 of 3\./);
    await page.click('[data-lesson-done]');
    await page.reload();
    await page.click('.seg[data-tab="start"]');
    const saved = JSON.parse(await page.evaluate((k) => localStorage.getItem(k), KEY));
    assert.deepEqual(saved, { lessons: Object.assign({}, before.lessons, { 'testing-rules': { done: true }, 'reading-records': { done: true, quiz: { best: 2, total: 3 } } }), myths: before.myths });
    assert.equal(await page.locator('[data-lesson-open="testing-rules"] .lesson-status').innerText(), 'Done');
    assert.equal(await page.locator('[data-lesson-open="reading-records"] .lesson-status').innerText(), 'Done · quiz 2/3');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser: storage blocked: Done on 21 and quiz + Done on 22 still work for the visit', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await open(browser, FILE_URL, () => {
      const deny = () => { throw new Error('blocked'); };
      try { Object.defineProperty(window, 'localStorage', { get: deny }); } catch (e) { /* none */ }
    });
    await page.click('[data-lesson-open="testing-rules"]');
    await page.click('[data-lesson-done]');
    await page.click('#lesson-end [data-lesson-back]');
    assert.equal(await page.locator('[data-lesson-open="testing-rules"] .lesson-status').innerText(), 'Done');
    await page.click('[data-lesson-open="reading-records"]');
    for (const q of L22.quiz) { await page.click('[data-quiz-pick="' + q.answer + '"]'); await page.click('[data-quiz-next]'); }
    await page.click('[data-lesson-done]');
    await page.click('#lesson-end [data-lesson-back]');
    assert.equal(await page.locator('[data-lesson-open="reading-records"] .lesson-status').innerText(), 'Done · quiz 3/3');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
