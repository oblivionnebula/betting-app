// T44: the meaning box (#tooltip) stays inside the free band between the sticky top bar and the fixed bottom bars
// (tab bar, slip dock). Phones / keyboard (no hover): below, else above, else the side with more room and the box
// scrolls. Mouse: above, else below, else the same fallback. Also guards the left/right edges.
// Served over http by test/serve.js; every outside request is blocked. Fixture data only. Run: node --test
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

let FILE, srv, browser;
async function setup() {
  if (browser) return;
  FILE = path.join(__dirname, '..', '.test-t44-' + process.pid + '.html');
  fs.writeFileSync(FILE, buildHtml({ dataFile: path.join(__dirname, 'fixtures', 'app-data.json'), ufcDir: path.join(__dirname, 'fixtures', 'ufc') }));
  srv = await startServer();
  browser = await playwright.chromium.launch();
}
test.after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.close();
  if (FILE) { try { fs.unlinkSync(FILE); } catch (e) { /* gone */ } }
});

// In-page helpers: the free band, visible words, the box, and marking a word for a locator.
function pageHelpers() {
  window.__t44 = {
    band() {
      const bar = document.querySelector('.topbar');
      const top = bar ? Math.max(0, bar.getBoundingClientRect().bottom) : 0;
      let bottom = document.documentElement.clientHeight;
      for (const sel of ['.tabbar', '.slip-dock']) {
        const el = document.querySelector(sel);
        if (!el || el.hidden) continue;
        const r = el.getBoundingClientRect();
        if (r.height > 0) bottom = Math.min(bottom, r.top);
      }
      return { top, bottom };
    },
    // Words that are showing and fully inside the band.
    terms() {
      const b = this.band();
      return Array.from(document.querySelectorAll('.term')).filter((e) => {
        const r = e.getBoundingClientRect();
        return r.height > 0 && r.width > 0 && r.top >= b.top && r.bottom <= b.bottom;
      });
    },
    mark(el) { document.querySelectorAll('[data-t44]').forEach((e) => e.removeAttribute('data-t44')); el.setAttribute('data-t44', 'w'); },
    // Mark the word nearest the bottom of the band (kind 'bottom') or its middle (kind 'middle') whose box meets
    // `need`: 'belowFails' (no room below but room above), 'belowFits' or 'aboveFits'. Middle words must sit in the
    // middle half of the band. Returns false when no word on screen qualifies.
    pick(kind, need) {
      const b = this.band(), mid = (b.top + b.bottom) / 2, box = document.getElementById('tooltip');
      const c = (e) => { const r = e.getBoundingClientRect(); return (r.top + r.bottom) / 2; };
      let list = this.terms();
      if (kind === 'bottom') list.sort((x, y) => y.getBoundingClientRect().bottom - x.getBoundingClientRect().bottom);
      else list = list.filter((e) => Math.abs(c(e) - mid) <= (b.bottom - b.top) / 4).sort((x, y) => Math.abs(c(x) - mid) - Math.abs(c(y) - mid));
      for (const el of list) {
        el.focus({ preventScroll: true });
        box.style.maxHeight = ''; box.style.overflowY = '';
        const r = el.getBoundingClientRect(), h = box.getBoundingClientRect().height;
        const above = r.top - 6 - b.top >= h, below = b.bottom - (r.bottom + 6) >= h;
        el.blur();
        if ((need === 'belowFails' && !below && above) || (need === 'belowFits' && below) || (need === 'aboveFits' && above)) { this.mark(el); return true; }
      }
      return false;
    },
    meaning(el) { return window.BL.glossary.TERMS[el.getAttribute('data-term')].short.length; },
  };
}

async function page(opts) {
  await setup();
  const ctx = await browser.newContext(opts);
  const outside = [];
  await ctx.route('**/*', (r) => { if (srv.isOwn(r.request().url())) return r.continue(); outside.push(r.request().url()); return r.abort(); });
  await ctx.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); localStorage.setItem('fts-tip-dismissed', '1'); } catch (e) { /* none */ } });
  await ctx.addInitScript(pageHelpers);
  const p = await ctx.newPage();
  p.errors = [];
  p.outside = outside;
  p.on('pageerror', (e) => p.errors.push(String(e)));
  await p.goto(srv.urlFor(FILE));
  return { ctx, p };
}
async function openLesson(p) {
  await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('start'); });
  await p.click('[data-lesson-open="american-odds"]');
}
// The app's own live-score check (live.js) asks ESPN on load; it is blocked here like every outside request.
// Anything else going out would come from the box, so it must be empty.
const outsideFromBoxes = (p) => p.outside.filter((u) => !u.startsWith('https://site.api.espn.com/'));
const W = (p) => p.locator('[data-t44="w"]');
const tipShown = (p) => p.evaluate(() => { const b = document.querySelector('#tooltip:not([hidden]) .tip-more'); return b ? b.getAttribute('data-open-term') : null; });
const rect = (loc) => loc.evaluate((e) => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height }; });
const band = (p) => p.evaluate(() => window.__t44.band());
const titleIs = async (p) => (await p.locator('#sheet-title').innerText()).trim();
const nameOf = (loc) => loc.evaluate((e) => window.BL.glossary.TERMS[e.getAttribute('data-term')].term);
// The box's full height without any scroll limit (to prove which case we are in).
const fullHeight = (p) => p.evaluate(() => {
  const box = document.getElementById('tooltip');
  const mh = box.style.maxHeight, oy = box.style.overflowY;
  box.style.maxHeight = ''; box.style.overflowY = '';
  const h = box.getBoundingClientRect().height;
  box.style.maxHeight = mh; box.style.overflowY = oy;
  return h;
});

// Open the marked word: a real mouse move (hover mode) or keyboard focus (non-hover mode).
async function open(p, hover) {
  if (hover) {
    await p.mouse.move(2, 2);
    await p.waitForTimeout(300); // any earlier box hides (250ms)
    const w = await rect(W(p));
    await p.mouse.move(2, w.y, { steps: 1 });
    await p.mouse.move(w.x, w.y, { steps: 5 });
  } else {
    await W(p).evaluate((e) => e.focus({ preventScroll: true }));
  }
  assert.equal(await tipShown(p), await W(p).getAttribute('data-term'), 'the box shows for the word');
}

// Box inside the band and inside left/right; returns the box rect.
async function assertInside(p, what) {
  const b = await band(p);
  const box = await rect(p.locator('#tooltip'));
  const vw = await p.evaluate(() => document.documentElement.clientWidth);
  assert.ok(box.top >= b.top - 1 && box.bottom <= b.bottom + 1, what + ': box inside the band ' + JSON.stringify([box.top, box.bottom, b]));
  assert.ok(box.left >= 7 && box.right <= vw - 7, what + ': box inside left/right ' + JSON.stringify([box.left, box.right, vw]));
  return box;
}
const maxHeight = (p) => p.evaluate(() => document.getElementById('tooltip').style.maxHeight);

// Mark a word (see __t44.pick); if none on screen qualifies, scroll down a little and look again.
async function pickWord(p, kind, need) {
  for (let i = 0; i < 40; i++) {
    if (await p.evaluate(([k, n]) => window.__t44.pick(k, n), [kind, need])) return;
    await p.evaluate(() => window.scrollBy(0, 41));
  }
  assert.fail('no ' + kind + ' word on screen whose box ' + need);
}

// Scroll the page so the marked word sits just under the top bar.
async function wordUnderTopBar(p) {
  const b = await band(p);
  const w = await rect(W(p));
  await p.evaluate((dy) => window.scrollBy(0, dy), w.top - b.top - 4);
  const w2 = await rect(W(p));
  assert.ok(w2.top >= b.top && w2.top - b.top < 20, 'word sits just under the top bar (' + w2.top + ', bar ' + b.top + ')');
}

// Not scrolled: the American odds lesson from its top. Scrolled (check 5): the lessons are too short to have words
// low on the screen once scrolled past 300px, so use the long Learn > Games page scrolled to 2000px.
async function startAt(p, scrolled) {
  if (scrolled) await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('games'); window.scrollTo(0, 2000); });
  else { await openLesson(p); await p.evaluate(() => window.scrollTo(0, 0)); }
}
async function checkScrolled(p, scrolled) {
  if (scrolled) assert.ok(await p.evaluate(() => window.scrollY) > 300, 'page is scrolled more than 300px');
}

// ---- Checks 1, 2 and 5: no hover (touch phone, keyboard) ----
for (const scrolled of [false, true]) {
  for (const [width, height] of [[320, 568], [390, 844]]) {
    const tag = width + 'x' + height + (scrolled ? ', page scrolled' : '');
    test('T44: no hover ' + tag + ': word just above the tab bar opens its box above it', { skip, timeout: 120000 }, async () => {
      const { ctx, p } = await page({ viewport: { width, height }, isMobile: true, hasTouch: true });
      await startAt(p, scrolled);
      await checkScrolled(p, scrolled);
      assert.equal(await p.evaluate(() => window.matchMedia('(hover: hover) and (pointer: fine)').matches), false, 'non-hover mode');
      // The word whose bottom is closest to the tab bar's top, where the box would not fit below.
      await pickWord(p, 'bottom', 'belowFails');
      await checkScrolled(p, scrolled);
      await open(p, false);
      const w = await rect(W(p)), b = await band(p), h = await fullHeight(p);
      assert.ok(b.bottom - (w.bottom + 6) < h, 'precondition: no room below (' + (b.bottom - w.bottom - 6) + ' < ' + h + ')');
      const box = await assertInside(p, 'bottom word');
      assert.ok(Math.abs(w.top - 6 - box.bottom) <= 1, 'box bottom = word top − 6 (' + box.bottom + ', word top ' + w.top + ')');
      assert.equal(await maxHeight(p), '', 'full box, no scroll limit');
      assert.deepEqual(p.errors, []);
      assert.deepEqual(outsideFromBoxes(p), [], 'no outside requests');
      await ctx.close();
    });

    test('T44: no hover ' + tag + ': words at the top and in the middle open their box below, as before', { skip, timeout: 120000 }, async () => {
      const { ctx, p } = await page({ viewport: { width, height }, isMobile: true, hasTouch: true });
      await startAt(p, scrolled);
      // Top: a word right under the top bar.
      await p.evaluate(() => window.__t44.mark(window.__t44.terms()[0]));
      await wordUnderTopBar(p);
      await checkScrolled(p, scrolled);
      // Middle: the word nearest the middle of the band that has room below (as phones have today).
      for (const where of ['top', 'middle']) {
        if (where === 'middle') { await pickWord(p, 'middle', 'belowFits'); await checkScrolled(p, scrolled); }
        await open(p, false);
        const w = await rect(W(p));
        const box = await assertInside(p, where + ' word');
        assert.ok(Math.abs(box.top - w.bottom - 6) <= 1, where + ': box top = word bottom + 6 (' + box.top + ', word bottom ' + w.bottom + ')');
        assert.equal(await maxHeight(p), '', where + ': no max-height');
        await p.evaluate(() => document.activeElement.blur());
      }
      assert.deepEqual(p.errors, []);
      assert.deepEqual(outsideFromBoxes(p), [], 'no outside requests');
      await ctx.close();
    });
  }
}

// ---- Checks 3 and 5: mouse at 1280x800 ----
for (const scrolled of [false, true]) {
  test('T44: mouse 1280x800' + (scrolled ? ', page scrolled' : '') + ': top word below, middle and bottom words above, all inside the band', { skip, timeout: 120000 }, async () => {
    const { ctx, p } = await page({ viewport: { width: 1280, height: 800 } });
    await startAt(p, scrolled);
    await checkScrolled(p, scrolled);
    // Pick middle and bottom words first, check them, then scroll a word under the top bar.
    for (const where of ['middle', 'bottom', 'top']) {
      if (where === 'middle' || where === 'bottom') {
        await pickWord(p, where, 'aboveFits');
      } else {
        await p.evaluate(() => window.__t44.mark(window.__t44.terms()[0]));
        await wordUnderTopBar(p);
        await checkScrolled(p, scrolled);
      }
      await open(p, true);
      const w = await rect(W(p));
      const box = await assertInside(p, where + ' word');
      if (where === 'top') assert.ok(Math.abs(box.top - w.bottom - 6) <= 1, 'top: box below the word (' + box.top + ', word bottom ' + w.bottom + ')');
      else assert.ok(Math.abs(w.top - 6 - box.bottom) <= 1, where + ': box above the word (' + box.bottom + ', word top ' + w.top + ')');
      assert.equal(await maxHeight(p), '', where + ': no max-height');
    }
    assert.deepEqual(p.errors, []);
    assert.deepEqual(outsideFromBoxes(p), [], 'no outside requests');
    await ctx.close();
  });
}

// ---- Check 4: a window so short that neither side fits ----
for (const [width, hover] of [[1280, true], [390, false]]) {
  test('T44: ' + width + 'x260 ' + (hover ? 'mouse' : 'no hover') + ': neither side fits, box scrolls inside the band and "Tap for more" works', { skip, timeout: 120000 }, async () => {
    const opts = { viewport: { width, height: 260 } };
    if (!hover) Object.assign(opts, { isMobile: true, hasTouch: true });
    const { ctx, p } = await page(opts);
    await openLesson(p);
    // The word with the longest meaning on the lesson, put in the middle of the band.
    await p.evaluate(() => {
      const H = window.__t44;
      const all = Array.from(document.querySelectorAll('.term')).filter((e) => e.getBoundingClientRect().height > 0);
      H.mark(all.sort((x, y) => H.meaning(y) - H.meaning(x))[0]);
      const el = document.querySelector('[data-t44]'), b = H.band(), r = el.getBoundingClientRect();
      window.scrollBy(0, (r.top + r.bottom) / 2 - (b.top + b.bottom) / 2);
    });
    const want = await nameOf(W(p));
    await open(p, hover);
    const w = await rect(W(p)), b = await band(p), h = await fullHeight(p);
    const roomAbove = w.top - 6 - b.top, roomBelow = b.bottom - (w.bottom + 6);
    assert.ok(h > roomAbove && h > roomBelow, 'precondition: fits neither side (h ' + h + ', above ' + roomAbove + ', below ' + roomBelow + ')');
    const box = await assertInside(p, 'short window');
    if (roomAbove > roomBelow) assert.ok(Math.abs(w.top - 6 - box.bottom) <= 1, 'box above (more room there)');
    else assert.ok(Math.abs(box.top - w.bottom - 6) <= 1, 'box below (more room there)');
    assert.ok(box.bottom <= w.top + 0.5 || box.top >= w.bottom - 0.5, 'box does not cover the word');
    assert.notEqual(await maxHeight(p), '', 'max-height is set');
    assert.equal(await p.evaluate(() => document.getElementById('tooltip').style.overscrollBehavior), 'contain', 'scrolling the box does not scroll the page behind it');
    assert.ok(await p.evaluate(() => { const t = document.getElementById('tooltip'); return t.scrollHeight > t.clientHeight; }), 'the box scrolls');
    // Scroll the box to its end and use "Tap for more".
    await p.evaluate(() => { const t = document.getElementById('tooltip'); t.scrollTop = t.scrollHeight; });
    await p.locator('#tooltip .tip-more').click();
    assert.equal(await p.locator('#sheet-backdrop').isVisible(), true, '"Tap for more" opens a meaning');
    assert.equal(await titleIs(p), want, '"Tap for more" opens that word');
    await p.keyboard.press('Escape');
    await p.waitForTimeout(350);

    // A second word with a short meaning, right under the top bar, in a window with room: full box, no limit.
    await p.setViewportSize({ width, height: 800 });
    await p.evaluate(() => {
      const H = window.__t44;
      const all = Array.from(document.querySelectorAll('.term')).filter((e) => e.getBoundingClientRect().height > 0);
      H.mark(all.sort((x, y) => H.meaning(x) - H.meaning(y))[0]);
    });
    await wordUnderTopBar(p);
    await open(p, hover);
    const w2 = await rect(W(p)), b2 = await band(p), h2 = await fullHeight(p);
    assert.ok(h2 <= b2.bottom - (w2.bottom + 6), 'precondition: second word has room below');
    await assertInside(p, 'second word');
    assert.equal(await maxHeight(p), '', 'second box has no max-height');
    assert.equal(await p.evaluate(() => document.getElementById('tooltip').style.overscrollBehavior), '', 'second box has overscroll cleared');
    assert.ok(await p.evaluate(() => { const t = document.getElementById('tooltip'); return t.scrollHeight <= t.clientHeight; }), 'second box shows in full');
    assert.deepEqual(p.errors, []);
    assert.deepEqual(outsideFromBoxes(p), [], 'no outside requests');
    await ctx.close();
  });
}

// ---- Check 6: furthest left and furthest right words stay inside the left/right edges ----
for (const [width, height, hover] of [[320, 568, false], [390, 844, false], [1280, 800, true]]) {
  test('T44: ' + width + 'px ' + (hover ? 'mouse' : 'keyboard') + ': furthest left and right words keep the box inside the edges', { skip, timeout: 120000 }, async () => {
    const opts = { viewport: { width, height } };
    if (!hover) Object.assign(opts, { isMobile: true, hasTouch: true });
    const { ctx, p } = await page(opts);
    await openLesson(p);
    for (const side of ['left', 'right']) {
      await p.evaluate((s) => {
        const H = window.__t44;
        const all = Array.from(document.querySelectorAll('.term')).filter((e) => e.getBoundingClientRect().height > 0);
        const key = (e) => (s === 'left' ? e.getBoundingClientRect().left : -e.getBoundingClientRect().right);
        H.mark(all.sort((x, y) => key(x) - key(y))[0]);
        document.querySelector('[data-t44]').scrollIntoView({ block: 'center' });
      }, side);
      if (!hover) await p.evaluate(() => document.activeElement && document.activeElement.blur());
      await open(p, hover);
      await assertInside(p, side + ' word');
    }
    assert.deepEqual(p.errors, []);
    assert.deepEqual(outsideFromBoxes(p), [], 'no outside requests');
    await ctx.close();
  });
}
