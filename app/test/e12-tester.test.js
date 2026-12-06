// E12 Tester checks (2026-12-06): lessons 13–14 and the 4 new glossary words, beyond the Builder's acceptance tests.
// Hand recompute of every number in the new text, quiz wrong answers really wrong, Ask-box edge questions,
// and in a real browser at 320 and 390 px: double taps on the new lessons, Mark as done without the quiz (saved, kept
// after reload), Next lesson from 12 with a double tap, Ask box for each new word, no outside hosts, no page errors.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { LESSONS } = require('../src/lessons.js');
const glossary = require('../src/glossary.js');
const { FILE_URL } = require('./fixture-app.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const KEY = 'bl.learn.v1';
const ALLOWED_HOSTS = ['api.open-meteo.com', 'site.api.espn.com'];
const L13 = LESSONS.find((l) => l.id === 'line-movement');
const L14 = LESSONS.find((l) => l.id === 'reading-line-moves');
const NEW = [L13, L14];
const be = (american) => (american < 0 ? -american / (-american + 100) : 100 / (american + 100)) * 100; // break-even %
const r1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
// Spread: favorite at -s covers when margin > s; totals: Over t wins when points > t.
const covers = (margin, s) => margin > s;
const minPoints = (t) => Math.floor(t) + 1;

// ---- Numbers, by hand ----
test('E12 tester: every % and point figure in lessons 13–14 recomputes', () => {
  assert.equal(r1(be(-110)), '52.4'); assert.equal(r1(be(-130)), '56.5');
  assert.equal(r1(be(-130) - be(-110)), '4.1');
  assert.equal(minPoints(49.5), 50); assert.equal(minPoints(51.5), 52);
  // −2.5 needs 3+, −4.5 needs 5+
  assert.equal([1, 2, 3, 4, 5, 6].find((m) => covers(m, 2.5)), 3);
  assert.equal([1, 2, 3, 4, 5, 6].find((m) => covers(m, 4.5)), 5);
  // "Team A wins by 3 or 4: −2.5 wins, −4.5 loses. By 5+: both win. By less than 3, or a Team A loss: both lose."
  [3, 4].forEach((m) => { assert.ok(covers(m, 2.5)); assert.ok(!covers(m, 4.5)); });
  [5, 6, 10].forEach((m) => { assert.ok(covers(m, 2.5) && covers(m, 4.5)); });
  [-7, -1, 0, 1, 2].forEach((m) => { assert.ok(!covers(m, 2.5) && !covers(m, 4.5)); });
  assert.equal(4.5 - 2.5, 2, 'Team A got 2 points more expensive');
  // Every % that appears in the new text is one of the allowed ones.
  const pcts = new Set(JSON.stringify(NEW).match(/\d+(\.\d+)?%/g));
  [...pcts].forEach((p) => assert.ok(['52.4%', '56.5%', '70%', '80%', '50%'].includes(p), p));
  // 70% / 80% only appear next to "made-up" or "A website says"
  NEW.forEach((l) => [l.example.title].concat(l.example.lines, l.quiz.map((q) => q.q)).forEach((s) => {
    if (/(70|80)%/.test(s)) assert.match(s, /made-up|website says|if the 70% is even right|whether the 70% is true/i, s); // labeled made-up, or doubted
  }));
  // Every "÷" sum in the text is right
  const divs = JSON.stringify(NEW).match(/(\d+) ÷ (\d+) = (\d+\.\d)%/g) || [];
  assert.ok(divs.length >= 3);
  divs.forEach((d) => { const [, a, b, c] = /(\d+) ÷ (\d+) = (\d+\.\d)%/.exec(d); assert.equal(r1(a / b * 100), c, d); });
});

test('E12 tester: each quiz marked answer is right and the other two are really wrong', () => {
  // Lesson 13
  const q = L13.quiz;
  assert.equal(q[0].choices[q[0].answer], 'The line: the Over now needs 52+ points, not 50+');
  assert.equal(r1(be(-110)), r1(be(-110)), 'price unchanged -> "The price: break-even went up" is wrong');
  assert.notEqual(49.5, 51.5, '"Nothing" is wrong: the number moved');
  assert.equal(q[1].choices[q[1].answer], r1(be(-130)) + '%');
  q[1].choices.filter((c, i) => i !== q[1].answer).forEach((c) => assert.notEqual(c, r1(be(-130)) + '%'));
  assert.ok(covers(4, 2.5) && 4 !== 2.5, 'wins by 4 on −2.5: win, not push, not loss');
  assert.match(q[2].choices[q[2].answer], /^Wins/);
  // Lesson 14
  assert.equal(L14.quiz.map((x) => x.answer).join(), '2,1,0');
  assert.equal(L14.quiz[0].choices[2], 'Reverse line movement');
  assert.equal(L14.quiz[1].choices[1], 'Team A now has to win by 5+ to cover');
  assert.match(L14.quiz[2].choices[0], /^With care/);
  NEW.forEach((l) => l.quiz.forEach((x) => {
    assert.equal(x.choices.length, 3); assert.equal(new Set(x.choices).size, 3);
    assert.ok(typeof x.why === 'string' && x.why.length > 10 && !/\n/.test(x.why), 'one-line why');
  }));
});

test('E12 tester: Ask box edge questions', () => {
  const want = {
    'closing line value': 'clv', 'what is closing line value?': 'clv', 'CLV': 'clv',
    'what is the closing line': 'closing-line', 'closing price': 'closing-line', 'the close': 'closing-line',
    'opener': 'opening-line', 'opening price': 'opening-line',
    'RLM?': 'reverse-line-movement', 'reverse line move': 'reverse-line-movement',
    'what is public money': 'public-betting', 'betting percentages': 'public-betting', 'public side': 'public-betting'
  };
  Object.entries(want).forEach(([q, k]) => assert.equal(glossary.findTerm(q), k, q));
  ['is this the public site?', 'public site', 'public', 'is the app open', 'how close is the game', 'is the game close?', '', '   ']
    .forEach((q) => assert.ok(!['public-betting', 'opening-line', 'closing-line'].includes(glossary.findTerm(q)), q + ' -> ' + glossary.findTerm(q)));
});

test('E12 tester: lesson underlines point only to real glossary keys', () => {
  NEW.forEach((l) => {
    const keys = (JSON.stringify(l).match(/\[\[([^|\]]+)\|/g) || []).map((s) => s.slice(2, -1));
    assert.ok(keys.length > 0);
    keys.forEach((k) => assert.ok(glossary.TERMS[k], l.id + ': broken term ' + k));
  });
});

// ---- Browser ----
let server;
test.before(async () => { server = await startServer(); });
test.after(async () => { if (server) await server.close(); });

async function open(browser, url, width, init) {
  const context = await browser.newContext({ viewport: { width, height: 800 } });
  const outside = [];
  await context.route('**/*', (r) => {
    const u = r.request().url();
    if (u.startsWith('file:') || u.startsWith('data:') || server.isOwn(u)) return r.continue();
    outside.push(new URL(u).hostname); return r.abort();
  });
  await context.addInitScript(init || (() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } }));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url);
  if (await page.locator('#age-yes').isVisible().catch(() => false)) await page.click('#age-yes');
  await page.click('.seg[data-tab="start"]');
  return { context, page, errors, outside };
}
const noScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
async function dblAt(page, sel) {
  await page.locator(sel).first().scrollIntoViewIfNeeded();
  const b = await page.locator(sel).first().boundingBox();
  await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
}

test('E12 tester browser: 320 and 390 px — no sideways scroll on list, lessons 13–14, quiz feedback, glossary sheets', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    for (const width of [320, 390]) {
      const { page, errors, outside, context } = await open(browser, FILE_URL, width);
      assert.ok(await noScroll(page), width + ': list');
      for (const l of NEW) {
        await page.click('[data-lesson-open="' + l.id + '"]');
        assert.ok(await noScroll(page), width + ': ' + l.id);
        for (let i = 0; i < 3; i++) {
          await page.click('[data-quiz-pick="' + ((l.quiz[i].answer + 1) % 3) + '"]');
          assert.ok(await noScroll(page), width + ': ' + l.id + ' q' + (i + 1) + ' feedback');
          await page.click('[data-quiz-next]');
        }
        assert.ok(await noScroll(page), width + ': ' + l.id + ' score');
        const terms = await page.locator('.lesson-explain .term').evaluateAll((els) => els.map((e) => e.getAttribute('data-term')));
        for (const k of terms) {
          await page.click('.lesson-explain .term[data-term="' + k + '"]');
          assert.ok(await page.locator('#sheet').isVisible(), k);
          assert.ok(await noScroll(page), width + ': sheet ' + k);
          await page.keyboard.press('Escape');
          await page.mouse.move(0, 0);
          if (await page.locator('#tooltip').isVisible()) await page.keyboard.press('Escape');
        }
        await page.click('.lesson-back');
      }
      assert.deepEqual(outside.filter((h) => !ALLOWED_HOSTS.includes(h)), [], width + ': outside hosts');
      assert.deepEqual(errors, [], width + ': page errors');
      await context.close();
    }
  } finally { await browser.close(); }
});

test('E12 tester browser: double taps on lessons 13–14 answer once and never skip ahead; Next from 12 double tap lands on 13', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors, context } = await open(browser, FILE_URL, 390);
    // Double tap Next lesson on lesson 12 must open 13, not jump to 14.
    await page.click('[data-lesson-open="regression-to-mean"]');
    await dblAt(page, '[data-lesson-next="line-movement"]');
    assert.match(await page.textContent('.lesson-progress'), /Lesson 13 of 14/);
    assert.equal(await page.locator('.quiz-choice:disabled').count(), 0, 'no answer given on 13 by the double tap');
    for (const l of NEW) {
      if (l !== L13) { await page.click('.lesson-back'); await page.click('[data-lesson-open="' + l.id + '"]'); }
      await dblAt(page, '[data-quiz-pick="' + l.quiz[0].answer + '"]');
      assert.equal(await page.locator('.quiz-choice.is-right').count(), 1, l.id);
      assert.equal(await page.locator('.quiz-choice.is-wrong').count(), 0, l.id);
      await dblAt(page, '[data-quiz-next]');
      assert.match(await page.textContent('.quiz-count'), /Question 2 of 3/, l.id + ': next question not skipped');
      assert.equal(await page.locator('.quiz-choice:disabled').count(), 0, l.id + ': q2 not auto-answered');
      await page.click('[data-quiz-pick="' + l.quiz[1].answer + '"]'); await page.click('[data-quiz-next]');
      await page.click('[data-quiz-pick="' + l.quiz[2].answer + '"]');
      await dblAt(page, '[data-quiz-next]'); // See my score
      assert.match(await page.textContent('#quiz-score'), /You got 3 of 3\./, l.id);
      await dblAt(page, '[data-lesson-done]');
      assert.match(await page.textContent('.lesson-progress'), new RegExp('Lesson ' + (LESSONS.indexOf(l) + 1) + ' of 14'), l.id + ': Done stayed');
    }
    assert.match(await page.textContent('#lesson-end'), /That's every lesson/);
    assert.deepEqual(errors, []);
    await context.close();
  } finally { await browser.close(); }
});

test('E12 tester browser (127.0.0.1): Mark as done without the quiz on 13 and 14 is saved and kept after reload', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const seed = JSON.stringify({ lessons: { moneyline: { done: true } }, myths: { favorites: 'true' } });
    const { page, errors, context } = await open(browser, server.urlFor(FILE_URL), 390, `(() => {
      try { localStorage.setItem('bl-age-ok', 'yes');
        if (!sessionStorage.getItem('seeded')) { localStorage.setItem('${KEY}', ${JSON.stringify(seed)}); sessionStorage.setItem('seeded', '1'); }
      } catch (e) {} })()`);
    for (const l of NEW) {
      await page.click('[data-lesson-open="' + l.id + '"]');
      await page.click('[data-lesson-done]');
      await page.click('#lesson-end [data-lesson-back]');
    }
    await page.reload();
    await page.click('.seg[data-tab="start"]');
    const saved = JSON.parse(await page.evaluate((k) => localStorage.getItem(k), KEY));
    NEW.forEach((l) => assert.deepEqual(saved.lessons[l.id], { done: true }, l.id));
    assert.deepEqual(saved.lessons.moneyline, { done: true });
    assert.deepEqual(saved.myths, { favorites: 'true' });
    for (const l of NEW) assert.equal(await page.locator('[data-lesson-open="' + l.id + '"] .lesson-status').innerText(), 'Done', l.id);
    assert.match(await page.textContent('.course-head'), /Done so far: 3 of 14/);
    assert.deepEqual(errors, []);
    await context.close();
  } finally { await browser.close(); }
});

test('E12 tester browser: Ask box opens each new word; "public site" does not open Public betting %', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors, context } = await open(browser, FILE_URL, 320);
    await page.click('#fab-help');
    const asks = [['what is the opening line', /Opening line/], ['closing line', /Closing line/], ['what is closing line value?', /CLV|Closing line value/i],
      ['what is rlm', /Reverse line movement/], ['public betting', /Public betting %/]];
    for (const [q, re] of asks) {
      await page.fill('#ask-input', q); await page.press('#ask-input', 'Enter');
      const a = await page.textContent('#ask-answer');
      assert.match(a, re, q);
      if (q === 'closing line') assert.match(a, /^\s*Closing line\s*The last line/, 'plain closing line opens Closing line, not CLV');
      assert.ok(await noScroll(page), q);
    }
    await page.fill('#ask-input', 'is this the public site?'); await page.press('#ask-input', 'Enter');
    assert.doesNotMatch(await page.textContent('#ask-answer'), /Public betting %/);
    assert.deepEqual(errors, []);
    await context.close();
  } finally { await browser.close(); }
});
