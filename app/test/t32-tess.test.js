// T32 (Tess): try to break the double-tap guard on Glossary search lesson rows and the "In the quiz" label fix.
// Browser checks use the frozen fixture app with every outside request blocked. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../src/library-search.js');
const glossary = require('../src/glossary.js');
const { LESSONS } = require('../src/lessons.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

const SRC = { terms: glossary.TERMS, findTerm: glossary.findTerm, lessons: LESSONS };
const find = (q) => S.search(q, SRC);
const unlabel = (x) => S.normalize(x.replace(/^In the quiz: /, '').replace(/…$/, ''));

// ---------- Unit: label-ish queries ----------

test('T32 Tess: label words never come from the label; odd queries do not throw', () => {
  for (const q of ['in the quiz', 'In the quiz:', 'quiz', 'quiz:', 'the quiz', 'in the quiz: team']) {
    assert.deepEqual(find(q).lessons, [], q + ' (no lesson text says "quiz")');
  }
  for (const q of ['', ' ', '   in   ', ':', 'in:', '[[', ']]', '|', 'x'.repeat(5000), '$', '-', '+', '.', '…']) {
    const r = find(q);
    assert.ok(Array.isArray(r.lessons) && Array.isArray(r.words), JSON.stringify(q).slice(0, 20));
  }
  // "in" / "the": every non-title, non-link snippet really contains the word once the label is removed
  // (unless the line was cut and the word sits after the cut).
  for (const q of ['in', 'the', 'in the', 'the in']) {
    const ws = S.normalize(q).split(' ');
    let n = 0;
    for (const l of find(q).lessons) {
      if (l.where === 'title' || l.where === 'link') continue;
      assert.ok(l.snippet.length <= 101 && !l.snippet.includes('[['), l.snippet);
      if (l.snippet.endsWith('…')) continue;
      n++;
      assert.ok(ws.every((w) => unlabel(l.snippet).includes(w)), q + ' / ' + l.id + ': ' + l.snippet);
    }
    assert.ok(n > 0, q + ' checked ' + n);
  }
});

// ---------- Browser ----------

let browser;
test.before(async () => { if (playwright) browser = await playwright.chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

async function openApp(width) {
  const { FILE_URL } = require('./fixture-app.js');
  const context = await browser.newContext({ viewport: { width, height: 800 } });
  await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(FILE_URL);
  if (await page.locator('#age-gate').isVisible()) await page.click('#age-yes');
  return { page, context, errors };
}
const progress = (page) => page.evaluate(() => localStorage.getItem('bl.learn.v1'));
const active = (page) => page.evaluate(() => document.activeElement && document.activeElement.id);
async function search(page, q) {
  await page.click('.tab[data-tab="glossary"]');
  await page.fill('#gloss-search', q);
}
// Centre of a row scrolled to the middle (so it is not under the fixed tab bar).
async function rowPoint(page, id) {
  const el = page.locator('[data-lib-lesson="' + id + '"]');
  await el.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const b = await el.boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

for (const width of [320, 390, 1280]) {
  test('T32 Tess at ' + width + 'px: double and triple taps on every lesson row keep focus on the title, change nothing', { skip }, async () => {
    const { page, context, errors } = await openApp(width);
    const before = await progress(page);
    let n = 0;
    for (const q of ['vig', 'in', '-150', 'odds']) {
      await search(page, q);
      const ids = await page.$$eval('#lib-lessons .lib-item', (b) => b.map((x) => x.getAttribute('data-lib-lesson')));
      for (const id of ids) {
        for (const taps of [2, 3]) {
          await search(page, q);
          const { x, y } = await rowPoint(page, id);
          await page.mouse.move(x, y);
          for (let c = 1; c <= taps; c++) { await page.mouse.down({ clickCount: c }); await page.mouse.up({ clickCount: c }); }
          const where = q + ' / ' + id + ' x' + taps;
          assert.ok(await page.locator('#screen-start').isVisible(), where);
          assert.equal(await active(page), 'lesson-title', where);
          const title = LESSONS.find((l) => l.id === id).title.replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g, '$1');
          assert.ok((await page.textContent('#lesson-title')).includes(title.slice(0, 10)), where + ' opened the right lesson');
          assert.ok(await page.locator('#sheet-backdrop').isHidden(), where + ' no word sheet');
          assert.ok(await page.locator('#tooltip').isHidden(), where + ' no tooltip');
          n++;
        }
      }
    }
    assert.ok(n > 20, 'checked ' + n);
    assert.equal(await progress(page), before, 'no progress change from double/triple taps');
    // Back to Glossary keeps the search.
    await page.click('.tab[data-tab="glossary"]');
    assert.equal(await page.inputValue('#gloss-search'), 'odds');
    assert.deepEqual(errors, []);
    await context.close();
  });
}

for (const width of [320, 390]) {
  test('T32 Tess at ' + width + 'px: a real single click right after opening is not swallowed', { skip }, async () => {
    const { page, context, errors } = await openApp(width);

    // Open with one tap, then immediately tap a glossary word in the lesson: it reacts (tooltip or sheet).
    await search(page, 'vig');
    await page.click('[data-lib-lesson="implied-vig"]');
    await page.locator('#start-body .term').first().click();
    const reacted = await page.evaluate(() => !document.getElementById('tooltip').hidden || !document.getElementById('sheet-backdrop').hidden);
    assert.ok(reacted, 'word tap right after opening did something');
    await page.keyboard.press('Escape');

    // Open with one tap, then immediately answer the first quiz question: the answer is recorded.
    await search(page, 'vig');
    await page.click('[data-lib-lesson="implied-vig"]');
    await page.click('[data-quiz-pick="0"]');
    assert.equal(await page.locator('[data-quiz-pick][disabled]').count() > 0, true, 'quiz answer taken');

    // Open with one tap, then immediately Mark as done: progress records it.
    await search(page, 'vig');
    await page.click('[data-lib-lesson="parlays"]');
    const before = await progress(page);
    await page.click('[data-lesson-done]');
    assert.notEqual(await progress(page), before, 'Mark as done saved');
    assert.match(await progress(page), /parlays/);

    // Keyboard Enter on a row, then a mouse tap on a tab: the tab works (the flag from Enter is not stale).
    await search(page, 'vig');
    await page.focus('[data-lib-lesson="implied-vig"]');
    await page.keyboard.press('Enter');
    assert.equal(await active(page), 'lesson-title');
    await page.click('.tab[data-tab="glossary"]');
    assert.ok(await page.locator('#gloss-search').isVisible(), 'tab tap after keyboard open works');
    assert.equal(await page.inputValue('#gloss-search'), 'vig');

    // After a swallowed double tap, the next double tap on a word still opens it normally (1st tap clears the guard).
    const { x, y } = await rowPoint(page, 'implied-vig');
    await page.mouse.dblclick(x, y);
    assert.equal(await active(page), 'lesson-title');
    await page.locator('#start-body .term').first().dblclick();
    assert.ok(await page.locator('#sheet-backdrop').isVisible(), 'double tap on a word opens its sheet as before');
    await page.keyboard.press('Escape');

    assert.deepEqual(errors, []);
    await context.close();
  });
}
