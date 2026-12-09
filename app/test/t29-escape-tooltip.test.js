// T29: at 1280px (mouse), hovering a word, opening its meaning and pressing Escape must not leave the hover box (#tooltip)
// on screen, and the box must never swallow a click meant for the word under it.
// Served over http by test/serve.js like the other T27/T30 browser tests.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { buildHtml } = require('../build.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

// In the page: find a word A whose hover box would cover the centre of another word B (but not with its "Tap for more" button).
function findPair() {
  const terms = Array.from(document.querySelectorAll('.term')).filter((e) => e.offsetParent);
  const box = document.getElementById('tooltip');
  for (let i = 0; i < terms.length; i++) {
    const a = terms[i];
    a.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    if (box.hidden) continue;
    const tr = box.getBoundingClientRect(), mr = box.querySelector('.tip-more').getBoundingClientRect();
    const inside = (r, x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    for (const b of terms) {
      if (b === a || b.getAttribute('data-term') === a.getAttribute('data-term')) continue;
      const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (inside(tr, x, y) && !inside(mr, x, y)) {
        a.setAttribute('data-t29', 'a'); b.setAttribute('data-t29', 'b');
        box.hidden = true;
        return true;
      }
    }
  }
  box.hidden = true;
  return false;
}

test('T29: Escape hides the hover box and the next word opens on the first click (1280 mouse)', { skip, timeout: 120000 }, async () => {
  const FILE = path.join(__dirname, '..', '.test-t29-' + process.pid + '.html');
  fs.writeFileSync(FILE, buildHtml({ dataFile: path.join(__dirname, 'fixtures', 'app-data.json'), ufcDir: path.join(__dirname, 'fixtures', 'ufc') }));
  const srv = await startServer();
  const browser = await playwright.chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await context.route('**/*', (r) => (srv.isOwn(r.request().url()) ? r.continue() : r.abort()));
    await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(srv.urlFor(FILE));
    await page.click('.tab[data-tab="learn"]');
    await page.click('.seg[data-tab="start"]');
    await page.click('[data-lesson-open="american-odds"]');
    await page.mouse.move(0, 0);

    assert.ok(await page.evaluate(findPair), 'found a word whose hover box covers another word');
    const A = page.locator('[data-t29="a"]'), B = page.locator('[data-t29="b"]');
    const nameOf = (loc) => loc.evaluate((e) => window.BL.glossary.TERMS[e.getAttribute('data-term')].term);
    const wantA = await nameOf(A), wantB = await nameOf(B);
    await A.scrollIntoViewIfNeeded();

    // The hover box sits on top of word B, but a point on B still belongs to B (clicks pass through the box).
    await A.hover();
    await page.locator('#tooltip').waitFor({ state: 'visible' });
    const through = await B.evaluate((b) => {
      const r = b.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const box = document.getElementById('tooltip').getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      return { covered: x >= box.left && x <= box.right && y >= box.top && y <= box.bottom, hitsB: !!h && b.contains(h) };
    });
    assert.ok(through.covered, 'the hover box covers word B (the case from the bug)');
    assert.ok(through.hitsB, 'a click on word B under the hover box reaches word B');

    // Hover A, open its meaning, press Escape: sheet closes, focus goes back to A, hover box is gone.
    await A.click();
    assert.equal(await page.locator('#sheet-backdrop').isVisible(), true, 'clicking word A opens its meaning');
    assert.equal((await page.locator('#sheet-title').innerText()).trim(), wantA, 'sheet shows word A');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#sheet-backdrop').isVisible(), false, 'Escape closes the meaning');
    await page.waitForTimeout(300); // the browser re-sends "mouse over" for the word under the pointer a moment later
    assert.equal(await page.locator('#tooltip').isVisible(), false, 'Escape leaves no hover box');
    assert.equal(await A.evaluate((e) => document.activeElement === e), true, 'focus returns to word A');

    // The very first click on word B opens B.
    const pt = await B.evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await page.mouse.click(pt.x, pt.y);
    assert.equal(await page.locator('#sheet-backdrop').isVisible(), true, 'first click on word B opens a meaning');
    assert.equal((await page.locator('#sheet-title').innerText()).trim(), wantB, 'first click on word B opens word B');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#tooltip').isVisible(), false, 'Escape again leaves no hover box');

    // "Tap for more" in the hover box still works with a mouse.
    await page.mouse.move(0, 0);
    await A.hover();
    await page.locator('#tooltip .tip-more').click();
    assert.equal((await page.locator('#sheet-title').innerText()).trim(), wantA, '"Tap for more" opens word A');
    await page.keyboard.press('Escape');

    assert.deepEqual(errors, [], 'no page errors');
    await context.close();
  } finally {
    await browser.close();
    await srv.close();
    try { fs.unlinkSync(FILE); } catch (e) { /* gone */ }
  }
});
