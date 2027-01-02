// E18a and E18b acceptance checks: Betting 101 lessons 23 (Write your estimate first), 24 (Your number vs the price),
// 25 (What would change your mind?) and 26 (A range, not one number).
// Spec: docs/specs/e18-handicapping-classroom.md. The text and math comments must match the spec word for word; every number
// is recomputed here; lessons 1–22 are pinned to the copy taken before E18a, 1–24 to the copy taken before E18b. Browser: rows,
// example labels, Next chain 22 → 23 → 24 → 25 → 26, end note on 26, underlined words, saved progress, storage blocked,
// 320/390 px fit, footer, no outside requests.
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
const odds = require('../src/odds.js');
const V = require('../src/lesson-view.js');
const BEFORE = require('./fixtures/lessons-before-e18a.json'); // lessons 1–22 exactly as they were before E18a
const BEFORE_B = require('./fixtures/lessons-before-e18b.json'); // lessons 1–24 exactly as they were before E18b
const { FILE_URL } = require('./fixture-app.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const KEY = 'bl.learn.v1';
const ALLOWED_HOSTS = ['api.open-meteo.com', 'site.api.espn.com']; // the existing allow-list (browser.test.js, T24)
const L23 = LESSONS.find((l) => l.id === 'own-estimate');
const L24 = LESSONS.find((l) => l.id === 'estimate-vs-price');
const NEW = [L23, L24];
const L25 = LESSONS.find((l) => l.id === 'change-your-mind');
const L26 = LESSONS.find((l) => l.id === 'estimate-range');
const NEW_B = [L25, L26];
const LABEL23 = 'Example — made-up teams and numbers';
const MADE_UP = 'Example — made-up prices';
const TERMS = [['projection', 'record'], ['break-even', 'edge', 'juice']]; // per lesson, in reading order
const TERMS_B = [['odds', 'break-even'], ['break-even']];
const PROMISE = /lock|guarantee|free money|sure thing|can't lose/i; // substring match: also catches block, clock, unlock
const BOOKS = /betmgm|draftkings|fanduel|caesars|bet365|pointsbet|espn bet|fanatics/i;

const read = (p) => fs.readFileSync(path.join(__dirname, p), 'utf8');
const shown = (s) => s.replace(/\[\[[^|\]]+\|([^\]]*)\]\]/g, '$1');
const pieces = (l) => [l.id, l.title, l.rule].concat(l.example.label || [], l.explain, l.example.title, l.example.lines, l.quiz.flatMap((q) => [q.q].concat(q.choices, q.why)));
const right = (l, n) => l.quiz[n].choices[l.quiz[n].answer];
const src = read('../src/lessons.js');
const block = src.slice(src.indexOf('// Lesson 23 (E18a)'), src.indexOf('// Lesson 25 (E18b)')); // both lessons with math comments
const blockB = src.slice(src.indexOf('// Lesson 25 (E18b)'), src.indexOf('// The decimal and fractional odds lesson'));

// ---- Data ----
test('E18a: lessons 1–22 unchanged; 23–24 appended after them (E18b adds 25–26), right shape, no video, tool, exercise, group or Advanced label', () => {
  assert.equal(LESSONS.length, 26);
  assert.deepEqual(JSON.parse(JSON.stringify(LESSONS.slice(0, 22))), BEFORE);
  assert.deepEqual(LESSONS.slice(22, 24).map((l) => [l.id, l.title, l.minutes]), [['own-estimate', 'Write your estimate first', 3], ['estimate-vs-price', 'Your number vs the price', 3]]);
  NEW.forEach((l, i) => {
    assert.deepEqual(V.checkLesson(l), [], l.id);
    assert.deepEqual(Object.keys(l).filter((k) => k !== 'tool').sort(), Object.keys(LESSONS[19]).sort(), l.id + ': same shape as lesson 20');
    assert.equal(l.tool, i ? 'estimate-first' : undefined, l.id + ': E18c adds the "Try it: estimate first" card to lesson 24 only');
    assert.equal(l.video, null);
    assert.equal(l.example.label, i ? undefined : LABEL23);
    assert.equal(l.explain.length, 5); assert.equal(l.quiz.length, 3);
    l.explain.forEach((b) => assert.ok(shown(b).length <= 140, l.id + ': bullet ≤ 140: ' + b));
    l.quiz.forEach((q) => assert.ok(q.why.length <= 120, l.id + ': why ≤ 120: ' + q.why));
    assert.doesNotMatch(JSON.stringify(Object.assign({}, l, { explain: [] })), /\[\[/, l.id + ': links only in explain');
    assert.deepEqual(V.termsIn(l), TERMS[i]);
    TERMS[i].forEach((k) => assert.ok(glossary.TERMS[k], k));
    const h = V.lessonHtml(l, { done: false });
    assert.ok(h.includes('<p class="eyebrow">' + (i ? MADE_UP : LABEL23) + '</p><p class="lesson-ex-title">'), l.id);
  });
  assert.deepEqual(COMING_SOON, []);
  assert.match(src, /E10[\s\S]*var COMING_SOON = \[\];/, 'COMING_SOON keeps its E10 comment');
});

test('E18a: every sentence, quiz choice and math comment is the spec, word for word', () => {
  const spec = read('../../docs/specs/e18-handicapping-classroom.md');
  const at = ['### Lesson 23', '### Lesson 24', '### Files and tests (E18a)'].map((h) => spec.indexOf(h));
  assert.ok(at.every((x) => x > 0));
  NEW.forEach((l, i) => {
    const s = spec.slice(at[i], at[i + 1]);
    pieces(l).forEach((p) => assert.ok(s.includes('`' + p + '`') || s.includes("`id: '" + p + "'`"), l.id + ' differs from the spec: ' + p));
    l.quiz.forEach((q, n) => assert.ok(s.includes('`' + right(l, n) + '`*'), l.id + ' quiz ' + (n + 1) + ': the starred answer'));
    const comments = [...s.matchAll(/^`(\/\/.*)`$/gm)].map((m) => m[1]);
    assert.equal(comments.length, [3, 6][i]);
    comments.forEach((c) => assert.ok(block.includes(c + '\n'), 'math comment: ' + c));
  });
  assert.deepEqual(NEW.map((l) => l.quiz.map((q) => q.answer)), [[1, 2, 0], [0, 2, 1]]);
});

// ---- Numbers ----
const has = (l, list) => { const t = JSON.stringify(l); list.forEach((x) => assert.ok(t.includes(x), l.id + ': ' + x)); };
test('lesson 23: 50 + 6 + 2 − 3 = 55, the other side 45; quiz 52 with mix-ups 58 and 48', () => {
  assert.deepEqual([50 + 6, 50 + 6 + 2, 50 + 6 + 2 - 3, 100 - 55], [56, 58, 55, 45]);
  has(L23, ['+6 → 56%', '+2 → 58%', '−3 → 55%', 'Team B 45% (100 − 55']);
  assert.deepEqual([50 + 5 + 3, 50 - 5 + 3, 50 + 5 - 3].map((x) => x + '%'), L23.quiz[1].choices);
  assert.equal(right(L23, 1), '52%');
  assert.doesNotMatch(L23.example.title + L23.example.lines.join(' '), /\$|[+−]\d{3}/, 'no odds or prices in lesson 23\'s example');
});

test('lesson 24: 60.8% and 43.5%, 5.8 short, 1.5 above, +$3.50 and −$3.40, 104.3%, 58/42; quiz −5 and −2', () => {
  const a = odds.breakEven(-155) * 100, b = odds.breakEven(130) * 100, avg = (p) => p * 130 - (1 - p) * 100;
  assert.deepEqual([a, b, 155 / 255 * 100, 100 / 230 * 100].map((x) => x.toFixed(2)), ['60.78', '43.48', '60.78', '43.48']);
  assert.deepEqual([a, b, a - 55, 45 - b, a + b].map((x) => x.toFixed(1)), ['60.8', '43.5', '5.8', '1.5', '104.3']);
  assert.equal((a + b).toFixed(2), '104.26'); assert.equal((60.8 + 43.5).toFixed(1), '104.3', 'the rounded numbers on screen add up too');
  assert.deepEqual([0.45 * 130, 0.55 * 100, avg(0.45), 0.42 * 130, 0.58 * 100, avg(0.42)].map((x) => x.toFixed(2)), ['58.50', '55.00', '3.50', '54.60', '58.00', '-3.40']);
  assert.deepEqual([a / (a + b) * 100, b / (a + b) * 100].map((x) => x.toFixed(1)), ['58.3', '41.7']); assert.equal(45 - 42, 3);
  has(L24, ['155 ÷ 255 = 60.8%', '5.8 points short', '100 ÷ 230 = 43.5%', '1.5 points above', '+$3.50 per $100', '60.8% + 43.5% = 104.3%', 'about 58% / 42%', '−$3.40, not +$3.50', 'off by 3 points', 'proves nothing, and skipping the game is fine']);
  assert.equal(55 - 60, -5); assert.match(L24.quiz[0].why, /^55% is 5 points under/);
  assert.equal(odds.breakEven(100), 0.5); assert.equal(48 - 50, -2); assert.equal(right(L24, 1), '2 points below');
  // Pointers to other lessons go to the right place.
  assert.match(JSON.stringify(LESSONS[8]), /estimate/i); assert.match(JSON.stringify(LESSONS[5]), /vig/i);
});

// ---- Wording ----
test('E18a wording: no promise words, names, HTML, −150 or "quiz" in the text; invented quiz numbers say Made-up', () => {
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
    assert.doesNotMatch(pieces(l).join(' '), /<[a-z/]|[−-]150|quiz|advanced|you should bet|will win\b/i, l.id);
    l.quiz.filter((q) => /\d/.test(q.q + q.choices.join(''))).forEach((q) => assert.match(q.q, /^Made-up/));
  });
});

// ---- E18b: lessons 25 and 26 ----
test('E18b: lessons 1–24 unchanged; 25–26 appended last, right shape, no video, tool, exercise, group or Advanced label', () => {
  assert.equal(LESSONS.length, 26);
  const upTo24 = JSON.parse(JSON.stringify(LESSONS.slice(0, 24)));
  assert.equal(upTo24[23].tool, 'estimate-first'); delete upTo24[23].tool; // E18c: lesson 24's only change is its card
  assert.deepEqual(upTo24, BEFORE_B);
  assert.deepEqual(LESSONS.slice(24).map((l) => [l.id, l.title, l.minutes]), [['change-your-mind', 'What would change your mind?', 3], ['estimate-range', 'A range, not one number', 3]]);
  NEW_B.forEach((l, i) => {
    assert.deepEqual(V.checkLesson(l), [], l.id);
    assert.deepEqual(Object.keys(l).sort(), Object.keys(LESSONS[19]).sort(), l.id + ': same shape as lesson 20');
    assert.equal(l.video, null);
    assert.equal(l.example.label, undefined);
    assert.equal(l.explain.length, 5); assert.equal(l.example.lines.length, 5); assert.equal(l.quiz.length, 3);
    l.explain.forEach((b) => assert.ok(shown(b).length <= 140, l.id + ': bullet ≤ 140: ' + b));
    l.quiz.forEach((q) => assert.ok(q.why.length <= 120, l.id + ': why ≤ 120: ' + q.why));
    assert.doesNotMatch(JSON.stringify(Object.assign({}, l, { explain: [] })), /\[\[/, l.id + ': links only in explain');
    assert.deepEqual(V.termsIn(l), TERMS_B[i]);
    TERMS_B[i].forEach((k) => assert.ok(glossary.TERMS[k], k));
    assert.ok(V.lessonHtml(l, { done: false }).includes('<p class="eyebrow">' + MADE_UP + '</p><p class="lesson-ex-title">'), l.id);
  });
  assert.deepEqual(COMING_SOON, []);
  assert.match(src, /E10[\s\S]*var COMING_SOON = \[\];/, 'COMING_SOON keeps its E10 comment');
});

test('E18b: every sentence, quiz choice and math comment is the spec, word for word', () => {
  const spec = read('../../docs/specs/e18-handicapping-classroom.md');
  const at = ['### Lesson 25', '### Lesson 26', '### Files and tests (E18b)'].map((h) => spec.indexOf(h));
  assert.ok(at.every((x) => x > 0));
  NEW_B.forEach((l, i) => {
    const s = spec.slice(at[i], at[i + 1]);
    pieces(l).forEach((p) => assert.ok(s.includes('`' + p + '`') || s.includes("`id: '" + p + "'`"), l.id + ' differs from the spec: ' + p));
    l.quiz.forEach((q, n) => assert.ok(s.includes('`' + right(l, n) + '`*'), l.id + ' quiz ' + (n + 1) + ': the starred answer'));
    const comments = [...s.matchAll(/^`(\/\/.*)`$/gm)].map((m) => m[1]);
    assert.equal(comments.length, [4, 5][i]);
    comments.forEach((c) => assert.ok(blockB.includes(c + '\n'), 'math comment: ' + c));
  });
  assert.deepEqual(NEW_B.map((l) => l.quiz.map((q) => q.answer)), [[2, 0, 1], [1, 0, 2]]);
});

test('lesson 25: 58% / 42%, +140 needs 41.7%, gap 1.5 → 0.3; quiz 43 with mix-up 67', () => {
  const tue = odds.breakEven(130) * 100, fri = odds.breakEven(140) * 100;
  assert.deepEqual([tue, 45 - tue].map((x) => x.toFixed(2)), ['43.48', '1.52']);
  assert.deepEqual([55 + 3, 100 - 58], [58, 42]);
  assert.deepEqual([fri, 100 / 240 * 100, 42 - fri].map((x) => x.toFixed(2)), ['41.67', '41.67', '0.33']);
  assert.deepEqual([tue, 45 - tue, fri, 42 - fri].map((x) => x.toFixed(1)), ['43.5', '1.5', '41.7', '0.3']);
  has(L25, ['+130, which needs 43.5%', '12 points less', '3 points more', '55 + 3 = 58%', 'Team B is 42%', '+140, which needs 100 ÷ 240 = 41.7%', 'gap of 1.5 points is now 0.3']);
  assert.deepEqual([55 - 12, 55 + 12], [43, 67]);
  assert.deepEqual(L25.quiz[1].choices, ['43%', '55%: stick with it', '67%']);
  assert.equal(right(L25, 1), '43%'); assert.match(L25.quiz[1].why, /^55 − 12 = 43%/);
  assert.match(JSON.stringify(LESSONS[12]), /news|move/i, 'lesson 13 is about prices moving');
});

test('lesson 26: range 37–47 around 42, 41.7% inside; −$11.20 / +$0.80 / +$12.80; Team A 53–63 vs 63.6%; quiz 52.4% and 45.5%', () => {
  const be = odds.breakEven(140) * 100, avg = (p) => p * 140 - (1 - p) * 100;
  assert.deepEqual([42 - 5, 42 + 5], [37, 47]); assert.ok(be > 37 && be < 47);
  assert.deepEqual([0.37, 0.42, 0.47].flatMap((p) => [p * 140, (1 - p) * 100, avg(p)]).map((x) => x.toFixed(2)),
    ['51.80', '63.00', '-11.20', '58.80', '58.00', '0.80', '65.80', '53.00', '12.80']);
  const a = odds.breakEven(-175) * 100;
  assert.deepEqual([100 - 47, 100 - 37], [53, 63]);
  assert.deepEqual([a, 175 / 275 * 100].map((x) => x.toFixed(2)), ['63.64', '63.64']); assert.equal(a.toFixed(1), '63.6'); assert.ok(a > 63);
  has(L26, ['low 37%, middle 42%, high 47%', '100 ÷ 240 = 41.7%', '−$11.20 at 37%', '+$0.80 at 42%', '+$12.80 at 47%', '53–63% (100 − 47 and 100 − 37)', '175 ÷ 275 = 63.6%', 'Neither answer says who wins', 'This range is your own guess']);
  const q1 = odds.breakEven(-110) * 100, q3 = odds.breakEven(120) * 100;
  assert.equal(q1.toFixed(1), '52.4'); assert.ok(q1 > 48 && q1 < 56); assert.match(L26.quiz[0].q, /52\.4%/);
  assert.equal(q3.toFixed(1), '45.5'); assert.ok(q3 < 50); assert.match(L26.quiz[2].q, /45\.5% a \+120 price/);
  assert.match(JSON.stringify(LESSONS[21]), /bets/, 'lesson 22 counts bets');
});

test('E18b wording: no promise words, names, HTML, −150 or "quiz" in the text; "will win" only as a wrong answer; Made-up numbers', () => {
  const names = new Set(Object.values(teams.TEAMS).flatMap((t) => [t[0], t[0].split(' ').pop()]));
  assert.doesNotMatch(blockB, PROMISE); assert.doesNotMatch(blockB, BOOKS); assert.equal(plain.bannedIn(blockB), null);
  names.forEach((n) => assert.ok(!new RegExp('\\b' + n + '\\b').test(blockB), 'mentions ' + n));
  const rows = require('zlib').gunzipSync(fs.readFileSync(path.join(__dirname, '../../data/nflverse/stats_player_week_2026.csv.gz'))).toString('utf8').split('\n');
  const col = rows[0].split(',').indexOf('player_display_name');
  rows.slice(1).map((r) => (r.split(',')[col] || '').trim()).filter((n) => n.includes(' ')).forEach((n) => assert.ok(!blockB.includes(n), 'mentions ' + n));
  NEW_B.forEach((l) => {
    assert.doesNotMatch(pieces(l).join(' '), /<[a-z/]|[−-]150|quiz|advanced|you should bet/i, l.id);
    const wrong = l.quiz.flatMap((q) => q.choices.filter((c, n) => n !== q.answer));
    assert.doesNotMatch(pieces(l).filter((p) => !wrong.includes(p)).join(' '), /will win\b|proven edge/i, l.id + ': only wrong answers may say it');
    l.quiz.filter((q) => /\d/.test(q.q + q.choices.join(''))).forEach((q) => assert.match(q.q, /^Made-up/));
  });
  assert.ok(L26.quiz[2].choices.indexOf('It will win') !== L26.quiz[2].answer);
});

// ---- Browser ----
let server;
test.before(async () => { server = await startServer(); });
test.after(async () => { if (server) await server.close(); });

async function open(browser, url, init, arg, width) {
  const context = await browser.newContext({ viewport: { width: width || 390, height: 844 } });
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
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

[320, 390].forEach((width) => {
  test('browser at ' + width + 'px: 26 rows, 23–26 without chip or heading; Next goes 22 → 23 → 24 → 25 → 26; labels, words and end note', { skip }, async () => {
    const browser = await playwright.chromium.launch();
    try {
      const { page, errors, outside } = await open(browser, FILE_URL, null, null, width);
      const rows = page.locator('.lesson-row[data-lesson-open]');
      assert.deepEqual(await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-lesson-open'))), BEFORE_B.map((l) => l.id).concat('change-your-mind', 'estimate-range'));
      assert.match(await rows.nth(22).innerText(), /^23\s+Write your estimate first\s+3\s*min\s+Not started$/);
      assert.match(await rows.nth(23).innerText(), /^24\s+Your number vs the price\s+3\s*min\s+Not started$/);
      assert.match(await rows.nth(24).innerText(), /^25\s+What would change your mind\?\s+3\s*min\s+Not started$/);
      assert.match(await rows.nth(25).innerText(), /^26\s+A range, not one number\s+3\s*min\s+Not started$/);
      assert.equal(await page.locator('.lesson-row .chip-video').count(), 9, 'still 9 video chips');
      assert.equal(await rows.evaluateAll((els) => new Set(els.map((e) => e.closest('ul, ol'))).size), 1, 'all rows in one list');
      assert.doesNotMatch(await page.textContent('#main'), /Advanced/);
      assert.ok(await fits(page));
      await page.click('[data-lesson-open="reading-records"]');
      for (const [i, l] of NEW.concat(NEW_B).entries()) {
        await page.click('[data-lesson-next="' + l.id + '"]');
        assert.match(await page.textContent('.lesson-progress'), new RegExp('Lesson ' + (23 + i) + ' of 26'));
        assert.equal(await page.textContent('.lesson-example .eyebrow'), [LABEL23, MADE_UP, MADE_UP, MADE_UP][i]);
        assert.equal(await page.locator('.lesson-video').count(), 0);
        assert.equal(await page.locator('.ev-tool').count(), l.id === 'estimate-vs-price' ? 1 : 0, 'E18c: only lesson 24 has a card');
        if (process.env.E18_SHOTS) await page.screenshot({ path: path.join(process.env.E18_SHOTS, 'e18-' + (23 + i) + '-' + width + '.png'), fullPage: true });
        for (const k of TERMS.concat(TERMS_B)[i]) {
          await page.click('.lesson-explain .term[data-term="' + k + '"]');
          assert.ok((await page.locator('#sheet').innerText()).includes(glossary.TERMS[k].term), k);
          await page.keyboard.press('Escape');
          await hideTip(page);
        }
        assert.ok(await fits(page), l.id + ' fits ' + width);
        assert.match(await page.locator('.rg-footer').innerText(), /1-800-GAMBLER/);
      }
      assert.equal(await page.locator('[data-lesson-next]').count(), 0, 'last lesson: no Next lesson');
      assert.match(await page.textContent('#lesson-end'), /every lesson/, 'end-of-course note');
      assert.deepEqual(outside.filter((h) => !ALLOWED_HOSTS.includes(h)), []);
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
});

test('browser (served on 127.0.0.1): Done without quiz on 23, quiz 2 of 3 + Done on 24, kept after reload; other saves untouched', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const before = { lessons: { moneyline: { done: true }, 'usage-role': { done: true, quiz: { best: 3, total: 3 } } }, myths: { favorites: 'false' } };
    const { page, errors } = await open(browser, server.urlFor(FILE_URL), (seed) => {
      try {
        localStorage.setItem('bl-age-ok', 'yes');
        if (!sessionStorage.getItem('seeded')) { localStorage.setItem('bl.learn.v1', seed); sessionStorage.setItem('seeded', '1'); } // first load only
      } catch (e) { /* none */ }
    }, JSON.stringify(before));
    await page.click('[data-lesson-open="own-estimate"]');
    await page.click('[data-lesson-done]');
    await page.click('#lesson-end [data-lesson-back]');
    await page.click('[data-lesson-open="estimate-vs-price"]');
    for (const [i, q] of L24.quiz.entries()) { await page.click('[data-quiz-pick="' + (i === 0 ? (q.answer + 1) % 3 : q.answer) + '"]'); await page.click('[data-quiz-next]'); }
    assert.match(await page.textContent('#quiz-score'), /You got 2 of 3\./);
    await page.click('[data-lesson-done]');
    await page.reload();
    await page.click('.seg[data-tab="start"]');
    const saved = JSON.parse(await page.evaluate((k) => localStorage.getItem(k), KEY));
    assert.deepEqual(saved, { lessons: Object.assign({}, before.lessons, { 'own-estimate': { done: true }, 'estimate-vs-price': { done: true, quiz: { best: 2, total: 3 } } }), myths: before.myths });
    assert.equal(await page.locator('[data-lesson-open="own-estimate"] .lesson-status').innerText(), 'Done');
    assert.equal(await page.locator('[data-lesson-open="estimate-vs-price"] .lesson-status').innerText(), 'Done · quiz 2/3');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser: storage blocked: Done on 23 and quiz + Done on 24 still work for the visit', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await open(browser, FILE_URL, () => {
      const deny = () => { throw new Error('blocked'); };
      try { Object.defineProperty(window, 'localStorage', { get: deny }); } catch (e) { /* none */ }
    });
    await page.click('[data-lesson-open="own-estimate"]');
    await page.click('[data-lesson-done]');
    await page.click('#lesson-end [data-lesson-back]');
    assert.equal(await page.locator('[data-lesson-open="own-estimate"] .lesson-status').innerText(), 'Done');
    await page.click('[data-lesson-open="estimate-vs-price"]');
    for (const q of L24.quiz) { await page.click('[data-quiz-pick="' + q.answer + '"]'); await page.click('[data-quiz-next]'); }
    await page.click('[data-lesson-done]');
    await page.click('#lesson-end [data-lesson-back]');
    assert.equal(await page.locator('[data-lesson-open="estimate-vs-price"] .lesson-status').innerText(), 'Done · quiz 3/3');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser (served on 127.0.0.1): Done without quiz on 25, quiz 2 of 3 + Done on 26, kept after reload; other saves untouched', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const before = { lessons: { moneyline: { done: true }, 'estimate-vs-price': { done: true, quiz: { best: 3, total: 3 } } }, myths: { favorites: 'false' } };
    const { page, errors } = await open(browser, server.urlFor(FILE_URL), (seed) => {
      try {
        localStorage.setItem('bl-age-ok', 'yes');
        if (!sessionStorage.getItem('seeded')) { localStorage.setItem('bl.learn.v1', seed); sessionStorage.setItem('seeded', '1'); } // first load only
      } catch (e) { /* none */ }
    }, JSON.stringify(before));
    await page.click('[data-lesson-open="change-your-mind"]');
    await page.click('[data-lesson-done]');
    await page.click('#lesson-end [data-lesson-back]');
    await page.click('[data-lesson-open="estimate-range"]');
    assert.match(await page.textContent('.lesson-progress'), /Lesson 26 of 26/);
    assert.match(await page.textContent('#lesson-end'), /every lesson/, 'end-of-course note on 26');
    for (const [i, q] of L26.quiz.entries()) { await page.click('[data-quiz-pick="' + (i === 0 ? (q.answer + 1) % 3 : q.answer) + '"]'); await page.click('[data-quiz-next]'); }
    assert.match(await page.textContent('#quiz-score'), /You got 2 of 3\./);
    await page.click('[data-lesson-done]');
    await page.reload();
    await page.click('.seg[data-tab="start"]');
    const saved = JSON.parse(await page.evaluate((k) => localStorage.getItem(k), KEY));
    assert.deepEqual(saved, { lessons: Object.assign({}, before.lessons, { 'change-your-mind': { done: true }, 'estimate-range': { done: true, quiz: { best: 2, total: 3 } } }), myths: before.myths });
    assert.equal(await page.locator('[data-lesson-open="change-your-mind"] .lesson-status').innerText(), 'Done');
    assert.equal(await page.locator('[data-lesson-open="estimate-range"] .lesson-status').innerText(), 'Done · quiz 2/3');
    assert.match(await page.textContent('.course-head'), /Done so far: 4 of 26/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser: storage blocked: Done on 25 and quiz + Done on 26 still work for the visit', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await open(browser, FILE_URL, () => {
      const deny = () => { throw new Error('blocked'); };
      try { Object.defineProperty(window, 'localStorage', { get: deny }); } catch (e) { /* none */ }
    });
    await page.click('[data-lesson-open="change-your-mind"]');
    await page.click('[data-lesson-done]');
    await page.click('#lesson-end [data-lesson-back]');
    assert.equal(await page.locator('[data-lesson-open="change-your-mind"] .lesson-status').innerText(), 'Done');
    await page.click('[data-lesson-open="estimate-range"]');
    for (const q of L26.quiz) { await page.click('[data-quiz-pick="' + q.answer + '"]'); await page.click('[data-quiz-next]'); }
    await page.click('[data-lesson-done]');
    await page.click('#lesson-end [data-lesson-back]');
    assert.equal(await page.locator('[data-lesson-open="estimate-range"] .lesson-status').innerText(), 'Done · quiz 3/3');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
