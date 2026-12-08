// T27 — even line spacing for underlined words (docs/specs/t27-term-spacing.md, incl. "Follow-up (after build, commit bfcbc08)").
// Underlined words are exactly one line tall (dotted text-decoration, no padding). In running text their invisible ::after
// tap area is ≥44px wide and one line tall (touch); with a mouse it is just the word. Standalone words keep 44×44 boxes.
// Touch at 320/390px, mouse at 1280px, on: Backtest "How to read it", Calculators intro, "Same bet, two lines", UFC,
// a lesson, the help sheet, a prop breakdown and a game card's notes.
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

// Check 1: line height of each visible block = its content height ÷ its number of lines (lines = groups of overlapping text rects).
function lineHeights(sel) {
  // Lines holding a pill (.chip, e.g. the game card's "Pass" tag) are taller by design (26px pill); not a word issue.
  return Array.from(document.querySelectorAll(sel)).filter((el) => el.offsetParent && el.textContent.trim() && !el.querySelector('.chip')).map((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const rects = Array.from(range.getClientRects()).filter((x) => x.height > 0).sort((a, b) => a.top - b.top);
    const lines = [];
    rects.forEach((x) => {
      const l = lines.find((L) => x.top < L.b - 2 && x.bottom > L.t + 2);
      if (l) { l.t = Math.min(l.t, x.top); l.b = Math.max(l.b, x.bottom); } else lines.push({ t: x.top, b: x.bottom });
    });
    const s = getComputedStyle(el);
    const h = el.getBoundingClientRect().height - ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce((n, k) => n + parseFloat(s[k]), 0);
    return { text: el.textContent.trim().slice(0, 30), term: !!el.querySelector('.term'), lh: h / lines.length, want: parseFloat(s.lineHeight) };
  });
}

// Checks 2 and 3 for words in running text. touch: tap area ≥44px wide and ≥ one line tall; mouse: just the word
// (4px above/below and 6px beside it is not the word). Always: the centre of every word returns that word.
function tapAreas(args) {
  const { sel, touch } = args;
  const out = { checked: 0, covered: [], missed: [], leaks: [], heights: [] };
  Array.from(document.querySelectorAll(sel)).filter((e) => e.offsetParent).forEach((e) => {
    e.scrollIntoView({ block: 'center' });
    const r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const lh = parseFloat(getComputedStyle(e).lineHeight);
    const name = e.textContent.trim().slice(0, 20);
    const at = (x, y) => (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight ? undefined : document.elementFromPoint(x, y));
    const desc = (h) => (h ? (h.closest('.term') ? '"' + h.closest('.term').textContent.trim().slice(0, 20) + '"' : h.className || h.tagName) : 'none');
    // A point on a neighbouring word's own text belongs to that word; that is fine.
    const onOther = (h, x, y) => { const o = h && h.closest('.term, .vocab-term'); if (!o || o === e) return false; const b = o.getBoundingClientRect(); return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom; };
    out.heights.push(Math.round(r.height * 10) / 10 + '/' + lh);
    const c = at(cx, cy);
    if (c !== undefined && (!c || !e.contains(c))) out.covered.push(name + ' -> ' + desc(c));
    if (touch) {
      const dx = Math.max(21, r.width / 2 - 1), dy = Math.max(lh, r.height) / 2 - 1;
      [[0, -dy], [0, dy], [-dx, 0], [dx, 0]].forEach(([x, y]) => {
        const h = at(cx + x, cy + y);
        if (h === undefined || onOther(h, cx + x, cy + y)) return;
        if (!h || !e.contains(h)) out.missed.push(name + ' @' + x.toFixed(1) + ',' + y.toFixed(1) + ' -> ' + desc(h));
      });
    } else {
      [[cx, r.top - 4], [cx, r.bottom + 4], [r.left - 6, cy], [r.right + 6, cy]].forEach(([x, y]) => {
        const h = at(x, y);
        if (h && e.contains(h)) out.leaks.push(name + ' @' + (x - cx).toFixed(1) + ',' + (y - cy).toFixed(1));
      });
    }
    out.checked++;
  });
  return out;
}

function closeAll() {
  document.activeElement && document.activeElement.blur && document.activeElement.blur();
}

// The blocks to check. open() shows the block; lines = what to measure; terms = the words in it (some blocks have none).
const BLOCKS = [
  { name: 'Backtest "How to read it"', lines: '#screen-backtest .learn p', terms: '#screen-backtest .learn .term',
    open: async (p) => { await p.click('.tab[data-tab="progress"]'); await p.click('.seg[data-tab="backtest"]'); } },
  { name: 'Calculators intro', lines: '#intro-calc-list li', terms: '#intro-calc-list .term',
    open: async (p) => { await p.click('.tab[data-tab="calculators"]'); } },
  { name: '"Same bet, two lines"', lines: '#lines-card .learn li', terms: '#lines-card .learn .term',
    open: async (p) => { await p.click('.tab[data-tab="calculators"]'); } },
  { name: 'UFC', lines: '#ufc-body .learn li, #ufc-body .ufc-chance', terms: '#ufc-body .learn .term, #ufc-body .ufc-chance .term',
    open: async (p) => { await p.click('.tab[data-tab="ufc"]'); } },
  { name: 'lesson', lines: '.lesson-explain li, .lesson-lines li', terms: '.lesson-explain .term, .lesson-lines .term',
    open: async (p) => { await p.click('.tab[data-tab="learn"]'); await p.click('.seg[data-tab="start"]'); await p.click('[data-lesson-open="american-odds"]'); } },
  { name: 'help sheet', lines: '#ask-answer .learn p, #ask-answer .learn li', terms: '#ask-answer .term', noTerms: true,
    open: async (p) => { await p.click('#fab-help'); await p.fill('#ask-input', 'break-even'); await p.keyboard.press('Enter'); } },
  { name: 'prop breakdown', lines: '#real-props .prop-learn p, #real-props .prop-learn li, #real-props .why li, #real-props .watch li', terms: '#real-props .prop-learn .term', noTerms: true,
    open: async (p) => { await p.click('.tab[data-tab="learn"]'); await p.click('.seg[data-tab="props"]'); await p.locator('#real-props article.card .more-btn').first().click(); } },
  // Game cards' .why/.watch lists have no underlined words in our data; the card's "Why" notes (.lean) do.
  { name: 'game card notes', lines: '#screen-games .game-card .why li, #screen-games .game-card .watch li, #screen-games .game-card .lean p',
    terms: '#screen-games .game-card .lean .term',
    open: async (p) => { await p.click('.tab[data-tab="learn"]'); await p.click('.seg[data-tab="games"]'); await p.locator('#screen-games .game-card .more-btn').first().click(); } },
];

async function reset(page) {
  for (let i = 0; i < 3; i++) {
    if (await page.locator('#sheet-backdrop').isVisible() || await page.locator('#tooltip').isVisible()) await page.keyboard.press('Escape');
  }
}

test('T27 browser: even lines, one-line touch tap areas, word-only mouse hit areas, no covered words, focus ring (320/390 touch, 1280 mouse)', { skip }, async () => {
  const FILE = path.join(__dirname, '..', '.test-t27-' + process.pid + '.html');
  fs.writeFileSync(FILE, buildHtml({ dataFile: DATA_FILE, ufcDir: UFC_DIR }));
  const browser = await playwright.chromium.launch();
  const measured = {};
  try {
    for (const width of [320, 390, 1280]) {
      const touch = width < 900;
      const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: touch, isMobile: touch });
      await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
      await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(pathToFileURL(FILE).href);
      assert.equal(await page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches), !touch, 'pointer emulation at ' + width);

      for (const B of BLOCKS) {
        const where = B.name + ' at ' + width;
        await reset(page);
        await B.open(page);
        if (!touch) await page.mouse.move(0, 0);
        await page.evaluate(closeAll);
        if (await page.locator('#tooltip').isVisible()) await page.keyboard.press('Escape');

        // Check 1: every line in the block is its line height (a line with a word = a line without, ±1px).
        const rows = await page.evaluate(lineHeights, B.lines);
        assert.ok(rows.length > 0, 'lines found: ' + where);
        rows.forEach((r) => assert.ok(Math.abs(r.lh - r.want) <= 1, where + ': "' + r.text + '" line ' + r.lh.toFixed(2) + 'px, want ' + r.want + 'px'));
        const withWord = rows.filter((r) => r.term), without = rows.filter((r) => !r.term);
        const pair = withWord.find((r) => without.some((o) => o.want === r.want)) || withWord[0];
        const plain = pair && without.find((o) => o.want === pair.want);
        measured[where] = (pair ? 'with word ' + pair.lh.toFixed(2) : 'no words') + (plain ? ', without ' + plain.lh.toFixed(2) : '') + ' (want ' + (pair || without[0]).want + ')';

        // Checks 2 and 3.
        const t = await page.evaluate(tapAreas, { sel: B.terms, touch });
        if (B.noTerms) { assert.equal(t.checked, 0, 'no underlined words expected in ' + where); continue; }
        assert.ok(t.checked > 0, 'words found: ' + where);
        assert.deepEqual(t.covered, [], 'centre of every word is that word: ' + where);
        assert.deepEqual(t.missed, [], 'touch tap area ≥44px wide and one line tall: ' + where);
        assert.deepEqual(t.leaks, [], 'mouse hit area is just the word: ' + where);
        t.heights.forEach((h) => { const [wh, lh] = h.split('/').map(Number); assert.ok(Math.abs(wh - lh) <= 0.5, where + ': word box ' + wh + 'px vs line ' + lh + 'px'); });

        // Tapping (or clicking) the middle of the first and last word opens that word's glossary entry, not a neighbour's.
        const all = page.locator(B.terms);
        const n = await all.count();
        for (const i of [...new Set([0, n - 1])]) {
          const w = all.nth(i);
          if (!(await w.isVisible())) continue;
          const pt = await w.evaluate((e) => {
            e.scrollIntoView({ block: 'center' });
            const r = e.getBoundingClientRect();
            return { x: r.left + r.width / 2, y: r.top + r.height / 2, want: window.BL.glossary.TERMS[e.getAttribute('data-term')].term };
          });
          if (touch) await page.touchscreen.tap(pt.x, pt.y);
          else {
            // A leftover hover/focus tooltip can cover the point and swallow the click (T30): move away, wait for it to hide.
            await page.mouse.move(0, 0);
            if (await page.locator('#tooltip').isVisible()) await page.keyboard.press('Escape');
            await page.locator('#tooltip').waitFor({ state: 'hidden' });
            await page.mouse.click(pt.x, pt.y);
          }
          assert.equal(await page.locator('#sheet-backdrop').isVisible(), true, 'tap opens the glossary: ' + where);
          assert.equal((await page.locator('#sheet-title').innerText()).trim(), pt.want, 'tap opens that word: ' + where);
          await reset(page);
          if (B.name === 'help sheet') await B.open(page);
        }

        // Mouse: hovering 4px above / 6px beside the first word shows no tooltip; hovering the word does.
        if (!touch) {
          const w = all.first();
          const box = await w.evaluate((e) => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; });
          await page.mouse.move(0, 0); await page.waitForTimeout(300);
          for (const [x, y] of [[(box.l + box.r) / 2, box.t - 4], [(box.l + box.r) / 2, box.b + 4], [box.l - 6, (box.t + box.b) / 2], [box.r + 6, (box.t + box.b) / 2]]) {
            const other = await page.evaluate(([px, py]) => { const h = document.elementFromPoint(px, py); return !!(h && h.closest('.term')); }, [x, y]);
            if (other) continue; // a neighbouring word's own text
            await page.mouse.move(x, y); await page.waitForTimeout(300);
            assert.equal(await page.locator('#tooltip').isVisible(), false, 'no tooltip ' + Math.round(x - box.l) + ',' + Math.round(y - box.t) + ' from the word: ' + where);
          }
          await page.mouse.move((box.l + box.r) / 2, (box.t + box.b) / 2);
          assert.equal(await page.locator('#tooltip').isVisible(), true, 'hovering the word shows its tooltip: ' + where);
          await page.mouse.move(0, 0); await page.waitForTimeout(300);
        }

        // Check 5: keyboard focus on a word shows the focus ring.
        const first = all.first();
        await first.focus();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Tab'); // focus arrives by keyboard, so :focus-visible applies
        const ring = await first.evaluate((e) => { const s = getComputedStyle(e); return e === document.activeElement && s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0; });
        assert.ok(ring, 'focus ring on a word: ' + where);
        await page.evaluate(closeAll);
      }

      // Standalone words keep their own 44×44 boxes (calculator fields and results, compare table rows), at every width.
      await reset(page);
      await page.click('.tab[data-tab="calculators"]');
      await page.click('#fab-calc');
      const standalone = await page.$$eval('.field .term, .calc-results .term, .compare-table th .term', (els) => els.filter((e) => e.offsetParent).map((e) => {
        e.scrollIntoView({ block: 'center' });
        const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { t: e.textContent.trim().slice(0, 20), w: r.width, h: r.height, self: !!h && e.contains(h), deco: getComputedStyle(e).textDecorationLine };
      }));
      assert.ok(standalone.length >= 3, 'standalone words found at ' + width);
      standalone.forEach((s) => {
        assert.ok(s.w >= 44 && s.h >= 44, s.t + ' is ' + s.w + '×' + s.h + ' at ' + width);
        assert.ok(s.self, s.t + ' centre is itself at ' + width);
      });
      await reset(page);

      // Dotted underline drawn with text-decoration on dark cards and in .learn boxes; no border, no padding.
      await page.click('.tab[data-tab="calculators"]');
      const deco = await page.$$eval('#intro-calc-list .term, #lines-card .learn .term', (els) => els.map((e) => {
        const s = getComputedStyle(e);
        return [s.textDecorationLine, s.textDecorationStyle, s.borderBottomWidth, s.paddingTop, s.paddingBottom, s.marginBottom].join(' ');
      }));
      assert.ok(deco.length > 0);
      deco.forEach((d) => assert.equal(d, 'underline dotted 0px 0px 0px 0px', 'underline style at ' + width));

      assert.ok(await page.evaluate((w) => document.documentElement.scrollWidth <= w, width), 'fits ' + width);
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally {
    await browser.close();
    try { fs.unlinkSync(FILE); } catch (e) { /* gone */ }
  }
  if (process.env.T27_REPORT) console.log(JSON.stringify(measured, null, 1));
});

test('T27 CSS: no per-card 44px word boxes, no negative margin; text-decoration underline; one-line touch area; mouse rule', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'styles.css'), 'utf8');
  assert.doesNotMatch(css, /#lines-card \.learn \.term\s*\{/);
  assert.doesNotMatch(css, /#ufc-body \.term\s*\{/);
  assert.doesNotMatch(css, /margin-bottom: -2\.5px/);
  assert.match(css, /\.term, \.vocab-term \{[^}]*border-bottom: 0;[^}]*text-decoration: underline dotted var\(--accent-link\); text-decoration-thickness: 1\.5px; text-underline-offset: 3px; text-decoration-skip-ink: none;[^}]*padding: 0;/);
  assert.match(css, /\.term::after, \.vocab-term::after \{[^}]*width: max\(100%, 44px\); height: max\(100%, 1lh\)/);
  assert.match(css, /@media \(hover: hover\) and \(pointer: fine\) \{ \.term::after, \.vocab-term::after \{ width: 100%; height: 100%; \} \}/);
  assert.doesNotMatch(css, /border-bottom-color/, 'underline colour now set with text-decoration-color');
  assert.match(css, /\.field \.term, \.calc-results \.term \{[^}]*min-height: 44px/, 'standalone 44px rules kept');
  assert.match(css, /\.ufc-chance \{[^}]*line-height: 1\.6; \}\n/, 'ufc-chance keeps 1.6, no overlap comment');
});
