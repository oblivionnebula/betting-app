// T44 tester (Tess): tries to break the meaning box's bottom-edge placement.
// - Sweeps every visible word on several screens/scroll positions at 320x568, 390x844 (no hover) and 1280x800 (mouse
//   rules): the box never overlaps .topbar, .tabbar, an open .slip-dock or its own word, stays inside left/right, and
//   in no-hover mode a word that fits below opens exactly where it did before T44 (word bottom + 6, same left/width).
// - Slip dock open vs closed; a scroll cap never carries over (same window, taller window, same word again);
//   Escape / tab switch hide a capped box; a touchscreen laptop after a finger press still places like a phone.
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
  FILE = path.join(__dirname, '..', '.test-t44t-' + process.pid + '.html');
  fs.writeFileSync(FILE, buildHtml({ dataFile: path.join(__dirname, 'fixtures', 'app-data.json'), ufcDir: path.join(__dirname, 'fixtures', 'ufc') }));
  srv = await startServer();
  browser = await playwright.chromium.launch();
}
test.after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.close();
  if (FILE) { try { fs.unlinkSync(FILE); } catch (e) { /* gone */ } }
});

function pageHelpers() {
  window.__tess = {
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
    // Focus every visible word inside the band and check its box. Returns a list of problems (empty = fine).
    sweep(hover) {
      const out = [], b = this.band(), box = document.getElementById('tooltip');
      const vw = document.documentElement.clientWidth;
      const bars = ['.topbar', '.tabbar', '.slip-dock'].map((s) => document.querySelector(s))
        .filter((e) => e && !e.hidden && e.getBoundingClientRect().height > 0);
      const hit = (a, c) => a.left < c.right - 1 && a.right > c.left + 1 && a.top < c.bottom - 1 && a.bottom > c.top + 1;
      const words = Array.from(document.querySelectorAll('.term')).filter((e) => {
        const r = e.getBoundingClientRect();
        return r.height > 0 && r.width > 0 && r.top >= b.top && r.bottom <= b.bottom;
      });
      let n = 0;
      for (const el of words) {
        el.focus({ preventScroll: true });
        if (box.hidden) { out.push('no box for ' + el.getAttribute('data-term')); continue; }
        n++;
        const r = el.getBoundingClientRect(), x = box.getBoundingClientRect(), name = el.getAttribute('data-term') + '@' + Math.round(r.top);
        const mh = box.style.maxHeight;
        box.style.maxHeight = ''; box.style.overflowY = '';
        const full = box.getBoundingClientRect().height;
        box.style.maxHeight = mh; box.style.overflowY = mh ? 'auto' : '';
        const roomA = r.top - 6 - b.top, roomB = b.bottom - (r.bottom + 6);
        if (x.top < b.top - 1 || x.bottom > b.bottom + 1) out.push(name + ': outside band ' + [x.top, x.bottom, b.top, b.bottom].join(','));
        if (x.left < 7 || x.right > vw - 7) out.push(name + ': outside left/right');
        for (const bar of bars) if (hit(x, bar.getBoundingClientRect())) out.push(name + ': overlaps ' + bar.className);
        if (hit(x, r)) out.push(name + ': covers its word');
        const below = Math.abs(x.top - (r.bottom + 6)) <= 1, above = Math.abs(x.bottom - (r.top - 6)) <= 1;
        if (mh && !(full > roomA && full > roomB)) out.push(name + ': capped although a side fits');
        if (!hover && full <= roomB) {
          // Exactly the pre-T44 phone look: below, same width and left, no cap.
          const w = Math.min(300, vw - 16), left = Math.max(8, Math.min(r.left, vw - w - 8));
          if (!below || mh || Math.abs(x.left - left) > 1 || Math.abs(x.width - w) > 1) out.push(name + ': phone look changed');
        }
        if (!hover && full > roomB && full <= roomA && (!above || mh)) out.push(name + ': should be above, full');
        if (hover && full <= roomA && (!above || mh)) out.push(name + ': mouse should be above');
        if (hover && full > roomA && full <= roomB && (!below || mh)) out.push(name + ': mouse should be below');
        el.blur();
      }
      return { problems: out, count: n };
    },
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
const outsideFromBoxes = (p) => p.outside.filter((u) => !u.startsWith('https://site.api.espn.com/'));
const boxRect = (p) => p.evaluate(() => { const t = document.getElementById('tooltip'); if (t.hidden) return null; const r = t.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, mh: t.style.maxHeight, oy: t.style.overflowY, key: t.querySelector('.tip-more').getAttribute('data-open-term') }; });

async function sweepScreen(p, hover, label, total) {
  const maxY = await p.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  const vh = await p.evaluate(() => window.innerHeight);
  const stops = [];
  for (let y = 0; y <= Math.min(maxY, 4000); y += Math.max(120, Math.floor(vh / 2))) stops.push(y);
  for (const y of stops) {
    await p.evaluate((yy) => window.scrollTo(0, yy), y);
    const r = await p.evaluate((h) => window.__tess.sweep(h), hover);
    assert.deepEqual(r.problems, [], label + ' scrollY ' + y);
    total.n += r.count;
  }
}

// ---- Sweep: every word on several screens, no hover and mouse rules ----
for (const [width, height, hover] of [[320, 568, false], [390, 844, false], [1280, 800, true]]) {
  test('T44 tester: sweep ' + width + 'x' + height + (hover ? ' mouse' : ' no hover') + ': every word on lesson, Learn > Games and Games with slip dock', { skip, timeout: 300000 }, async () => {
    const opts = { viewport: { width, height } };
    if (!hover) Object.assign(opts, { isMobile: true, hasTouch: true });
    const { ctx, p } = await page(opts);
    const total = { n: 0 };
    await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('start'); });
    await p.click('[data-lesson-open="american-odds"]');
    await sweepScreen(p, hover, 'lesson', total);
    await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('games'); window.scrollTo(0, 0); });
    await sweepScreen(p, hover, 'games', total);
    // Slip dock open: add a leg (no sheet), then sweep again.
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.locator('.game-card[data-game="2026_12_DEN_PIT"]').getByLabel('Add PIT +4.5 to slip').click();
    await p.waitForTimeout(3700); // let the toast go so the dock is its settled size
    assert.equal(await p.evaluate(() => !document.getElementById('slip-dock').hidden && document.getElementById('slip-dock').getBoundingClientRect().height > 0), true, 'dock is open');
    await sweepScreen(p, hover, 'games + dock', total);
    assert.ok(total.n > 50, 'checked a real number of words (' + total.n + ')');
    assert.deepEqual(p.errors, []);
    assert.deepEqual(outsideFromBoxes(p), [], 'no outside requests');
    await ctx.close();
  });
}

// ---- Slip dock: a word that fits above the tab bar but not above the dock opens above; dock closed -> below ----
test('T44 tester: 390x844 no hover: slip dock open sends the box above; same word with the dock closed opens below', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('games'); window.scrollTo(0, 0); });
  await p.locator('.game-card[data-game="2026_12_DEN_PIT"]').getByLabel('Add PIT +4.5 to slip').click();
  await p.waitForTimeout(3700);
  let found = null;
  for (let i = 0; i < 80 && !found; i++) {
    found = await p.evaluate(() => {
      const box = document.getElementById('tooltip'), b = window.__tess.band();
      const dock = document.getElementById('slip-dock'), tab = document.querySelector('.tabbar').getBoundingClientRect().top;
      for (const el of document.querySelectorAll('.term')) {
        const r = el.getBoundingClientRect();
        if (!(r.height > 0 && r.top >= b.top && r.bottom <= b.bottom)) continue;
        el.focus({ preventScroll: true });
        const h = box.getBoundingClientRect().height;
        el.blur();
        if (b.bottom - (r.bottom + 6) < h && tab - (r.bottom + 6) >= h && r.top - 6 - b.top >= h && dock.getBoundingClientRect().height > 0) {
          document.querySelectorAll('[data-tess]').forEach((e) => e.removeAttribute('data-tess'));
          el.setAttribute('data-tess', 'w');
          return true;
        }
      }
      window.scrollBy(0, 37);
      return null;
    });
  }
  assert.ok(found, 'a word sits where only the dock blocks the box below');
  const W = p.locator('[data-tess="w"]');
  await W.evaluate((e) => e.focus({ preventScroll: true }));
  const w1 = await W.evaluate((e) => e.getBoundingClientRect().top);
  const dockTop = await p.evaluate(() => document.getElementById('slip-dock').getBoundingClientRect().top);
  let x = await boxRect(p);
  assert.ok(Math.abs(x.bottom - (w1 - 6)) <= 1, 'dock open: box above the word');
  assert.ok(x.bottom <= dockTop, 'dock open: box not over the dock');
  assert.equal(x.mh, '');
  await W.evaluate((e) => e.blur());
  // Close the dock (slip emptied): same word, box below again.
  await p.evaluate(() => { document.getElementById('slip-dock').hidden = true; });
  await W.evaluate((e) => e.focus({ preventScroll: true }));
  const wb = await W.evaluate((e) => e.getBoundingClientRect().bottom);
  x = await boxRect(p);
  assert.ok(Math.abs(x.top - (wb + 6)) <= 1, 'dock closed: box below the word, as before');
  assert.deepEqual(p.errors, []);
  assert.deepEqual(outsideFromBoxes(p), [], 'no outside requests');
  await ctx.close();
});

// ---- Scroll cap never carries over; Escape and tab switch hide a capped box ----
for (const [width, hover] of [[1280, true], [390, false]]) {
  test('T44 tester: ' + width + ' ' + (hover ? 'mouse' : 'no hover') + ': capped box A, then B in the same short window, A again in a tall window, Escape and tab switch', { skip, timeout: 120000 }, async () => {
    const opts = { viewport: { width, height: 260 } };
    if (!hover) Object.assign(opts, { isMobile: true, hasTouch: true });
    const { ctx, p } = await page(opts);
    await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('start'); });
    await p.click('[data-lesson-open="american-odds"]');
    // A: the longest meaning, centred in the band. B: the shortest meaning on the lesson.
    await p.evaluate(() => {
      const len = (e) => window.BL.glossary.TERMS[e.getAttribute('data-term')].short.length;
      const all = Array.from(document.querySelectorAll('.term')).filter((e) => e.getBoundingClientRect().height > 0);
      all.sort((x, y) => len(y) - len(x));
      all[0].setAttribute('data-tess', 'a');
      all.find((e) => len(e) < 60 && e.getAttribute('data-term') !== all[0].getAttribute('data-term')).setAttribute('data-tess', 'b');
      const el = all[0], b = window.__tess.band(), r = el.getBoundingClientRect();
      window.scrollBy(0, (r.top + r.bottom) / 2 - (b.top + b.bottom) / 2);
    });
    const A = p.locator('[data-tess="a"]'), B = p.locator('[data-tess="b"]');
    const focus = (L) => L.evaluate((e) => e.focus({ preventScroll: true }));
    // Double open (like a double click): same result both times, still capped and inside.
    await focus(A); const a1 = await boxRect(p);
    await A.evaluate((e) => { e.blur(); e.focus({ preventScroll: true }); });
    const a2 = await boxRect(p);
    assert.notEqual(a1.mh, '', 'A is capped');
    assert.equal(a1.oy, 'auto');
    assert.deepEqual(a2, a1, 'opening A twice gives the same box');
    // Escape hides it.
    await p.keyboard.press('Escape');
    await p.waitForTimeout(300);
    assert.equal(await boxRect(p), null, 'Escape hides the capped box');
    // B in the same short window, placed where it fits: no leftover cap.
    await focus(A);
    await p.evaluate(() => {
      const b = window.__tess.band(), el = document.querySelector('[data-tess="b"]'), r = el.getBoundingClientRect();
      window.scrollBy(0, r.top - b.top - 2);
    });
    await focus(B);
    const bb = await boxRect(p);
    const fit = await p.evaluate(() => { const t = document.getElementById('tooltip'); return t.scrollHeight <= t.clientHeight; });
    if (bb.mh === '') assert.ok(fit, 'B shows in full');
    else assert.ok(await p.evaluate(() => { const t = document.getElementById('tooltip'); const h = t.style.maxHeight; t.style.maxHeight = ''; const full = t.getBoundingClientRect().height; t.style.maxHeight = h; const b = window.__tess.band(); const r = document.querySelector('[data-tess="b"]').getBoundingClientRect(); return full > r.top - 6 - b.top && full > b.bottom - r.bottom - 6; }), 'B capped only if B itself fits neither side');
    // Tab switch hides a capped box (T29). Put A back in the middle of the band first.
    await p.evaluate(() => {
      const el = document.querySelector('[data-tess="a"]'), b = window.__tess.band(), r = el.getBoundingClientRect();
      window.scrollBy(0, (r.top + r.bottom) / 2 - (b.top + b.bottom) / 2);
    });
    await focus(A);
    assert.notEqual((await boxRect(p)).mh, '');
    await p.evaluate(() => window.BL.ui.selectTab('glossary'));
    assert.equal(await boxRect(p), null, 'tab switch hides the box');
    await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('start'); });
    if (await p.locator('[data-lesson-open="american-odds"]').isVisible()) await p.click('[data-lesson-open="american-odds"]');
    // A again in a tall window: no leftover cap.
    await p.setViewportSize({ width, height: 900 });
    await p.evaluate(() => {
      const len = (e) => window.BL.glossary.TERMS[e.getAttribute('data-term')].short.length;
      const all = Array.from(document.querySelectorAll('.term')).filter((e) => e.getBoundingClientRect().height > 0);
      all.sort((x, y) => len(y) - len(x));
      document.querySelectorAll('[data-tess]').forEach((e) => e.removeAttribute('data-tess'));
      all[0].setAttribute('data-tess', 'a');
      all[0].scrollIntoView({ block: 'center' });
      if (document.activeElement) document.activeElement.blur(); // A may still hold focus from before the tab switch
    });
    await focus(A);
    const a3 = await boxRect(p);
    assert.equal(a3.mh, '', 'A in a tall window has no cap');
    assert.equal(a3.oy, '');
    assert.ok(await p.evaluate(() => { const t = document.getElementById('tooltip'); return t.scrollHeight <= t.clientHeight; }), 'A shows in full');
    const r = await p.evaluate((h) => window.__tess.sweep(h), hover);
    assert.deepEqual(r.problems, []);
    assert.deepEqual(p.errors, []);
    assert.deepEqual(outsideFromBoxes(p), [], 'no outside requests');
    await ctx.close();
  });
}

// ---- Touchscreen laptop: after a finger press, placement is phone-like; tap opens the word's meaning ----
test('T44 tester: 1280x800 touchscreen laptop: tap opens the meaning; after a finger, a word near the bottom gets a phone-style box inside the band', { skip, timeout: 120000 }, async () => {
  // Like T42's test: a desktop that reports a mouse, plus a finger press (pointerType touch) on the word.
  const { ctx, p } = await page({ viewport: { width: 1280, height: 800 } });
  assert.equal(await p.evaluate(() => window.matchMedia('(hover: hover) and (pointer: fine)').matches), true, 'laptop reports a mouse');
  await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('start'); });
  await p.click('[data-lesson-open="american-odds"]');
  // Word nearest the bottom of the band.
  await p.evaluate(() => {
    const b = window.__tess.band();
    const all = Array.from(document.querySelectorAll('.term')).filter((e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.top >= b.top && r.bottom <= b.bottom; });
    all.sort((x, y) => y.getBoundingClientRect().bottom - x.getBoundingClientRect().bottom);
    all[0].setAttribute('data-tess', 'w');
  });
  const W = p.locator('[data-tess="w"]');
  const want = await W.evaluate((e) => window.BL.glossary.TERMS[e.getAttribute('data-term')].term);
  await W.evaluate((e) => {
    e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
    e.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    e.click();
  });
  await p.waitForTimeout(100);
  assert.equal(await p.locator('#sheet-backdrop').isVisible(), true, 'tap opens the meaning sheet');
  assert.equal((await p.locator('#sheet-title').innerText()).trim(), want, 'that word');
  assert.equal(await boxRect(p), null, 'no box left over the sheet');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(350);
  // Last press was a finger: showTip uses phone rules (below, else above), all inside the band.
  const r = await p.evaluate(() => {
    const out = [];
    const b = window.__tess.band(), box = document.getElementById('tooltip');
    for (const el of document.querySelectorAll('.term')) {
      const w = el.getBoundingClientRect();
      if (!(w.height > 0 && w.top >= b.top && w.bottom <= b.bottom)) continue;
      el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, clientX: w.left + 2, clientY: w.top + 2 }));
      if (box.hidden) continue;
      const x = box.getBoundingClientRect(), h = x.height;
      if (x.top < b.top - 1 || x.bottom > b.bottom + 1) out.push('outside band ' + el.getAttribute('data-term'));
      if (!box.style.maxHeight && b.bottom - (w.bottom + 6) >= h && Math.abs(x.top - (w.bottom + 6)) > 1) out.push('not below (phone rule) ' + el.getAttribute('data-term'));
    }
    return out;
  });
  assert.deepEqual(r, []);
  assert.deepEqual(p.errors, []);
  assert.deepEqual(outsideFromBoxes(p), [], 'no outside requests');
  await ctx.close();
});
