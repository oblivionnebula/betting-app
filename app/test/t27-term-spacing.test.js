// T27 — even line spacing for underlined words in bullets (docs/specs/t27-term-spacing.md, Tester checks 1–3 and 5).
// Underlined words stay normal text height; an invisible ::after gives each one a 44×44 tap area.
// Screens: Calculators > "Same bet, two lines", UFC, and a lesson's quiz "Why" box, at 320, 390 and 1280px.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { buildHtml } = require('../build.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

const DATA_FILE = path.join(__dirname, 'fixtures', 'app-data.json');
const UFC_DIR = path.join(__dirname, 'fixtures', 'ufc');

// Line height of each visible li: its height ÷ its number of lines (lines = groups of overlapping text rects).
function lineHeights(sel) {
  return Array.from(document.querySelectorAll(sel)).filter((li) => li.offsetParent).map((li) => {
    const range = document.createRange();
    range.selectNodeContents(li);
    const rects = Array.from(range.getClientRects()).filter((x) => x.height > 0).sort((a, b) => a.top - b.top);
    const lines = [];
    rects.forEach((x) => {
      const l = lines.find((L) => x.top < L.b - 2 && x.bottom > L.t + 2);
      if (l) { l.t = Math.min(l.t, x.top); l.b = Math.max(l.b, x.bottom); } else lines.push({ t: x.top, b: x.bottom });
    });
    return { text: li.textContent.slice(0, 30), term: !!li.querySelector('.term'), lh: li.getBoundingClientRect().height / lines.length,
      want: parseFloat(getComputedStyle(li).lineHeight) };
  });
}

// Check 2 (tap area ≥44×44 via elementFromPoint at centre ±21px, or the word's edges if wider) and
// check 3 (the centre of every word's text returns that word). Points outside the viewport are skipped.
function tapAreas(sel) {
  const out = { checked: 0, missed: [], covered: [] };
  Array.from(document.querySelectorAll(sel)).filter((e) => e.offsetParent).forEach((e) => {
    e.scrollIntoView({ block: 'center' });
    const r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const name = e.textContent.trim().slice(0, 20);
    const at = (x, y) => document.elementFromPoint(x, y);
    const c = at(cx, cy);
    if (!c || !e.contains(c)) out.covered.push(name + ' -> ' + (c ? c.textContent.trim().slice(0, 20) || c.tagName : 'none'));
    const dx = Math.max(21, r.width / 2 - 1), dy = Math.max(21, r.height / 2 - 1);
    [[0, -dy], [0, dy], [-dx, 0], [dx, 0]].forEach(([x, y]) => {
      const px = cx + x, py = cy + y;
      if (px < 0 || py < 0 || px >= innerWidth || py >= innerHeight) return;
      const hit = at(px, py);
      // A neighbour word's own visible text may win the overlap (that's check 3); anything else is a miss.
      const other = hit && hit.closest('.term, .vocab-term');
      if (other && other !== e) { const o = other.getBoundingClientRect(); if (px >= o.left && px <= o.right && py >= o.top && py <= o.bottom) return; }
      if (!hit || !e.contains(hit)) out.missed.push(name + ' @' + x + ',' + y + ' -> ' + (hit ? hit.className || hit.tagName : 'none'));
    });
    out.checked++;
  });
  return out;
}

// Opens a screen; returns the bullets to measure and the words to tap. Lessons have no .learn bullets with words,
// so the lesson check uses its own bullet lists (explain + example), which hold the lesson's underlined words.
async function openScreen(page, which) {
  if (which === 'calc' || which === 'ufc') {
    await page.click('#menu-btn');
    await page.click('[data-menu-go="' + which + '"]');
  } else {
    await page.click('.tab[data-tab="learn"]');
    await page.click('.seg[data-tab="start"]');
    await page.click('[data-lesson-open="american-odds"]');
  }
  // No hover or focus left over from the clicks (a word's tooltip would sit on top of the words).
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  if (await page.locator('#tooltip').isVisible()) await page.keyboard.press('Escape');
  if (which === 'calc') return { lis: '#lines-card .learn li', terms: '#lines-card .learn .term' };
  if (which === 'ufc') return { lis: '#ufc-body .learn li', terms: '#ufc-body .term' };
  return { lis: '.lesson-explain li, .lesson-lines li', terms: '.lesson-explain .term, .lesson-lines .term' };
}

test('T27 browser: even bullet lines, 44×44 tap areas, no covered words, keyboard still works (320/390/1280)', { skip }, async () => {
  const FILE = path.join(__dirname, '..', '.test-t27-' + process.pid + '.html');
  fs.writeFileSync(FILE, buildHtml({ dataFile: DATA_FILE, ufcDir: UFC_DIR }));
  const browser = await playwright.chromium.launch();
  try {
    for (const width of [320, 390, 1280]) {
      const mobile = width < 900;
      const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: mobile, isMobile: mobile });
      await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
      await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(pathToFileURL(FILE).href);

      for (const which of ['calc', 'ufc', 'lesson']) {
        const sel = await openScreen(page, which);
        const where = which + ' at ' + width;

        // Check 1: a bullet line with a word is the same height as one without (±1px).
        const rows = await page.evaluate(lineHeights, sel.lis);
        assert.ok(rows.some((r) => r.term), 'bullets with words found on ' + where);
        rows.forEach((r) => assert.ok(Math.abs(r.lh - r.want) <= 1, where + ': "' + r.text + '" line ' + r.lh.toFixed(1) + 'px, want ' + r.want + 'px'));
        const plainRow = rows.find((r) => !r.term), termRow = rows.find((r) => r.term);
        if (plainRow) assert.ok(Math.abs(plainRow.lh - termRow.lh) <= 1, where + ': with word ' + termRow.lh + ' vs without ' + plainRow.lh);
        if (which === 'calc') assert.ok(plainRow, 'Calculators has a bullet without a word');

        // Checks 2 and 3.
        const t = await page.evaluate(tapAreas, sel.terms);
        assert.ok(t.checked > 0, 'words found on ' + where);
        assert.deepEqual(t.missed, [], '44×44 tap area on ' + where);
        assert.deepEqual(t.covered, [], 'no word covered by a neighbour on ' + where);

        // Check 5: keyboard focus on a word shows the focus ring; Enter opens the glossary.
        const first = page.locator(sel.terms).first();
        await first.focus();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Tab'); // focus arrives by keyboard, so :focus-visible applies
        const ring = await first.evaluate((e) => { const s = getComputedStyle(e); return e === document.activeElement && s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0; });
        assert.ok(ring, 'focus ring on a word on ' + where);
        await page.keyboard.press('Enter');
        assert.equal(await page.locator('#sheet-backdrop').isVisible(), true, 'Enter opens the glossary on ' + where);
        await page.keyboard.press('Escape');
        if (await page.locator('#tooltip').isVisible()) await page.keyboard.press('Escape');

        // A tap in the invisible tap area, just outside the word's own box, opens the glossary too.
        const pt = await first.evaluate((e) => {
          e.scrollIntoView({ block: 'center' });
          const r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          const tries = [[cx, r.top - 4], [cx, r.bottom + 4], [r.left - 4, cy], [r.right + 4, cy]];
          const ok = tries.find(([x, y]) => { const h = document.elementFromPoint(x, y); return h && e.contains(h); });
          return ok ? { x: ok[0], y: ok[1] } : null;
        });
        assert.ok(pt, 'a point outside the word but inside its tap area on ' + where);
        if (mobile) await page.touchscreen.tap(pt.x, pt.y); else await page.mouse.click(pt.x, pt.y);
        assert.equal(await page.locator('#sheet-backdrop').isVisible(), true, 'tap on the tap area opens the glossary on ' + where);
        await page.keyboard.press('Escape');
      }

      // Tab order: keyboard Tab from the box's start still lands on its words (Calculators).
      await openScreen(page, 'calc');
      await page.focus('#ln-b-odds');
      let reached = false;
      for (let i = 0; i < 12 && !reached; i++) {
        await page.keyboard.press('Tab');
        reached = await page.evaluate(() => !!document.activeElement.closest('#lines-card .learn') && document.activeElement.classList.contains('term'));
      }
      assert.ok(reached, 'Tab reaches the words in "Same bet, two lines" at ' + width);

      assert.ok(await page.evaluate((w) => document.documentElement.scrollWidth <= w, width), 'fits ' + width);
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally {
    await browser.close();
    try { fs.unlinkSync(FILE); } catch (e) { /* gone */ }
  }
});

test('T27 CSS: the per-card 44px word boxes are gone; the one global tap-area rule is in', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'styles.css'), 'utf8');
  assert.doesNotMatch(css, /#lines-card \.learn \.term\s*\{/);
  assert.doesNotMatch(css, /#ufc-body \.term\s*\{/);
  assert.match(css, /\.term::after, \.vocab-term::after \{[^}]*width: max\(100%, 44px\); height: max\(100%, 44px\)/);
  assert.match(css, /\.learn li \{ line-height: 1\.6; \}/);
  assert.match(css, /\.field \.term, \.calc-results \.term \{[^}]*min-height: 44px/, 'standalone 44px rules kept');
});
