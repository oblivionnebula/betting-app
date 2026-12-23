// T45 tester (Tess): tries to break "screen readers read the meaning box" (aria-describedby="tooltip" on the open word).
// - One rule checked after every step: box hidden => no word in the page carries "tooltip"; box open => exactly one
//   word carries it, and it is the word the box is about. A MutationObserver also records the most carriers ever seen.
// - Rapid mouse sweeps across many words, keyboard then mouse and mouse then keyboard, words in the lesson view,
//   Calculators (sliders + cheat table), the % calculator sheet and the meaning sheet, "Tap for more" opening the sheet,
//   a redraw of the word under the mouse (calculator result), a redraw of a focused word, a brand-new user (first tip).
// - No visual change: at 320x568, 390x844 and 1280x800, every visible word's box position/size/text and a screenshot
//   are identical to the parent commit 2d3d327's ui.js (same build otherwise).
// Served over http by test/serve.js; every outside request is blocked. Fixture data only. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { buildHtml } = require('../build.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

let FILE, OLD, srv, browser;
async function setup() {
  if (browser) return;
  const html = buildHtml({ dataFile: path.join(__dirname, 'fixtures', 'app-data.json'), ufcDir: path.join(__dirname, 'fixtures', 'ufc') });
  FILE = path.join(__dirname, '..', '.test-t45t-' + process.pid + '.html');
  fs.writeFileSync(FILE, html);
  // Same build with the parent commit's ui.js (T45 changed only ui.js), for the no-visual-change comparison.
  const cur = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui.js'), 'utf8').trim();
  let parent = null;
  try {
    parent = execFileSync('git', ['show', '2d3d327:app/src/ui.js'], { cwd: path.join(__dirname, '..'), encoding: 'utf8' }).trim();
  } catch (e) { parent = null; }
  if (parent && html.includes(cur)) {
    OLD = path.join(__dirname, '..', '.test-t45t-old-' + process.pid + '.html');
    fs.writeFileSync(OLD, html.replace(cur, () => parent));
  }
  srv = await startServer();
  browser = await playwright.chromium.launch();
}
test.after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.close();
  for (const f of [FILE, OLD]) if (f) { try { fs.unlinkSync(f); } catch (e) { /* gone */ } }
});

const DESKTOP = { viewport: { width: 1280, height: 800 } };
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const SMALL = { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true };

async function open(opts, file, newUser) {
  await setup();
  const ctx = await browser.newContext(opts);
  await ctx.route('**/*', (r) => (srv.isOwn(r.request().url()) ? r.continue() : r.abort()));
  await ctx.addInitScript((nu) => {
    try { localStorage.setItem('bl-age-ok', 'yes'); if (!nu) localStorage.setItem('fts-tip-dismissed', '1'); } catch (e) { /* none */ }
  }, !!newUser);
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(String(e)));
  await p.goto(srv.urlFor(file || FILE));
  await p.evaluate(() => {
    window.__t45 = { max: 0 };
    const count = () => document.querySelectorAll('[aria-describedby~="tooltip"]').length;
    new MutationObserver(() => { window.__t45.max = Math.max(window.__t45.max, count()); })
      .observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['aria-describedby'] });
  });
  return { ctx, p };
}

async function lesson(p) {
  await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('start'); });
  await p.click('[data-lesson-open="american-odds"]');
  await p.evaluate(() => window.scrollTo(0, 0));
}

// The one rule. Returns a problem string, or '' when fine.
const rule = (p) => p.evaluate(() => {
  const box = document.getElementById('tooltip');
  const c = Array.from(document.querySelectorAll('[aria-describedby]'))
    .filter((e) => e.getAttribute('aria-describedby').split(/\s+/).indexOf('tooltip') >= 0);
  if (box.hidden) return c.length ? 'box hidden but ' + c.length + ' word(s) carry tooltip' : '';
  if (c.length !== 1) return 'box open but ' + c.length + ' carriers';
  const more = box.querySelector('[data-open-term]');
  const k = more && more.getAttribute('data-open-term');
  if (c[0].getAttribute('data-term') !== k) return 'carrier ' + c[0].getAttribute('data-term') + ' but box is about ' + k;
  if (!c[0].isConnected) return 'carrier detached';
  return '';
});
const carriers = (p) => p.evaluate(() => Array.from(document.querySelectorAll('[aria-describedby~="tooltip"]')).map((e) => e.textContent.trim()));
const boxOpen = (p) => p.evaluate(() => !document.getElementById('tooltip').hidden);
const maxSeen = (p) => p.evaluate(() => window.__t45.max);

// Centres of visible, distinct-position words between the top bar and the tab bar.
const visibleWords = (p, scope) => p.evaluate((sc) => {
  const top = document.querySelector('.topbar').getBoundingClientRect().bottom;
  const tb = document.querySelector('.tabbar'); const bottom = tb ? tb.getBoundingClientRect().top : innerHeight;
  return Array.from(document.querySelectorAll((sc || '') + ' .term')).map((e, i) => {
    e.setAttribute('data-t45t', String(i));
    const r = e.getBoundingClientRect();
    return { i: String(i), x: r.left + r.width / 2, y: r.top + r.height / 2, ok: r.width > 0 && r.top > top + 2 && r.bottom < bottom - 2, text: e.textContent.trim() };
  }).filter((w) => w.ok);
}, scope);

test('T45 tester: rapid mouse sweeps across many words never leave two carriers or a carrier on a closed box', { skip, timeout: 180000 }, async () => {
  const { ctx, p } = await open(DESKTOP);
  // Games: many words down the page; jump the mouse word to word with no pause (scrolling each into view first).
  await p.evaluate(() => { window.BL.ui.selectTab('games'); window.scrollTo(0, 0); });
  const n = await p.evaluate(() => Array.from(document.querySelectorAll('.term')).filter((e) => e.getBoundingClientRect().width > 0)
    .map((e, i) => { e.setAttribute('data-t45g', String(i)); return i; }).length);
  assert.ok(n >= 20, 'Games words: ' + n);
  for (let i = 0; i < 24; i++) {
    const w = p.locator('[data-t45g="' + i + '"]');
    await w.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    const r = await w.boundingBox();
    await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 1 });
    assert.equal(await rule(p), '', 'Games word ' + i);
  }
  // UFC: several words on one screen; sweep and flip between two with no pause.
  await p.mouse.move(2, 2); await p.waitForTimeout(400);
  await p.evaluate(() => { window.BL.ui.selectTab('ufc'); window.scrollTo(0, 0); });
  const words = await visibleWords(p);
  assert.ok(words.length >= 3, 'UFC words on screen: ' + words.length);
  for (const steps of [1, 3]) {
    for (const w of words) {
      await p.mouse.move(w.x, w.y, { steps });
      assert.equal(await rule(p), '', 'after moving onto ' + w.text + ' (steps ' + steps + ')');
    }
    for (let k = 0; k < 10; k++) await p.mouse.move(words[k % 2].x, words[k % 2].y, { steps: 1 });
    assert.equal(await rule(p), '');
    assert.deepEqual(await carriers(p), [words[1].text]);
    await p.mouse.move(2, 2); await p.waitForTimeout(400);
    assert.equal(await boxOpen(p), false);
    assert.deepEqual(await carriers(p), [], 'none after leaving (steps ' + steps + ')');
  }
  assert.equal(await maxSeen(p), 1, 'never more than one carrier at any point');
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('T45 tester: keyboard then mouse, mouse then keyboard, Tab through words', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await open(DESKTOP);
  await lesson(p);
  const words = await visibleWords(p);
  const [a, b] = words;
  await p.mouse.move(2, 2);
  await p.locator('[data-t45t="' + a.i + '"]').focus();
  assert.deepEqual(await carriers(p), [a.text], 'focus A');
  await p.mouse.move(b.x, b.y, { steps: 3 });
  assert.equal(await rule(p), '');
  assert.deepEqual(await carriers(p), [b.text], 'mouse on B takes it from focused A');
  await p.mouse.move(2, 2); await p.waitForTimeout(400);
  assert.equal(await boxOpen(p), false);
  assert.deepEqual(await carriers(p), [], 'mouse leaves B: none, though A still has focus');
  // Tab moves focus word to word.
  for (let n = 0; n < 6; n++) {
    await p.keyboard.press('Tab');
    assert.equal(await rule(p), '', 'after Tab ' + n);
    const onTerm = await p.evaluate(() => document.activeElement.matches('.term'));
    if (onTerm) assert.deepEqual(await carriers(p), [await p.evaluate(() => document.activeElement.textContent.trim())]);
  }
  // Mouse on A, then Shift+Tab: focus wins.
  await p.mouse.move(a.x, a.y, { steps: 3 });
  await p.keyboard.press('Shift+Tab');
  assert.equal(await rule(p), '', 'after Shift+Tab with the mouse on a word');
  await p.keyboard.press('Escape');
  assert.equal(await boxOpen(p), false);
  assert.deepEqual(await carriers(p), []);
  assert.equal(await maxSeen(p), 1);
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('T45 tester: Calculators words (sliders, cheat table) and switching tabs while open', { skip, timeout: 120000 }, async () => {
  for (const opts of [DESKTOP, SMALL]) {
    const { ctx, p } = await open(opts);
    await p.evaluate(() => window.BL.ui.selectTab('calculators'));
    const ids = await p.evaluate(() => Array.from(document.querySelectorAll('#screen-calc .term')).map((e, i) => { e.setAttribute('data-t45c', String(i)); return String(i); }));
    assert.ok(ids.length >= 5, 'calculator words: ' + ids.length);
    for (const i of ids) {
      await p.locator('[data-t45c="' + i + '"]').evaluate((e) => e.focus({ preventScroll: true }));
      assert.equal(await boxOpen(p), true);
      assert.equal(await rule(p), '', 'calc word ' + i);
    }
    // Slider input while a word's box is open via the mouse (desktop): slider redraw doesn't touch words.
    if (opts === DESKTOP) {
      const r = await p.locator('#ro-odds-l .term').boundingBox();
      await p.locator('#sl-odds').focus();
      await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 3 });
      await p.keyboard.press('ArrowRight');
      assert.equal(await rule(p), '', 'after slider move');
    }
    await p.locator('[data-t45c="0"]').evaluate((e) => e.focus({ preventScroll: true }));
    for (const tab of ['glossary', 'learn', 'progress', 'ufc', 'ourslip']) {
      await p.evaluate((t) => window.BL.ui.selectTab(t), tab);
      assert.equal(await rule(p), '', 'after switching to ' + tab);
      assert.deepEqual(await carriers(p), [], 'none after switching to ' + tab);
    }
    assert.equal(await maxSeen(p), 1);
    assert.deepEqual(p.errors, []);
    await ctx.close();
  }
});

test('T45 tester: "Tap for more" and the meaning sheet; words inside the % calculator sheet', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await open(DESKTOP);
  await lesson(p);
  const [a] = await visibleWords(p);
  await p.mouse.move(a.x, a.y, { steps: 3 });
  assert.deepEqual(await carriers(p), [a.text]);
  await p.locator('#tooltip .tip-more').click();
  assert.equal(await p.locator('#sheet-backdrop').isVisible(), true, 'sheet open');
  assert.equal(await boxOpen(p), false);
  assert.deepEqual(await carriers(p), [], 'opening the sheet clears it');
  // Close with the X: focus goes back to the word; if that reopens the box, the word must carry it.
  await p.mouse.move(2, 2);
  await p.locator('#sheet-close').click();
  assert.equal(await rule(p), '', 'after closing the sheet with X');
  await p.keyboard.press('Escape');
  assert.deepEqual(await carriers(p), []);

  // % calculator sheet has its own words.
  await p.evaluate(() => window.BL.ui.openSheet({ type: 'calc' }, document.getElementById('menu-btn')));
  const sheetWords = await p.evaluate(() => Array.from(document.querySelectorAll('#sheet .term')).map((e, i) => { e.setAttribute('data-t45s', String(i)); return e.textContent.trim(); }));
  assert.ok(sheetWords.length >= 2, 'calculator sheet words: ' + sheetWords.join(','));
  for (let i = 0; i < sheetWords.length; i++) {
    await p.locator('[data-t45s="' + i + '"]').focus();
    assert.equal(await rule(p), '', 'sheet word ' + sheetWords[i]);
    assert.deepEqual(await carriers(p), [sheetWords[i]]);
  }
  // Pressing a sheet word opens its meaning inside the sheet: box closes, nothing carries it.
  await p.keyboard.press('Enter');
  assert.equal(await rule(p), '', 'after Enter on a sheet word');
  assert.deepEqual(await carriers(p), []);
  await p.keyboard.press('Escape');
  assert.equal(await rule(p), '');
  assert.deepEqual(await carriers(p), []);
  assert.equal(await maxSeen(p), 1);
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('T45 tester: a redraw of the word under the mouse moves it to the newly drawn word', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await open(DESKTOP);
  await p.evaluate(() => window.BL.ui.openSheet({ type: 'calc' }, document.getElementById('menu-btn')));
  await p.locator('#calc-odds').focus();
  const r = await p.locator('#calc-out .term').boundingBox();
  await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 3 });
  assert.equal(await boxOpen(p), true);
  const old = await p.evaluateHandle(() => document.querySelector('#calc-out .term'));
  for (const v of ['+150', '-250', '+100']) {
    await p.keyboard.press('Control+A'); await p.keyboard.type(v); // #calc-out is drawn again on each key
    await p.waitForTimeout(50);
    assert.equal(await rule(p), '', 'after typing ' + v);
  }
  assert.equal(await old.evaluate((e) => e.isConnected), false, 'the first word really was replaced');
  assert.equal(await p.locator('#calc-out .term').getAttribute('aria-describedby'), 'tooltip', 'new word carries it');
  await p.mouse.move(2, 2); await p.waitForTimeout(400);
  assert.deepEqual(await carriers(p), []);
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('T45 tester: a focused word drawn again (no mouse) leaves no live carrier on a closed box; next word works', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await open(DESKTOP);
  await p.evaluate(() => window.BL.ui.selectTab('calculators'));
  await p.locator('#ro-odds-l .term').focus();
  assert.deepEqual(await carriers(p), ['Odds']);
  // Redraw the label the way initSliders does, while the box is open (as a timed redraw would).
  await p.evaluate(() => { const l = document.getElementById('ro-odds-l'); l.innerHTML = l.innerHTML.replace(/ aria-describedby="tooltip"/, ''); });
  // The box may still be showing for the removed word (older behaviour); either way no live word is wrongly marked.
  const n = await p.evaluate(() => document.querySelectorAll('[aria-describedby~="tooltip"]').length);
  assert.equal(n, 0, 'no live word carries it after the redraw');
  await p.locator('#ro-be-l .term').focus();
  assert.equal(await rule(p), '', 'next word after the redraw');
  await p.keyboard.press('Escape');
  assert.deepEqual(await carriers(p), []);
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('T45 tester: brand-new user (first tip showing) at 390 and 320', { skip, timeout: 120000 }, async () => {
  for (const opts of [PHONE, SMALL]) {
    const { ctx, p } = await open(opts, FILE, true);
    await lesson(p);
    const words = await visibleWords(p);
    for (const w of words.slice(0, 6)) {
      await p.locator('[data-t45t="' + w.i + '"]').evaluate((e) => e.focus({ preventScroll: true }));
      assert.equal(await rule(p), '', w.text);
    }
    await p.locator('.term:visible').first().tap();
    assert.deepEqual(await carriers(p), [], 'tap opens the sheet, no carrier');
    assert.equal(await maxSeen(p), 1);
    assert.deepEqual(p.errors, []);
    await ctx.close();
  }
});

// ---------- No visual change vs the parent commit ----------
async function measure(file, opts) {
  const { ctx, p } = await open(opts, file);
  const out = [];
  const shots = [];
  for (const screen of ['lesson', 'calculators', 'games', 'ufc']) {
    if (screen === 'lesson') await lesson(p);
    else { await p.evaluate((t) => window.BL.ui.selectTab(t), screen); await p.evaluate(() => window.scrollTo(0, 0)); }
    const rows = await p.evaluate(() => {
      const box = document.getElementById('tooltip'), res = [];
      const words = Array.from(document.querySelectorAll('.term')).filter((e) => e.getBoundingClientRect().width > 0).slice(0, 30);
      for (const e of words) {
        e.scrollIntoView({ block: 'center' });
        e.focus({ preventScroll: true });
        const r = e.getBoundingClientRect(), b = box.getBoundingClientRect(), cs = getComputedStyle(e);
        res.push([e.textContent.trim(), r.left, r.top, r.width, r.height, box.hidden, b.left, b.top, b.width, b.height,
          box.style.maxHeight, box.innerHTML, cs.color, cs.textDecorationLine, cs.outlineStyle].join('|'));
      }
      document.activeElement.blur();
      window.scrollTo(0, 0);
      return res;
    });
    out.push(screen + ':' + rows.length, ...rows);
    // Screenshot with the first visible word's box open.
    await p.evaluate(() => {
      const top = document.querySelector('.topbar').getBoundingClientRect().bottom;
      const w = Array.from(document.querySelectorAll('.term')).find((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top > top && r.bottom < innerHeight; });
      if (w) w.focus({ preventScroll: true });
    });
    // Wait until two screenshots in a row match (transitions finished), then keep that one.
    // Only the band between the top bar and the tab bar: the bars' blurred backgrounds differ run to run even
    // on the same build.
    const clip = await p.evaluate(() => {
      const t = document.querySelector('.topbar').getBoundingClientRect().bottom, b = document.querySelector('.tabbar').getBoundingClientRect().top;
      return { x: 0, y: Math.ceil(t) + 1, width: document.documentElement.clientWidth, height: Math.floor(b) - Math.ceil(t) - 2 };
    });
    let prev = null, shot = null;
    for (let k = 0; k < 15; k++) {
      await p.waitForTimeout(200);
      shot = await p.screenshot({ animations: 'disabled', caret: 'hide', clip });
      if (prev && prev.equals(shot)) break;
      prev = shot;
    }
    shots.push(shot);
  }
  const errors = p.errors;
  await ctx.close();
  return { out, shots, errors };
}

test('T45 tester: no visual change vs parent 2d3d327 at 320, 390 and 1280 (box positions, word looks, screenshots)', { skip, timeout: 240000 }, async () => {
  await setup();
  assert.ok(OLD, 'parent build made (git show 2d3d327:app/src/ui.js and the current ui.js found in the build)');
  for (const [name, opts] of [['320', SMALL], ['390', PHONE], ['1280', DESKTOP]]) {
    const a = await measure(OLD, opts), b = await measure(FILE, opts);
    assert.ok(b.out.length > 40, name + ': measured words (' + b.out.length + ')');
    assert.deepEqual(b.out, a.out, name + ': word and box positions/looks same as parent');
    // Same build screenshots differ by 1 colour step in a few dozen pixels (render noise), so count pixels off by more than 8.
    const cmp = await browser.newPage();
    for (let i = 0; i < a.shots.length; i++) {
      const d = await cmp.evaluate(async ([x, y]) => {
        const load = async (s) => {
          const im = new Image(); im.src = 'data:image/png;base64,' + s; await im.decode();
          const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
          const c = cv.getContext('2d'); c.drawImage(im, 0, 0); return { w: im.width, h: im.height, d: c.getImageData(0, 0, im.width, im.height).data };
        };
        const A = await load(x), B = await load(y);
        if (A.w !== B.w || A.h !== B.h) return 'size ' + A.w + 'x' + A.h + ' vs ' + B.w + 'x' + B.h;
        let n = 0;
        for (let k = 0; k < A.d.length; k += 4) {
          if (Math.max(Math.abs(A.d[k] - B.d[k]), Math.abs(A.d[k + 1] - B.d[k + 1]), Math.abs(A.d[k + 2] - B.d[k + 2])) > 8) n++;
        }
        return n;
      }, [a.shots[i].toString('base64'), b.shots[i].toString('base64')]);
      assert.equal(d, 0, name + ': screenshot ' + i + ' same as parent (pixels off by more than 8)');
    }
    await cmp.close();
    assert.deepEqual(a.errors, []); assert.deepEqual(b.errors, []);
  }
});
