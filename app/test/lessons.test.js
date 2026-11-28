// Learn > Start here: Betting 101 (nine short lessons, no quizzes; Nebula 2026-11-28), then Expected value (E3, tests in ev.test.js).
// Lesson data shape, glossary words, lesson 1 numbers vs odds.js, Done saved per device, storage blocked, video slot.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const odds = require('../src/odds.js');
const glossary = require('../src/glossary.js');
const { LESSONS } = require('../src/lessons.js');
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

// ---- Lesson data ----
test('all ten lessons are valid data with no quizzes, and every glossary word exists', () => {
  assert.equal(LESSONS.length, 10);
  assert.equal(LESSONS[9].id, 'expected-value', 'Expected value comes after the nine');
  LESSONS.forEach((l) => {
    assert.deepEqual(V.checkLesson(l), [], l.id);
    assert.equal(l.quiz, undefined, l.id + ': no quiz');
    assert.equal(l.exercise, undefined, l.id + ': no exercise');
    if (l.id !== 'expected-value') assert.ok(V.videoOf(l), l.id + ': has a video');
    V.termsIn(l).forEach((k) => assert.ok(glossary.TERMS[k], l.id + ': unknown glossary word ' + k));
    assert.doesNotMatch(JSON.stringify(l), /<[a-z/]/i, l.id + ': lesson data has no HTML');
    assert.doesNotMatch(JSON.stringify(l), /bet this|lock|guarantee|sure thing|can't lose/i, l.id + ': education only');
  });
  assert.equal(LESSONS[9].video, null, 'Expected value has no video yet');
  assert.ok(new Set(LESSONS.map((l) => l.id)).size === LESSONS.length, 'ids are unique');
});

test('every Betting 101 lesson video and poster is a real file in app/videos (relative path, about a minute long)', () => {
  LESSONS.slice(0, 9).forEach((l, i) => {
    const n = i + 1;
    assert.deepEqual(l.video, { src: 'videos/lesson-' + n + '.mp4', poster: 'videos/lesson-' + n + '.jpg', seconds: l.video.seconds }, l.id);
    assert.ok(l.video.seconds >= 30 && l.video.seconds <= 60, l.id + ': 30-60 s');
    [l.video.src, l.video.poster].forEach((p) => {
      const file = path.join(__dirname, '..', p);
      assert.ok(fs.existsSync(file) && fs.statSync(file).size > 1000, 'missing ' + p);
    });
  });
});

test('checkLesson catches broken lesson data', () => {
  const bad = JSON.parse(JSON.stringify(L1));
  delete bad.rule; bad.example.lines = []; bad.video = { poster: 'x.jpg' };
  const e = V.checkLesson(bad).join(' ');
  assert.match(e, /one-line rule/);
  assert.match(e, /example needs a title and lines/);
  assert.match(e, /video needs a src/);
  assert.deepEqual(V.checkLesson(null), ['missing id']);
  assert.deepEqual(V.checkLesson(Object.assign({}, L1, { video: { src: 'v.mp4', poster: 'p.jpg' } })), []);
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

test('public build copies the videos folder next to dist/public/index.html; nothing is inlined', () => {
  const { buildHtml, PUBLIC_OUT } = require('../build.js');
  const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, '..', 'build.js'), '--public', '--with-prices'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  LESSONS.filter((l) => l.video).forEach((l) => assert.ok(fs.existsSync(path.join(path.dirname(PUBLIC_OUT), l.video.src)), 'copied ' + l.video.src));
  assert.doesNotMatch(buildHtml(), /data:video|base64,AAAA/, 'videos are not inlined');
});

// ---- Lesson 1 content: every number matches odds.js ----
function money(n) { return '$' + (Number.isInteger(Math.round(n * 100) / 100) ? String(Math.round(n)) : n.toFixed(2)); }

test('lesson 1 example: −110, +120, −200, +250 on $100 with the right break-even %', () => {
  assert.equal(L1.title, 'Reading American odds');
  const rows = L1.example.lines;
  [-110, 120, -200, 250].forEach((o, i) => {
    const risk = o < 0 ? -o : 100, win = odds.profit(o, risk);
    assert.equal(rows[i], odds.formatOdds(o) + ': risk ' + money(risk) + ' to win ' + money(win) + '. Break-even ' + odds.formatPct(odds.breakEven(o)) + '.');
  });
  assert.match(L1.explain[1], new RegExp('−110 means risk \\$110 to win ' + money(odds.profit(-110, 110)).replace('$', '\\$')));
  assert.match(L1.explain[2], new RegExp('\\+120 means risk \\$100 to win ' + money(odds.profit(120, 100)).replace('$', '\\$')));
});

// ---- Progress ----
test('progress: Done saved under bl.learn.v1 and restored after reload', () => {
  const st = fakeStorage();
  const p = V.createProgress(() => st);
  assert.equal(V.statusText(p.get('american-odds')), 'Not started');
  assert.equal(p.markDone('american-odds'), true);
  assert.equal(V.statusText(p.get('american-odds')), 'Done');
  assert.deepEqual(JSON.parse(st._m['bl.learn.v1']), { lessons: { 'american-odds': { done: true } } });
  const again = V.createProgress(() => st); // "reload"
  assert.equal(V.statusText(again.get('american-odds')), 'Done');
  assert.equal(V.statusText(again.get('moneyline')), 'Not started');
});

test('progress: old saves with quiz scores become plain Done; other keys kept; broken text survives', () => {
  const old = { lessons: { 'american-odds': { done: true, best: 3, total: 4 }, moneyline: { done: false, best: 0, total: 4 }, x: null }, myths: { favorites: 'false' } };
  const st = fakeStorage({ 'bl.learn.v1': JSON.stringify(old) });
  const p = V.createProgress(() => st);
  assert.deepEqual(p.get('american-odds'), { done: true });
  assert.equal(V.statusText(p.get('american-odds')), 'Done');
  assert.equal(V.statusText(p.get('moneyline')), 'Not started');
  p.markDone('props');
  const saved = JSON.parse(st._m['bl.learn.v1']);
  assert.deepEqual(saved.lessons, { 'american-odds': { done: true }, props: { done: true } }, 'scores dropped');
  assert.deepEqual(saved.myths, { favorites: 'false' });
  const broken = fakeStorage({ 'bl.learn.v1': '{not json' });
  const b = V.createProgress(() => broken);
  assert.equal(b.get('american-odds'), null);
  assert.equal(b.markDone('american-odds'), true);
});

test('storage blocked: nothing throws, Done lasts for the visit only', () => {
  const p = V.createProgress(blocked);
  assert.equal(p.get('american-odds'), null);
  assert.equal(p.markDone('american-odds'), false, 'reports it could not save');
  assert.equal(V.statusText(p.get('american-odds')), 'Done');
  assert.equal(V.createProgress(blocked).get('american-odds'), null, 'gone after reload');
});

// ---- Screens ----
test('list: all ten clickable, Not started / Done, no scores and no Coming soon', () => {
  const p = V.createProgress(() => fakeStorage({ 'bl.learn.v1': JSON.stringify({ lessons: { moneyline: { done: true, best: 3, total: 4 } } }) }));
  const h = V.listHtml(p);
  assert.equal((h.match(/class="lesson-row" data-lesson-open=/g) || []).length, 10);
  assert.equal((h.match(/>Done</g) || []).length, 1);
  assert.equal((h.match(/>Not started</g) || []).length, 9);
  assert.doesNotMatch(h, /Coming soon|\d\/\d|quiz/i);
  // Learning Center cards: lesson 1, lesson 6, lesson 7.
  assert.equal((h.match(/class="chip chip-video"><span aria-hidden="true">▶<\/span> video</g) || []).length, 9, 'video chip on the nine Betting 101 rows, not on Expected value');
  assert.deepEqual([...h.matchAll(/data-lesson-link="([^"]+)"/g)].map((m) => m[1]), ['american-odds', 'implied-vig', 'bankroll']);
  assert.match(h, /data-go-tab="calculators" data-odds="150">Try the calculator/);
});

test('lesson screen: progress, explanation, example, rule, end buttons; video slot only when set', () => {
  const l2 = LESSONS[1];
  const h = V.lessonHtml(l2, { done: false });
  assert.match(h, /Lesson <span class="num">2<\/span> of <span class="num">10<\/span>/);
  assert.match(h, /<ul class="lesson-explain">(<li>[\s\S]*?<\/li>){4}<\/ul>/);
  assert.match(h, /Example — made-up prices/);
  assert.match(h, /Rule to remember<\/p><p class="lesson-rule-text">Favorite = more likely to win, not a better bet\.<\/p>/);
  assert.match(h, /data-lesson-done>Mark as done/);
  assert.match(h, /data-lesson-next="spreads-totals">Next lesson/);
  assert.match(h, /data-lesson-back>Back to Betting 101/);
  assert.doesNotMatch(h, /quiz|Try it/i, 'no quiz');
  assert.match(h, /<div class="lesson-video"><p class="eyebrow lesson-video-label">Watch the 1-minute video<\/p><div class="lesson-video-box"><video controls playsinline preload="none" poster="videos\/lesson-2\.jpg" src="videos\/lesson-2\.mp4"/);
  ['lesson-explain', 'lesson-example', 'lesson-rule'].forEach((c) => assert.ok(h.indexOf('class="' + c) < h.indexOf('lesson-video'), 'video after ' + c));
  assert.ok(h.indexOf('lesson-video') < h.indexOf('lesson-end'), 'video before the end buttons');
  assert.doesNotMatch(V.lessonHtml(Object.assign({}, l2, { video: null }), { done: false }), /<video|lesson-video/, 'no video slot when video is null');
  // Expected value (lesson 10): EV calculator after the example, no video slot yet.
  const evh = V.lessonHtml(LESSONS[9], { done: false });
  assert.match(evh, /Lesson <span class="num">10<\/span> of <span class="num">10<\/span>/);
  assert.ok(evh.indexOf('lesson-example') < evh.indexOf('id="ev-tool"') && evh.indexOf('id="ev-tool"') < evh.indexOf('lesson-rule'), 'EV tool between example and rule');
  assert.doesNotMatch(evh, /<video|lesson-video/, 'no video for Expected value yet');
  assert.match(V.lessonHtml(LESSONS[8], { done: false }), /data-lesson-next="expected-value">Next lesson/, 'lesson 9 leads on to Expected value');
  const last = V.endHtml(LESSONS[LESSONS.length - 1], { done: true, saved: true });
  assert.doesNotMatch(last, /Next lesson|Mark as done/);
  assert.match(last, /Done\.<\/b> Saved on this device/);
  assert.match(V.endHtml(L1, { done: true, saved: false }), /lasts until you close the page/);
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

test('browser: Start here lists ten lessons; Mark as done and Next lesson save Done; survives reload', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await setup(browser, () => {
      try {
        localStorage.setItem('bl-age-ok', 'yes');
        if (!sessionStorage.getItem('seeded')) { // an old save from the quiz version, only on first load
          localStorage.setItem('bl.learn.v1', JSON.stringify({ lessons: { props: { done: true, best: 3, total: 4 } } }));
          sessionStorage.setItem('seeded', '1');
        }
      } catch (e) { /* none */ }
    });
    const segs = await page.$$eval('.seg-row[aria-label="Learn"] .seg:not([hidden])', (els) => els.map((e) => e.textContent));
    assert.equal(segs[0], 'Start here');
    await page.click('.seg[data-tab="start"]');
    assert.doesNotMatch(await page.textContent('#intro-start-list'), /with a quiz/);
    assert.equal(await page.locator('.lesson-row[data-lesson-open]').count(), 10);
    assert.equal(await page.locator('.is-soon').count(), 0);
    assert.match(await page.locator('[data-lesson-open="props"]').innerText(), /Done$/, 'old quiz save migrated');
    const row = page.locator('[data-lesson-open="american-odds"]');
    assert.match(await row.innerText(), /Reading American odds[\s\S]*2\s*min[\s\S]*Not started/);
    assert.ok((await row.boundingBox()).height >= 44);
    await row.click();
    assert.match(await page.textContent('.lesson-progress'), /Lesson 1 of 10/);
    assert.ok(await page.locator('.lesson-explain .term[data-term="minus-odds"]').isVisible(), 'glossary words underlined');
    assert.equal(await page.$eval('.lesson-explain li', (e) => getComputedStyle(e, '::marker').color), 'rgb(163, 255, 18)', 'lime bullets');
    assert.equal(await page.$eval('.lesson-rule', (e) => getComputedStyle(e).borderTopColor), 'rgb(163, 255, 18)', 'lime-bordered rule');
    // The video comes after the written lesson, with its poster, fitting the phone; a failed load hides the box.
    const vid = page.locator('.lesson-video video');
    assert.equal(await vid.getAttribute('poster'), 'videos/lesson-1.jpg');
    assert.equal(await vid.getAttribute('preload'), 'none');
    assert.ok(await page.$eval('.lesson-rule', (r) => !!(r.compareDocumentPosition(document.querySelector('.lesson-video')) & Node.DOCUMENT_POSITION_FOLLOWING)), 'video after the rule box');
    assert.equal(await page.$eval('.lesson-video-label', (e) => getComputedStyle(e).color), 'rgb(163, 255, 18)', 'lime label');
    const vb = await page.locator('.lesson-video-box').boundingBox();
    assert.ok(vb.width <= 390 && vb.height <= 844 * 0.7 + 1 && Math.abs(vb.width / vb.height - 9 / 16) < 0.02, '9:16, fits the phone: ' + JSON.stringify(vb));
    assert.ok(await page.locator('.lesson-video').isVisible());
    await page.$eval('.lesson-video video', (v) => { v.preload = 'auto'; v.src = 'videos/no-such-file.mp4'; v.load(); });
    await page.locator('.lesson-video').waitFor({ state: 'hidden' });
    await page.click('[data-lesson-done]');
    assert.match(await page.textContent('#lesson-end'), /Done\.[\s\S]*Saved on this device/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390), 'fits 390 wide');
    assert.ok(await page.locator('.rg-footer').innerText().then((t) => /1-800-GAMBLER/.test(t)), 'footer stays');
    await page.click('[data-lesson-next="moneyline"]');
    assert.match(await page.textContent('.lesson-progress'), /Lesson 2 of 10/);
    await page.click('[data-lesson-next="spreads-totals"]'); // reaching Next marks lesson 2 done
    await page.click('#lesson-end [data-lesson-back]');
    assert.match(await page.locator('[data-lesson-open="american-odds"]').innerText(), /Done$/);
    assert.match(await page.locator('[data-lesson-open="moneyline"]').innerText(), /Done$/);
    assert.match(await page.locator('[data-lesson-open="spreads-totals"]').innerText(), /Not started$/);
    assert.match(await page.evaluate(() => localStorage.getItem('bl.learn.v1')), /"moneyline":\{"done":true\}/, 'saved before reload');
    await page.reload();
    await page.click('.seg[data-tab="start"]');
    assert.match(await page.locator('[data-lesson-open="moneyline"]').innerText(), /Done$/, 'kept after reload');
    // Learning Center cards: lesson 6 and lesson 7.
    await page.click('.hero-card [data-lesson-link="implied-vig"]');
    assert.match(await page.textContent('.lesson-progress'), /Lesson 6 of 10/);
    await page.click('.lesson-back');
    await page.click('.hero-card [data-lesson-link="bankroll"]');
    assert.match(await page.textContent('.lesson-progress'), /Lesson 7 of 10/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser: with storage blocked the lessons still work and nothing crashes', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await setup(browser, () => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); });
    await page.click('#age-yes');
    await page.click('.seg[data-tab="start"]');
    await page.click('[data-lesson-open="american-odds"]');
    await page.click('[data-lesson-done]');
    assert.match(await page.textContent('#lesson-end'), /lasts until you close the page/);
    await page.click('#lesson-end [data-lesson-back]');
    assert.match(await page.locator('[data-lesson-open="american-odds"]').innerText(), /Done$/, 'kept in memory for this visit');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
