// E12 acceptance checks: Betting 101 lessons 13 (How lines move) and 14 (Reading a line move), and the 4 new
// glossary words (Opening line, Closing line, Reverse line movement, Public betting %).
// Unit checks first, then the browser: list rows, Next lesson chain 12 → 13 → 14, glossary sheets, quiz + Done saved
// in bl.learn.v1 (other keys kept), storage blocked, no outside requests, 390 px fit, footer.
// Numbers are recomputed in quiz-content.test.js. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { LESSONS, COMING_SOON } = require('../src/lessons.js');
const glossary = require('../src/glossary.js');
const render = require('../src/render.js');
const plain = require('../src/plain.js');
const teams = require('../src/teams.js');
const V = require('../src/lesson-view.js');
const BEFORE = require('./fixtures/lessons-before-e12.json'); // lessons 1–12 exactly as they were before E12
const { FILE_URL } = require('./fixture-app.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const KEY = 'bl.learn.v1';
const ALLOWED_HOSTS = ['api.open-meteo.com', 'site.api.espn.com']; // the existing allow-list (browser.test.js, T24)
const NEW = LESSONS.slice(12, 14); // E15 appended lessons 15–16 after these (parlay-lessons.test.js)
const T = glossary.TERMS;
const WORDS = ['opening-line', 'closing-line', 'reverse-line-movement', 'public-betting'];
const LESSON_TERMS = {
  'line-movement': ['opening-line', 'closing-line', 'line', 'odds', 'break-even'],
  'reading-line-moves': ['steam', 'reverse-line-movement', 'public-betting']
};

// ---- Data ----
test('E12: lessons 1–12 unchanged; 13–14 appended with no group, label, video, tool or exercise', () => {
  assert.equal(LESSONS.length, 26); // E15 added 15–16, E14a 17–18, E14b 19–20, E17a 21–22, E18a 23–24, E18b 25–26
  assert.deepEqual(JSON.parse(JSON.stringify(LESSONS.slice(0, 12))), BEFORE);
  assert.deepEqual(NEW.map((l) => l.id), ['line-movement', 'reading-line-moves']);
  assert.deepEqual(NEW.map((l) => [l.title, l.minutes]), [['How lines move (open → close)', 2], ['Reading a line move', 3]]);
  NEW.forEach((l) => {
    assert.deepEqual(V.checkLesson(l), [], l.id);
    assert.deepEqual(Object.keys(l).sort(), Object.keys(LESSONS[11]).sort(), l.id + ': same shape as lessons 11–12');
    assert.equal(l.video, null); assert.equal(l.tool, undefined); assert.equal(l.exercise, undefined);
    assert.equal(l.explain.length, 5, l.id); assert.equal(l.example.lines.length, 4, l.id); assert.equal(l.quiz.length, 3, l.id);
    assert.deepEqual(V.termsIn(l).sort(), LESSON_TERMS[l.id].slice().sort(), l.id + ': underlined words');
  });
  assert.deepEqual(COMING_SOON, []);
});

test('E12: lessons 13–14 and the 4 new words: no promise words, no real teams, no named sportsbook', () => {
  const nick = Object.values(teams.TEAMS).map((t) => t[0].split(' ').pop());
  const texts = NEW.map((l) => [l.id, JSON.stringify(l)]).concat(WORDS.map((k) => [k, JSON.stringify(T[k])]));
  texts.forEach(([k, text]) => {
    assert.doesNotMatch(text, /lock|guarantee|free money|sure thing|can't lose/i, k);
    assert.equal(plain.bannedIn(text), null, k);
    nick.forEach((n) => assert.ok(!new RegExp('\\b' + n + '\\b').test(text), k + ' mentions ' + n));
    assert.doesNotMatch(text, /betmgm|draftkings|fanduel|caesars|bet365|pointsbet|espn bet|fanatics/i, k + ': no named sportsbook');
  });
});

test('E12 glossary: 4 new words with term, aliases, short, story, screen, rule and 2+ real related words', () => {
  const want = {
    'opening-line': ['Opening line', ['closing-line', 'line', 'steam']],
    'closing-line': ['Closing line', ['opening-line', 'clv', 'line']],
    'reverse-line-movement': ['Reverse line movement (RLM)', ['steam', 'public-betting', 'opening-line']],
    'public-betting': ['Public betting %', ['reverse-line-movement', 'handle', 'steam']]
  };
  WORDS.forEach((k) => {
    const t = T[k];
    assert.ok(t, k);
    assert.equal(t.term, want[k][0]);
    assert.ok(Array.isArray(t.aliases) && t.aliases.length >= 3, k + '.aliases');
    ['short', 'story', 'screen', 'rule'].forEach((f) => assert.ok(typeof t[f] === 'string' && t[f].length > 10, k + '.' + f));
    assert.deepEqual(t.related, want[k][1]);
    t.related.forEach((r) => assert.ok(T[r] && r !== k, k + ' -> ' + r));
  });
  assert.ok(!T['opening-line'].aliases.includes('open'), 'not bare "open"');
  assert.ok(!T['public-betting'].aliases.includes('public'), 'not bare "public"');
});

test('E12 glossary: Ask box finds the new words without hijacking CLV or "public site"', () => {
  assert.equal(glossary.findTerm('what is closing line value?'), 'clv');
  assert.equal(glossary.findTerm('closing line'), 'closing-line');
  assert.equal(glossary.findTerm('what is rlm'), 'reverse-line-movement');
  assert.equal(glossary.findTerm('what are reverse line moves?'), 'reverse-line-movement');
  assert.equal(glossary.findTerm('public betting'), 'public-betting');
  assert.notEqual(glossary.findTerm('is this the public site?'), 'public-betting');
  assert.equal(glossary.findTerm('what is the opener?'), 'opening-line');
  assert.equal(glossary.findTerm('what is the line?'), 'line');
  assert.equal(glossary.findTerm('steam'), 'steam');
});

test('E12 glossary: each new sheet shows story, On this screen, rule and tappable related words', () => {
  WORDS.forEach((k) => {
    const h = render.renderHelpEntry(k);
    assert.ok(h.indexOf('The everyday story') < h.indexOf('On this screen') && h.indexOf('On this screen') < h.indexOf('class="rule"'), k);
    assert.ok(h.includes(render.esc(T[k].story)) && h.includes(render.esc(T[k].screen)) && h.includes(render.esc(T[k].rule)), k);
    T[k].related.forEach((r) => assert.match(h, new RegExp('<button type="button" class="word" data-open-term="' + r + '">'), k + ' -> ' + r));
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
  return { context, page, errors, outside };
}
async function hideTip(page) { await page.mouse.move(0, 0); if (await page.locator('#tooltip').isVisible()) await page.keyboard.press('Escape'); await page.locator('#tooltip').waitFor({ state: 'hidden' }); }
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= 390);
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test('browser: 26 rows; 13–14 read "How lines move (open → close) · 2 min" and "Reading a line move · 3 min", no chip or heading', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors, outside } = await open(browser, FILE_URL);
    const rows = page.locator('.lesson-row[data-lesson-open]');
    assert.equal(await rows.count(), 26);
    assert.deepEqual(await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-lesson-open'))), LESSONS.map((l) => l.id));
    assert.match(await page.locator('[data-lesson-open="line-movement"]').innerText(), /How lines move \(open → close\)[\s\S]*2\s*min[\s\S]*Not started$/);
    assert.match(await page.locator('[data-lesson-open="reading-line-moves"]').innerText(), /Reading a line move[\s\S]*3\s*min[\s\S]*Not started$/);
    assert.equal(await page.locator('.lesson-row .chip-video').count(), 9, 'still 9 video chips');
    for (const l of NEW) assert.equal(await page.locator('[data-lesson-open="' + l.id + '"] .chip-video').count(), 0, l.id);
    assert.doesNotMatch(await page.textContent('#main'), /Advanced/);
    assert.equal(await rows.evaluateAll((els) => new Set(els.map((e) => e.closest('ul, ol'))).size), 1, 'all rows in one list');
    assert.ok(await fits(page));
    assert.match(await page.locator('.rg-footer').innerText(), /1-800-GAMBLER/);
    assert.deepEqual(outside.filter((h) => !ALLOWED_HOSTS.includes(h)), []);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser: Next lesson goes 12 → 13 → 14 → 15 (E15); underlined words open their sheets', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors, outside } = await open(browser, FILE_URL);
    await page.click('[data-lesson-open="regression-to-mean"]');
    await page.click('[data-lesson-next="line-movement"]');
    assert.match(await page.textContent('.lesson-progress'), /Lesson 13 of 26/);
    for (const l of NEW) {
      if (l.id === 'reading-line-moves') {
        await page.click('[data-lesson-next="reading-line-moves"]');
        assert.match(await page.textContent('.lesson-progress'), /Lesson 14 of 26/);
      }
      assert.match(await page.textContent('#main'), new RegExp(reEsc(l.title)));
      for (const k of LESSON_TERMS[l.id]) {
        await page.click('.lesson-explain .term[data-term="' + k + '"]');
        const sheet = await page.locator('#sheet').innerText();
        assert.match(sheet, new RegExp(reEsc(T[k].term)), k);
        if (WORDS.includes(k)) {
          assert.match(sheet, /everyday story/i, k); assert.match(sheet, /On this screen/i, k); assert.match(sheet, /Related words/i, k);
          assert.equal(await page.locator('#sheet-body .gloss-related .word').count(), T[k].related.length, k);
        }
        await page.click('#sheet-close');
        await hideTip(page);
      }
      assert.equal(await page.locator('.lesson-video').count(), 0, 'no video');
      assert.ok(await fits(page), l.id + ' fits 390 wide');
    }
    assert.equal(await page.locator('[data-lesson-next="parlay-chances"]').count(), 1, 'E15: lesson 14 leads on to lesson 15');
    await page.click('[data-lesson-done]');
    assert.doesNotMatch(await page.textContent('#lesson-end'), /every lesson/, 'E15: end-of-course note moved to lesson 16');
    assert.match(await page.locator('.rg-footer').innerText(), /1-800-GAMBLER/);
    assert.deepEqual(outside.filter((h) => !ALLOWED_HOSTS.includes(h)), []);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser (served on 127.0.0.1): quiz 2 of 3 + Done saved for 13 and 14 and kept after reload; other lessons and myths untouched', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const before = { lessons: { moneyline: { done: true }, 'closing-line-value': { done: true, quiz: { best: 3, total: 3 } } }, myths: { favorites: 'false' } };
    const { page, errors, outside } = await open(browser, server.urlFor(FILE_URL), (seed) => {
      try {
        localStorage.setItem('bl-age-ok', 'yes');
        if (!sessionStorage.getItem('seeded')) { localStorage.setItem('bl.learn.v1', seed); sessionStorage.setItem('seeded', '1'); } // first load only
      } catch (e) { /* none */ }
    }, JSON.stringify(before));
    for (const l of NEW.slice().reverse()) { // lesson 14 first, as in acceptance check 5
      await page.click('[data-lesson-open="' + l.id + '"]');
      const picks = l.quiz.map((q, i) => (i === 0 ? (q.answer + 1) % 3 : q.answer));
      for (const p of picks) { await page.click('[data-quiz-pick="' + p + '"]'); await page.click('[data-quiz-next]'); }
      assert.match(await page.textContent('#quiz-score'), /You got 2 of 3\./, l.id);
      await page.click('[data-lesson-done]');
      await page.click('#lesson-end [data-lesson-back]');
    }
    await page.reload();
    await page.click('.seg[data-tab="start"]');
    const saved = JSON.parse(await page.evaluate((k) => localStorage.getItem(k), KEY));
    NEW.forEach((l) => assert.deepEqual(saved.lessons[l.id], { done: true, quiz: { best: 2, total: 3 } }, l.id));
    assert.deepEqual(saved.lessons.moneyline, before.lessons.moneyline);
    assert.deepEqual(saved.lessons['closing-line-value'], before.lessons['closing-line-value']);
    assert.deepEqual(saved.myths, before.myths);
    for (const l of NEW) assert.equal(await page.locator('[data-lesson-open="' + l.id + '"] .lesson-status').innerText(), 'Done · quiz 2/3', l.id);
    assert.match(await page.textContent('.course-head'), /Done so far: 4 of 26/);
    assert.deepEqual(outside.filter((h) => !ALLOWED_HOSTS.includes(h)), []);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser: with storage blocked, lessons 13 and 14 quiz and Done still work for the visit', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await open(browser, FILE_URL, () => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); });
    for (const l of NEW) {
      await page.click('[data-lesson-open="' + l.id + '"]');
      for (const q of l.quiz) { await page.click('[data-quiz-pick="' + q.answer + '"]'); await page.click('[data-quiz-next]'); }
      assert.match(await page.textContent('#lesson-quiz'), /You got 3 of 3\.[\s\S]*isn't saving/, l.id);
      await page.click('[data-lesson-done]');
      assert.match(await page.textContent('#lesson-end'), /lasts until you close the page/, l.id);
      await page.click('#lesson-end [data-lesson-back]');
      assert.equal(await page.locator('[data-lesson-open="' + l.id + '"] .lesson-status').innerText(), 'Done · quiz 3/3', l.id);
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
