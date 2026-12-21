// T39 tester: board button aria-labels (docs/specs/e11b-game-board.md, "Buttons" and "Keyboard and screen readers").
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const C = require('../src/compare.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const { FILE_URL, DATA_FILE } = require('./fixture-app.js');
const M = '\u2212';

// Independent break-even: -X -> X/(X+100); +X -> 100/(X+100). Rounded to 1 dp.
const be = (o) => ((o < 0 ? -o / (-o + 100) : 100 / (o + 100)) * 100).toFixed(1) + '%';
const price = (o) => (o < 0 ? M + Math.abs(o) : '+' + o);
const ROWS = [
  ['g1-spread', 'RIV ' + M + '2.5', -125], ['g1-over', 'Over 44.5', -110], ['g1-under', 'Under 44.5', -110],
  ['g2-spread', 'HBR +3.5', -130], ['g2-over', 'Over 41', -105], ['g2-under', 'Under 41', -115],
  ['g3-spread', 'NGT +7', -110], ['g3-over', 'Over 47.5', -120], ['g3-under', 'Under 47.5', 100]
];
const EXPECT = Object.fromEntries(ROWS.map(([id, line, o]) => [id, line + ', price ' + price(o) + ', break-even ' + be(o)]));

test('T39 Tess: hand-computed spot values', () => {
  assert.equal(be(-125), '55.6%'); assert.equal(be(-130), '56.5%'); assert.equal(be(-105), '51.2%');
  assert.equal(be(-115), '53.5%'); assert.equal(be(-120), '54.5%'); assert.equal(be(-110), '52.4%');
  assert.equal(be(100), '50.0%');
  assert.equal(EXPECT['g3-under'], 'Under 47.5, price +100, break-even 50.0%');
  assert.equal(EXPECT['g3-spread'], 'NGT +7, price ' + M + '110, break-even 52.4%');
});

test('T39 Tess: all 9 aria-labels in HTML match independent math; clean punctuation', () => {
  const h = C.lineBoardHtml();
  const got = {};
  for (const m of h.matchAll(/<button\b[^>]*\bid="ln-pick-([^"]+)"[^>]*>/g)) {
    const al = m[0].match(/aria-label="([^"]*)"/);
    got[m[1]] = al ? al[1] : null;
  }
  assert.deepEqual(Object.keys(got), ROWS.map((r) => r[0]));
  for (const [id, label] of Object.entries(got)) {
    assert.equal(label, EXPECT[id], id);
    assert.ok(!label.includes('·') && !label.includes('&'), id + ' no dot / no entity');
    assert.doesNotMatch(label, /\s,|,\S|\s{2}|^\s|\s$|-\d|\u00a0/, id);
    assert.equal((label.match(/,/g) || []).length, 2, id);
  }
  assert.ok(!h.includes('visually-hidden'));
});

test('T39 Tess: every board button has an aria-label and starts not pressed (9 each)', () => {
  // Not exported; exercise through LINE_BOARD mutation on a copy is not possible, so just confirm the built HTML count of aria-labels.
  const h = C.lineBoardHtml();
  assert.equal((h.match(/class="ln-pick"[^>]*aria-label=/g) || []).length, 9);
  assert.equal((h.match(/aria-pressed="false"/g) || []).length, 9);
});

async function open(browser, url, width) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort())); // block every outside request
  await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
  const page = await context.newPage();
  await page.goto(url);
  const gate = await page.$('#age-yes, [data-age="yes"]');
  if (gate && await gate.isVisible()) await gate.click();
  await page.click('#menu-btn');
  await page.click('[data-menu-go="calc"]');
  await page.waitForSelector('#ln-pick-g1-spread');
  return { context, page };
}

test('T39 Tess browser: accessible names, pressed toggle, aria-live status', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { context, page } = await open(browser, FILE_URL, 390);
    const snap = await page.locator('#lines-card .ln-board').ariaSnapshot();
    for (const [id, name] of Object.entries(EXPECT)) {
      assert.equal(await page.getByRole('button', { name, exact: true }).count(), 1, id + ' via role: ' + name);
      assert.ok(snap.includes(name), id + ' in aria snapshot');
    }
    for (const n of snap.matchAll(/button "([^"]*)"/g)) assert.ok(!/·|Line A/.test(n[1]), 'no dot / tag in name: ' + n[1]);
    assert.equal(await page.getAttribute('#ln-board-status', 'aria-live'), 'polite');
    // Click, then double-click another, then keyboard.
    await page.click('#ln-pick-g3-under');
    assert.equal(await page.getAttribute('#ln-pick-g3-under', 'aria-pressed'), 'true');
    assert.equal(await page.$$eval('.ln-pick[aria-pressed="true"]', (e) => e.length), 1);
    assert.equal(await page.inputValue('#ln-a-odds'), '+100');
    assert.match(await page.textContent('#ln-board-status'), /^Line A is Under 47\.5 at \+100\./);
    await page.dblclick('#ln-pick-g2-spread');
    assert.equal(await page.getAttribute('#ln-pick-g2-spread', 'aria-pressed'), 'true');
    assert.equal(await page.getAttribute('#ln-pick-g3-under', 'aria-pressed'), 'false');
    assert.match(await page.textContent('#ln-board-status'), /^Line A is HBR \+3\.5 at −130\. HBR is Team A\./);
    await page.focus('#ln-pick-g1-over');
    await page.keyboard.press('Enter');
    assert.equal(await page.getAttribute('#ln-pick-g1-over', 'aria-pressed'), 'true');
    assert.equal(await page.getByRole('button', { name: EXPECT['g1-over'], exact: true, pressed: true }).count(), 1);
    // Hand edit clears press and resets status.
    await page.fill('#ln-a', '45');
    assert.equal(await page.$$eval('.ln-pick[aria-pressed="true"]', (e) => e.length), 0);
    assert.equal(await page.textContent('#ln-board-status'), 'Or skip this and type your own lines below.');
    await context.close();
  } finally { await browser.close(); }
});

test('T39 Tess browser: visible text and button geometry identical to 8df4b75 at 320/390/1280, no sideways scroll', { skip: skip || (!process.env.T39_OLD_APP_DIR && 'set T39_OLD_APP_DIR to an 8df4b75 checkout/app') }, async () => {
  const { buildHtml: oldBuild } = require(path.join(process.env.T39_OLD_APP_DIR, 'build.js'));
  const oldFile = path.join(process.env.T39_OLD_APP_DIR, '.t39-old.html');
  fs.writeFileSync(oldFile, oldBuild({ dataFile: DATA_FILE }));
  const browser = await playwright.chromium.launch();
  try {
    for (const w of [320, 390, 1280]) {
      const grab = async (url) => {
        const { context, page } = await open(browser, url, w);
        const r = await page.evaluate(() => ({
          text: (() => { const b = document.querySelector('#lines-card .ln-board').cloneNode(true); b.querySelectorAll('.visually-hidden').forEach((e) => e.remove()); document.body.appendChild(b); const t = b.innerText; b.remove(); return t; })(),
          rects: [...document.querySelectorAll('.ln-pick')].map((b) => { const q = b.getBoundingClientRect(); return [b.id, Math.round(q.x), Math.round(q.y), Math.round(q.width), Math.round(q.height)]; }),
          card: (() => { const c = document.getElementById('lines-card'); return c.getBoundingClientRect().height; })(),
          sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth,
          cardOverflow: [...document.querySelectorAll('#lines-card .ln-pick')].some((b) => b.scrollWidth > b.clientWidth + 1)
        }));
        await context.close();
        return r;
      };
      const now = await grab(FILE_URL), old = await grab(pathToFileURL(oldFile).href);
      assert.equal(now.text, old.text, w + ' visible text');
      assert.deepEqual(now.rects, old.rects, w + ' button geometry');
      assert.equal(Math.round(now.card), Math.round(old.card), w + ' card height');
      assert.equal(now.sideways, false, w + ' no sideways scroll');
      assert.equal(now.cardOverflow, false, w + ' no clipped button text');
    }
  } finally { await browser.close(); fs.unlinkSync(oldFile); }
});
