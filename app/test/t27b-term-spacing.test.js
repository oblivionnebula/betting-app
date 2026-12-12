// T27b — last three 44px word boxes: Our Slip and "How they're doing" (docs/specs/t27b-term-spacing.md).
// Our Slip running words use the global T27 one-line rule; .os-sum tile labels keep a 44×44 box; the form table's
// standalone words keep 44×44 but sit at the top, level with the team numbers.
// Touch at 320/390px, mouse at 1280px.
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
const SAMPLE_FILE = path.join(__dirname, '..', 'samples', 'app-data.json'); // has "How they're doing" panels
const SLIPS_DIR = path.join(__dirname, 'fixtures', 'slips');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'src', 'styles.css'), 'utf8');

test('T27b CSS: no Our Slip-wide 44px word rule; .os-sum labels keep their own 44×44 rule; form words align to the top', () => {
  assert.doesNotMatch(CSS, /#ourslip-(mine|team)[^{]*\.term\s*[,{]/, 'no #ourslip-… .term rules left');
  assert.match(CSS, /\n\.os-sum dt \.term, \.os-form > \.eyebrow > \.term \{ display: inline-flex; align-items: center; min-height: 44px; min-width: 44px; \}\n/);
  assert.match(CSS, /\n\.form-panel \.term \{ display: inline-flex; align-items: flex-start; min-height: 44px; min-width: 44px; vertical-align: top; text-align: left; \}\n/);
  assert.match(CSS, /\.field \.term, \.calc-results \.term \{[^}]*min-height: 44px/, 'T27 standalone rule untouched');
});

// Line height of each block = its content height ÷ its number of lines (lines = groups of overlapping text rects);
// want = its CSS line height. Same measure as t27-term-spacing.test.js.
function lineRows(sel) {
  return Array.from(document.querySelectorAll(sel)).filter((el) => el.offsetParent && el.textContent.trim()).map((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const lines = [];
    Array.from(range.getClientRects()).filter((x) => x.height > 0).sort((a, b) => a.top - b.top).forEach((x) => {
      const l = lines.find((L) => x.top < L.b - 2 && x.bottom > L.t + 2);
      if (l) { l.t = Math.min(l.t, x.top); l.b = Math.max(l.b, x.bottom); } else lines.push({ t: x.top, b: x.bottom });
    });
    const s = getComputedStyle(el);
    const h = (el.getBoundingClientRect().height - ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce((n, k) => n + parseFloat(s[k]), 0)) / lines.length;
    return { text: el.textContent.trim().slice(0, 30), term: !!el.querySelector('.term'), h, want: parseFloat(s.lineHeight) };
  });
}

// Running words: centre returns the word; touch tap area reaches ≥44px wide and one line tall; an .os-kind word never
// reaches the price line below it.
function runningWords(touch) {
  const out = { checked: 0, problems: [] };
  document.querySelectorAll('#ourslip-team .os-legs .term').forEach((e) => {
    e.scrollIntoView({ block: 'center' });
    const r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const lh = parseFloat(getComputedStyle(e).lineHeight);
    const name = e.textContent.trim();
    const hit = (x, y) => { const h = document.elementFromPoint(x, y); return !!h && e.contains(h); };
    if (!hit(cx, cy)) out.problems.push(name + ': centre is not the word');
    if (Math.abs(r.height - lh) > 0.5) out.problems.push(name + ': box ' + r.height + 'px vs line ' + lh + 'px');
    if (touch) {
      const dx = Math.max(21, r.width / 2 - 1), dy = Math.max(lh, r.height) / 2 - 1;
      [[0, -dy], [0, dy], [-dx, 0], [dx, 0]].forEach(([x, y]) => { if (!hit(cx + x, cy + y)) out.problems.push(name + ': tap area misses ' + x + ',' + y); });
    }
    const p = e.closest('p.os-kind');
    const next = p && p.nextElementSibling;
    if (next) {
      const n = next.getBoundingClientRect();
      if (hit(n.left + 2, n.top + n.height / 2)) out.problems.push(name + ': covers the price line');
    }
    out.checked++;
  });
  return out;
}

// No box among the given selectors overlaps another one (words, ? buttons, buttons).
function overlaps(sel) {
  const els = Array.from(document.querySelectorAll(sel)).filter((e) => e.offsetParent);
  const bad = [];
  els.forEach((a, i) => els.slice(i + 1).forEach((b) => {
    if (a.contains(b) || b.contains(a)) return;
    const r = a.getBoundingClientRect(), s = b.getBoundingClientRect();
    if (r.left < s.right - 0.5 && s.left < r.right - 0.5 && r.top < s.bottom - 0.5 && s.top < r.bottom - 0.5) bad.push(a.textContent.trim() + ' / ' + b.textContent.trim());
  }));
  return { n: els.length, bad };
}

const textTop = (node) => { const g = document.createRange(); g.selectNodeContents(node); const rs = Array.from(g.getClientRects()).filter((x) => x.height > 0); return rs.length ? Math.min(...rs.map((x) => x.top)) : null; };

test('T27b browser: Our Slip leg lines even, tile labels 44×44, form words level with the team numbers, no overlap, fits (320/390 touch, 1280 mouse)', { skip }, async () => {
  const FILE = path.join(__dirname, '..', '.test-t27b-' + process.pid + '.html');
  fs.writeFileSync(FILE, buildHtml({ dataFile: DATA_FILE, slipsDir: SLIPS_DIR }));
  const GFILE = path.join(__dirname, '..', '.test-t27b-games-' + process.pid + '.html');
  fs.writeFileSync(GFILE, buildHtml({ dataFile: SAMPLE_FILE }));
  const browser = await playwright.chromium.launch();
  try {
    for (const width of [320, 390, 1280]) {
      const touch = width < 900;
      const at = ' at ' + width;
      const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: touch, isMobile: touch });
      await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
      await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(pathToFileURL(FILE).href);

      // Check 1: team card leg lines — .os-kind and "Market's chance" lines are as tall as the plain .small lines.
      await page.click('.tab[data-tab="ourslip"]');
      const rows = await page.evaluate(lineRows, '#ourslip-team .os-legs p.small');
      assert.ok(rows.some((r) => r.term) && rows.some((r) => !r.term), 'leg lines with and without words' + at);
      rows.forEach((r) => assert.ok(Math.abs(r.h - r.want) <= 1, '"' + r.text + '" is ' + r.h + 'px, want ' + r.want + at));

      // Check 4: running words in the legs.
      const w = await page.evaluate(runningWords, touch);
      assert.ok(w.checked >= 3, 'leg words found' + at);
      assert.deepEqual(w.problems, [], 'leg words' + at);

      // Check 5: tapping/clicking a leg word opens its meaning; keyboard focus shows a ring.
      const kind = page.locator('#ourslip-team .os-kind .term').first();
      const pt = await kind.evaluate((e) => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      if (touch) await page.touchscreen.tap(pt.x, pt.y); else await page.mouse.click(pt.x, pt.y);
      assert.ok(await page.locator('#sheet-backdrop').isVisible(), 'leg word opens its meaning' + at);
      await page.keyboard.press('Escape');
      await kind.focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
      assert.ok(await kind.evaluate((e) => e === document.activeElement && getComputedStyle(e).outlineStyle !== 'none'), 'focus ring' + at);
      await page.evaluate(() => document.activeElement.blur());

      // Check 2 and 7: tile labels are 44×44 and nothing in the tiles overlaps.
      const tiles = await page.$$eval('#ourslip-team .os-sum dt .term', (els) => els.map((e) => { const r = e.getBoundingClientRect(); return [e.textContent.trim(), r.width, r.height]; }));
      assert.ok(tiles.length >= 1, 'tile labels found' + at);
      tiles.forEach(([t, bw, bh]) => assert.ok(bw >= 44 && bh >= 44, t + ' is ' + bw + '×' + bh + at));
      assert.deepEqual((await page.evaluate(overlaps, '#ourslip-team .os-sum .term, #ourslip-team .os-sum .q, #ourslip-team .os-sum button')).bad, [], 'tiles overlap' + at);

      // Check 1, log form: two legs copied from the slip; their plain lines are one line tall; summary labels 44×44.
      await page.click('.tab[data-tab="learn"]'); await page.click('.seg[data-tab="games"]');
      const card = page.locator('.game-card[data-game="2026_12_DEN_PIT"]');
      await card.getByLabel('Add DEN ML to slip').click();
      await card.getByLabel('Add Over 37.5 to slip').click();

      await page.click('.tab[data-tab="ourslip"]');
      await page.click('#os-log');
      await page.click('#os-use-slip');
      await page.fill('#os-stake', '50');
      assert.equal(await page.locator('#ourslip-mine .os-legs li').count(), 2, 'two legs in the form' + at);
      const formRows = await page.evaluate(lineRows, '#ourslip-mine .os-legs p.small');
      assert.ok(formRows.length >= 1, 'form leg lines found' + at);
      formRows.forEach((r) => assert.ok(Math.abs(r.h - r.want) <= 1, 'form "' + r.text + '" is ' + r.h + 'px, want ' + r.want + at));
      const sumLabels = await page.$$eval('#ourslip-mine .os-sum dt .term', (els) => els.map((e) => { const r = e.getBoundingClientRect(); return [e.textContent.trim(), r.width, r.height]; }));
      assert.ok(sumLabels.length >= 1, 'form summary labels found' + at);
      sumLabels.forEach(([t, bw, bh]) => assert.ok(bw >= 44 && bh >= 44, t + ' is ' + bw + '×' + bh + at));
      const legs = await page.locator('#ourslip-mine .os-form > .eyebrow > .term').boundingBox();
      assert.ok(legs.width >= 44 && legs.height >= 44, '"Legs" label is ' + legs.width + '×' + legs.height + at);
      assert.deepEqual((await page.evaluate(overlaps, '#ourslip-mine .os-sum .term, #ourslip-mine .os-sum .q, #ourslip-mine .os-sum button')).bad, [], 'form summary overlap' + at);

      // Check 3 and 7 on the first Games card (sample data, which has the panel, as in team-records.test.js): each row word's text top is level with the first line in both team cells.
      const gp = await context.newPage();
      gp.on('pageerror', (e) => errors.push(String(e)));
      await gp.goto(pathToFileURL(GFILE).href);
      await gp.click('.tab[data-tab="learn"]'); await gp.click('.seg[data-tab="games"]');
      const panel = gp.locator('.game-card > .form-panel').first();
      await panel.scrollIntoViewIfNeeded();
      const form = await panel.evaluate((p, src) => {
        const top = new Function('return ' + src)();
        const out = { rows: [] };
        p.querySelectorAll('.form-table tbody tr').forEach((tr) => {
          const w = tr.querySelector('th .term');
          const tds = Array.from(tr.querySelectorAll('td'));
          const b = w.getBoundingClientRect();
          out.rows.push({ t: w.textContent.trim(), word: top(w), cells: tds.map(top), w: b.width, h: b.height });
        });
        p.querySelectorAll('h4 .term').forEach((w) => { const b = w.getBoundingClientRect(); out.rows.push({ t: w.textContent.trim(), w: b.width, h: b.height }); });
        return out;
      }, textTop.toString());
      assert.equal(form.rows.length, 5, 'five form words' + at);
      form.rows.forEach((r) => {
        assert.ok(r.w >= 44 && r.h >= 44, r.t + ' is ' + r.w + '×' + r.h + at);
        (r.cells || []).forEach((c) => assert.ok(Math.abs(c - r.word) <= 2, r.t + ': word top ' + r.word + ' vs cell top ' + c + at));
      });
      assert.deepEqual((await gp.evaluate(overlaps, '.form-table .term, .form-table .q, .form-table button')).bad, [], 'form table overlap' + at);
      if (width === 320) assert.ok(await gp.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Games fits at 320');

      // Check 6: no sideways scroll on Our Slip.
      if (width === 320) assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Our Slip fits at 320');
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally {
    await browser.close();
    [FILE, GFILE].forEach((f) => { try { fs.unlinkSync(f); } catch (e) { /* gone */ } });
  }
});
