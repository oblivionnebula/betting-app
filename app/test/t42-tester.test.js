// T42 (Tess, tester): try to break "hover box opens above the word".
// Every tab's top words, lesson text, scrolled page, tall meanings right at the room/no-room line, a 700px desktop,
// words at the left/right edges, keyboard Shift+Tab back up the page, wheel scroll with the box open, moving down
// to the next line, "Tap for more" with slow and fast moves, and touch at 390 (no hover box, box below if it shows).
// Checks: box never over the top bar, never off screen, never over its own word. Served over http by test/serve.js;
// every outside request is blocked. Fixture data only. Run: node --test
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
  FILE = path.join(__dirname, '..', '.test-t42t-' + process.pid + '.html');
  fs.writeFileSync(FILE, buildHtml({ dataFile: path.join(__dirname, 'fixtures', 'app-data.json'), ufcDir: path.join(__dirname, 'fixtures', 'ufc') }));
  srv = await startServer();
  browser = await playwright.chromium.launch();
}
test.after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.close();
  if (FILE) { try { fs.unlinkSync(FILE); } catch (e) { /* gone */ } }
});

async function page(opts) {
  await setup();
  const ctx = await browser.newContext(opts);
  await ctx.route('**/*', (r) => (srv.isOwn(r.request().url()) ? r.continue() : r.abort())); // block every outside request
  await ctx.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); localStorage.setItem('fts-tip-dismissed', '1'); } catch (e) { /* none */ } });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(String(e)));
  await p.goto(srv.urlFor(FILE));
  return { ctx, p };
}
async function openLesson(p, id) {
  await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('start'); });
  await p.click('[data-lesson-open="' + (id || 'american-odds') + '"]');
}
const tipShown = (p) => p.evaluate(() => { const b = document.querySelector('#tooltip:not([hidden]) .tip-more'); return b ? b.getAttribute('data-open-term') : null; });
const rect = (loc) => loc.evaluate((e) => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height }; });
const barBottom = (p) => p.evaluate(() => Math.max(0, document.querySelector('.topbar').getBoundingClientRect().bottom));
const titleIs = async (p) => (await p.locator('#sheet-title').innerText()).trim();

// After a hover/focus on word `el`: what is wrong with the box (empty list = fine). Runs in the page.
function boxProblems(args) {
  const [sel, canHover] = args;
  const el = document.querySelector(sel);
  const out = [];
  const box = document.getElementById('tooltip');
  const key = el.getAttribute('data-term');
  if (box.hidden) return [key + ': no box'];
  const r = box.getBoundingClientRect(), w = el.getBoundingClientRect();
  const vw = document.documentElement.clientWidth, vh = window.innerHeight;
  const bar = Math.max(0, document.querySelector('.topbar').getBoundingClientRect().bottom);
  const tag = key + ' word[' + Math.round(w.top) + '-' + Math.round(w.bottom) + '] box[' + Math.round(r.left) + ',' + Math.round(r.top) + ',' + Math.round(r.right) + ',' + Math.round(r.bottom) + '] bar ' + Math.round(bar);
  if (r.top < bar - 0.5) out.push(tag + ': covers the top bar');
  if (r.left < -0.5 || r.right > vw + 0.5) out.push(tag + ': off screen left/right');
  if (r.bottom > vh + 0.5) out.push(tag + ': off screen bottom');
  if (!(r.bottom <= w.top + 0.5 || r.top >= w.bottom - 0.5)) out.push(tag + ': covers its own word');
  const roomAbove = w.top - 6 - r.height >= bar;
  if (canHover && roomAbove && !(r.bottom <= w.top + 0.5)) out.push(tag + ': room above but opened below');
  if (canHover && roomAbove && Math.abs(w.top - r.bottom - 6) > 1) out.push(tag + ': gap above is not 6px');
  if (!roomAbove && Math.abs(r.top - w.bottom - 6) > 1) out.push(tag + ': no room above but not 6px below');
  return out;
}

// Real-mouse sweep over the first `max` underlined words visible in the window right now.
async function sweep(p, label, max) {
  const n = await p.evaluate(() => {
    document.querySelectorAll('[data-t42s]').forEach((e) => e.removeAttribute('data-t42s'));
    const bar = Math.max(0, document.querySelector('.topbar').getBoundingClientRect().bottom);
    let i = 0;
    for (const e of document.querySelectorAll('.term')) {
      if (!e.offsetParent) continue;
      const r = e.getBoundingClientRect();
      if (r.top >= bar && r.bottom <= window.innerHeight - 70 && r.width > 0) e.setAttribute('data-t42s', String(i++));
    }
    return i;
  });
  const out = [];
  for (let i = 0; i < Math.min(n, max); i++) {
    const sel = '[data-t42s="' + i + '"]';
    // Leave everything first so the next word is a fresh hover.
    await p.mouse.move(2, 400);
    await p.waitForTimeout(280);
    const w = await rect(p.locator(sel));
    await p.mouse.move(w.left + 2, w.y, { steps: 2 });
    const shown = await tipShown(p);
    const key = await p.locator(sel).getAttribute('data-term');
    if (shown !== key) { out.push(label + ' ' + key + ': hover showed ' + shown); continue; }
    for (const s of await p.evaluate(boxProblems, [sel, true])) out.push(label + ' ' + s);
  }
  return { n, out };
}

const SCREENS = [
  ['learn/start', () => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('start'); }],
  ['learn/games', () => window.BL.ui.selectTab('games')],
  ['learn/props', () => window.BL.ui.selectTab('props')],
  ['calculators', () => window.BL.ui.selectTab('calculators')],
  ['glossary', () => window.BL.ui.selectTab('glossary')],
  ['progress/results', () => window.BL.ui.selectTab('results')],
  ['progress/backtest', () => window.BL.ui.selectTab('backtest')],
  ['progress/tickets', () => window.BL.ui.selectTab('tickets')],
  ['ourslip', () => window.BL.ui.selectTab('ourslip')],
  ['ufc', () => window.BL.ui.selectTab('ufc')],
];

for (const [vw, vh] of [[1280, 800], [700, 800], [700, 420]]) {
  test('T42 tester: top words on every tab, at the top and scrolled (' + vw + 'x' + vh + ' mouse)', { skip, timeout: 300000 }, async () => {
    const { ctx, p } = await page({ viewport: { width: vw, height: vh } });
    const problems = [];
    let total = 0;
    for (const [label, go] of SCREENS) {
      await p.evaluate(go);
      await p.evaluate(() => window.scrollTo(0, 0));
      let r = await sweep(p, label + '@top', 8); total += Math.min(r.n, 8); problems.push(...r.out);
      // Scroll a little and a lot: words end up right under the bar.
      for (const dy of [137, 403]) {
        await p.mouse.move(2, 400);
        await p.evaluate((y) => window.scrollTo(0, y), dy);
        r = await sweep(p, label + '@' + dy, 6); total += Math.min(r.n, 6); problems.push(...r.out);
      }
    }
    assert.ok(total > 20, 'hovered a fair number of words (' + total + ')');
    assert.deepEqual(problems, []);
    assert.deepEqual(p.errors, []);

    await ctx.close();
  });
}

test('T42 tester: lesson text — every word in two lessons, centred and right under the bar (1280 mouse)', { skip, timeout: 300000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 1280, height: 800 } });
  const problems = [];
  for (const id of ['american-odds', 'break-even']) {
    const exists = await p.evaluate((i) => !!document.querySelector('[data-lesson-open="' + i + '"]'), id);
    if (!exists) continue;
    await openLesson(p, id);
    const n = await p.evaluate(() => {
      let i = 0;
      document.querySelectorAll('[data-t42l]').forEach((e) => e.removeAttribute('data-t42l'));
      for (const e of document.querySelectorAll('.term')) if (e.offsetParent) e.setAttribute('data-t42l', String(i++));
      return i;
    });
    for (let i = 0; i < n; i++) {
      const sel = '[data-t42l="' + i + '"]';
      for (const where of ['center', 'underbar']) {
        await p.mouse.move(2, 790);
        await p.waitForTimeout(280);
        await p.locator(sel).evaluate((e) => e.scrollIntoView({ block: 'center' }));
        if (where === 'underbar') {
          const bar = await barBottom(p);
          const w0 = await rect(p.locator(sel));
          await p.evaluate((dy) => window.scrollBy(0, dy), w0.top - bar - 1);
        }
        const w = await rect(p.locator(sel));
        if (w.top < (await barBottom(p)) - 0.5) continue; // page too short to scroll it there
        await p.mouse.move(w.left + 2, w.y, { steps: 2 });
        const key = await p.locator(sel).getAttribute('data-term');
        if ((await tipShown(p)) !== key) { problems.push(id + ' ' + key + ' ' + where + ': no box'); continue; }
        for (const s of await p.evaluate(boxProblems, [sel, true])) problems.push(id + ' ' + where + ' ' + s);
      }
    }
  }
  assert.deepEqual(problems, []);
  assert.deepEqual(p.errors, []);

  await ctx.close();
});

test('T42 tester: tallest meaning exactly at the room/no-room line, and the box height is the real one (1280 and 700)', { skip, timeout: 120000 }, async () => {
  for (const vw of [1280, 700]) {
    const { ctx, p } = await page({ viewport: { width: vw, height: 800 } });
    await p.evaluate(() => window.BL.ui.selectTab('glossary'));
    // The visible word with the longest short meaning.
    const ok = await p.evaluate(() => {
      const T = window.BL.glossary.TERMS;
      let best = null;
      for (const e of document.querySelectorAll('.term')) {
        if (!e.offsetParent) continue;
        const t = T[e.getAttribute('data-term')];
        if (t && (!best || t.short.length > T[best.getAttribute('data-term')].short.length)) best = e;
      }
      if (best) best.setAttribute('data-t42tall', '1');
      return !!best;
    });
    if (!ok) { await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('start'); }); await openLesson(p); await p.locator('.term:visible').first().evaluate((e) => e.setAttribute('data-t42tall', '1')); }
    const W = p.locator('[data-t42tall]');
    await W.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    let w = await rect(W);
    await p.mouse.move(w.left + 2, w.y, { steps: 2 });
    const h = await p.locator('#tooltip').evaluate((b) => b.getBoundingClientRect().height);
    assert.ok(h > 60, 'tall box (' + h + 'px)');
    for (const [slack, wantAbove] of [[2, true], [0, true], [-2, false], [-h / 2, false]]) {
      await p.mouse.move(2, 790);
      await p.waitForTimeout(280);
      await W.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      const bar = await barBottom(p);
      w = await rect(W);
      // want: word.top - 6 - h - bar == slack
      await p.evaluate((dy) => window.scrollBy(0, dy), w.top - 6 - h - bar - slack);
      w = await rect(W);
      await p.mouse.move(w.left + 2, w.y, { steps: 2 });
      assert.equal(await tipShown(p), await W.getAttribute('data-term'));
      const b = await rect(p.locator('#tooltip'));
      assert.ok(Math.abs(b.h - h) < 1, 'same height wherever it opens');
      if (wantAbove) assert.ok(b.bottom <= w.top + 0.5 && b.top >= bar - 0.5, vw + ' slack ' + slack + ': above, under the bar ' + JSON.stringify({ b, w, bar }));
      else assert.ok(b.top >= w.bottom - 0.5 && b.top >= bar - 0.5, vw + ' slack ' + slack + ': below ' + JSON.stringify({ b, w, bar }));
    }
    assert.deepEqual(p.errors, []);

    await ctx.close();
  }
});

test('T42 tester: words at the left and right edges keep the box inside the window (700 and 1280 mouse)', { skip, timeout: 120000 }, async () => {
  for (const vw of [700, 1280]) {
    const { ctx, p } = await page({ viewport: { width: vw, height: 800 } });
    await p.evaluate(() => window.BL.ui.selectTab('calculators'));
    // Pin a real word to the far right, then far left of the window.
    for (const side of ['right', 'left']) {
      const sel = await p.evaluate((s) => {
        const e = Array.from(document.querySelectorAll('.term')).filter((x) => x.offsetParent)[0];
        e.scrollIntoView({ block: 'center' });
        e.setAttribute('data-t42e', s);
        e.style.position = 'fixed'; e.style.top = '400px';
        if (s === 'right') { e.style.right = '0px'; e.style.left = 'auto'; } else { e.style.left = '0px'; e.style.right = 'auto'; }
        return '[data-t42e="' + s + '"]';
      }, side);
      await p.mouse.move(vw / 2, 790);
      await p.waitForTimeout(280);
      const w = await rect(p.locator(sel));
      await p.mouse.move(w.x, w.y, { steps: 2 });
      assert.deepEqual(await p.evaluate(boxProblems, [sel, true]), [], vw + ' ' + side);
      await p.evaluate((s) => { const e = document.querySelector(s); e.removeAttribute('style'); e.removeAttribute('data-t42e'); }, sel);
    }
    assert.deepEqual(p.errors, []);
    await ctx.close();
  }
});

test('T42 tester: in lesson bullets, move straight down to the next line and click once; slow and fast "Tap for more" (700 mouse)', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 700, height: 800 } });
  await openLesson(p);
  const found = await p.evaluate(() => {
    const terms = Array.from(document.querySelectorAll('.term')).filter((e) => e.offsetParent);
    for (const a of terms) {
      const ra = a.getBoundingClientRect();
      for (const b of terms) {
        if (b.getAttribute('data-term') === a.getAttribute('data-term')) continue;
        const rb = b.getBoundingClientRect();
        if (rb.top >= ra.bottom - 1 && rb.top - ra.bottom < 2 * ra.height && rb.left < ra.right + 40 && rb.right > ra.left - 40) {
          a.setAttribute('data-t42n', 'a'); b.setAttribute('data-t42n', 'b'); return true;
        }
      }
    }
    return false;
  });
  assert.ok(found, 'found two stacked words in the lesson');
  const A = p.locator('[data-t42n="a"]'), B = p.locator('[data-t42n="b"]');
  const wantB = await B.evaluate((e) => window.BL.glossary.TERMS[e.getAttribute('data-term')].term);
  const wantA = await A.evaluate((e) => window.BL.glossary.TERMS[e.getAttribute('data-term')].term);
  await A.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await p.mouse.move(2, 790);
  const a = await rect(A), b = await rect(B);
  await p.mouse.move(a.x, a.y, { steps: 4 });
  assert.equal(await tipShown(p), await A.getAttribute('data-term'));
  // Straight down, then across to B, then one click (no wait for the hide delay).
  await p.mouse.move(a.x, b.y, { steps: 6 });
  await p.mouse.move(b.x, b.y, { steps: 3 });
  await p.mouse.down(); await p.mouse.up();
  assert.equal(await p.locator('#sheet-backdrop').isVisible(), true, 'first click opens a meaning');
  assert.equal(await titleIs(p), wantB);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(350);
  assert.equal(await tipShown(p), null, 'Escape: no box (T29)');
  // Slow and fast to "Tap for more".
  for (const steps of [40, 1]) {
    await p.mouse.move(2, 790);
    await p.waitForTimeout(300);
    const a2 = await rect(A);
    await p.mouse.move(a2.x, a2.y, { steps: 3 });
    const m = await rect(p.locator('#tooltip .tip-more'));
    await p.mouse.move(m.x, m.y, { steps });
    await p.waitForTimeout(300);
    assert.equal(await tipShown(p), await A.getAttribute('data-term'), 'box still open (' + steps + ' steps)');
    await p.mouse.down(); await p.mouse.up();
    assert.equal(await titleIs(p), wantA, '"Tap for more" opens A (' + steps + ' steps)');
    await p.keyboard.press('Escape');
    await p.waitForTimeout(350);
    assert.equal(await tipShown(p), null);
  }
  assert.deepEqual(p.errors, []);

  await ctx.close();
});

test('T42 tester: double-click a word, Escape, tab switch — no stuck box (1280 mouse)', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 1280, height: 800 } });
  await openLesson(p);
  const A = p.locator('.term:visible').nth(1);
  await A.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const a = await rect(A);
  await p.mouse.move(a.x, a.y, { steps: 3 });
  await p.mouse.dblclick(a.x, a.y);
  assert.equal(await p.locator('#sheet-backdrop').isVisible(), true);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(350);
  assert.equal(await tipShown(p), null, 'Escape after a double-click: no box');
  await p.mouse.move(a.x, a.y + 200, { steps: 3 });
  await p.mouse.move(a.x, a.y, { steps: 3 });
  assert.notEqual(await tipShown(p), null);
  await p.evaluate(() => window.BL.ui.selectTab('glossary'));
  assert.equal(await tipShown(p), null, 'tab switch: no box');
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

for (const width of [390, 1280]) {
  test('T42 tester: keyboard Tab down and Shift+Tab back up a lesson — box always fully on screen (' + width + ')', { skip, timeout: 180000 }, async () => {
    const { ctx, p } = await page({ viewport: { width, height: width === 390 ? 740 : 800 } });
    await openLesson(p);
    // Park the mouse on the top bar: a resting pointer that a word scrolls under rightly takes over the box (that is
    // hover, not a T42 bug), so keep it out of the way for a keyboard-only check.
    await p.mouse.move(5, 5);
    const problems = [];
    let seen = 0;
    for (const key of ['Tab', 'Shift+Tab']) {
      for (let i = 0; i < 70; i++) {
        await p.keyboard.press(key);
        const isTerm = await p.evaluate(() => { const a = document.activeElement; if (!a.matches('.term')) return false; a.setAttribute('data-t42k', '1'); return true; });
        if (!isTerm) continue;
        seen++;
        for (const s of await p.evaluate(boxProblems, ['[data-t42k]', true])) problems.push(key + ' ' + s);
        await p.evaluate(() => document.querySelector('[data-t42k]').removeAttribute('data-t42k'));
      }
    }
    assert.ok(seen > 4, 'Tab reached words (' + seen + ')');
    assert.deepEqual(problems, []);
    assert.deepEqual(p.errors, []);
    await ctx.close();
  });
}

test('T42 tester: wheel scroll down with the box open does not leave it over the top bar (1280 mouse)', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 1280, height: 800 } });
  await openLesson(p);
  const A = p.locator('.term:visible').nth(2);
  await A.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const a = await rect(A);
  await p.mouse.move(a.x, a.y, { steps: 3 });
  assert.notEqual(await tipShown(p), null);
  await p.mouse.wheel(0, 380);
  // Note (not asserted): for the 250ms hide delay right after the wheel, the box scrolls with the page and can sit
  // over the top bar. Once the delay is over it must be gone.
  await p.waitForTimeout(400); // past the 250ms hide delay
  const left = await p.evaluate(() => {
    const b = document.getElementById('tooltip'); if (b.hidden) return null;
    const r = b.getBoundingClientRect(); const bar = document.querySelector('.topbar').getBoundingClientRect().bottom;
    return r.top < bar ? 'box over the top bar: top ' + r.top + ' bar ' + bar : null;
  });
  assert.equal(left, null);
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('T42 tester: touch 390 — tap opens the meaning, no hover box; a mouse on a no-hover device still gets the box below', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 390, height: 740 }, hasTouch: true, isMobile: true });
  assert.equal(await p.evaluate(() => window.matchMedia('(hover: hover)').matches), false, 'touch device has no hover');
  await openLesson(p);
  const T = p.locator('.term:visible').nth(1);
  await T.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const want = await T.evaluate((e) => window.BL.glossary.TERMS[e.getAttribute('data-term')].term);
  await T.tap();
  assert.equal(await titleIs(p), want, 'one tap opens the meaning');
  assert.equal(await tipShown(p), null, 'no hover box');
  await p.tap('#sheet-close');
  await p.waitForTimeout(350);
  assert.equal(await tipShown(p), null, 'no box after closing');
  // Old placement on a no-hover device: when the box does show (synthetic hover), it is 6px below the word.
  await T.evaluate((e) => e.setAttribute('data-t42m', '1'));
  await T.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await T.dispatchEvent('mouseover');
  const w = await rect(T), b = await rect(p.locator('#tooltip'));
  assert.ok(Math.abs(b.top - w.bottom - 6) <= 1, 'below the word as before');
  assert.deepEqual(await p.evaluate(boxProblems, ['[data-t42m]', false]), []);
  assert.deepEqual(p.errors, []);

  await ctx.close();
});
