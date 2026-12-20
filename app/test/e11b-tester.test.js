// E11b Tess: independent tester checks for the made-up game board in "Same bet, two lines" (docs/specs/e11b-game-board.md).
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const C = require('../src/compare.js');
const plain = require('../src/plain.js');
const { buildHtml } = require('../build.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const { FILE_URL } = require('./fixture-app.js');
const ROOT = path.join(__dirname, '..', '..');
const M = '\u2212';

// My own break-even formula, not odds.breakEven: −X needs X / (X + 100); +X needs 100 / (X + 100).
const be = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100)) * 100;
const sign = (o) => (o < 0 ? M + Math.abs(o) : '+' + o);
const TABLE = [
  ['g1-spread', 'RIV ' + M + '2.5', -125, '55.6%', 'spread', M + '2.5', M + '3.5'],
  ['g1-over', 'Over 44.5', -110, '52.4%', 'over', '44.5', '45'],
  ['g1-under', 'Under 44.5', -110, '52.4%', 'under', '44.5', '45'],
  ['g2-spread', 'HBR +3.5', -130, '56.5%', 'spread', '+3.5', '+2.5'],
  ['g2-over', 'Over 41', -105, '51.2%', 'over', '41', '40.5'],
  ['g2-under', 'Under 41', -115, '53.5%', 'under', '41', '41.5'],
  ['g3-spread', 'NGT +7', -110, '52.4%', 'spread', '+7', '+6.5'],
  ['g3-over', 'Over 47.5', -120, '54.5%', 'over', '47.5', '47'],
  ['g3-under', 'Under 47.5', 100, '50.0%', 'under', '47.5', '48']
];

test('E11b Tess: my own break-even math matches every % in the spec table', () => {
  for (const [id, , price, pct] of TABLE) assert.equal(be(price).toFixed(1) + '%', pct, id);
  // Spot checks by hand: 125/225, 130/230, 100/200.
  assert.equal((125 / 225 * 100).toFixed(1), '55.6');
  assert.equal((130 / 230 * 100).toFixed(1), '56.5');
  assert.equal((100 / 200 * 100).toFixed(1), '50.0');
});

test('E11b Tess: LINE_BOARD matches the spec table exactly, in order, with no stored %', () => {
  const picks = C.LINE_BOARD.flatMap((g) => g.picks);
  assert.deepEqual(C.LINE_BOARD.map((g) => g.game), ['RIV @ LAK', 'HBR @ SPR', 'NGT @ BAY']);
  assert.deepEqual(C.LINE_BOARD.map((g) => g.names), ['Riverton Comets at Lakeshore Owls', 'Harbor City Gulls at Springvale Elks', 'Northgate Foxes at Bayport Herons']);
  assert.deepEqual(picks.map((p) => p.id), TABLE.map((r) => r[0]));
  picks.forEach((p, i) => {
    assert.equal(p.odds, TABLE[i][2], p.id);
    assert.equal(p.kind, TABLE[i][4], p.id);
    assert.deepEqual(Object.keys(p).filter((k) => /pct|percent|be/i.test(k)), [], p.id + ' stores no %');
    // Spread only for the first-listed team in its game.
    if (p.kind === 'spread') assert.equal(p.team, C.LINE_BOARD[Math.floor(i / 3)].game.split(' @ ')[0]);
    // Every pick with its nearby line and both sign styles (ASCII hyphen and true minus) gives ok: true.
    for (const s of [String, (n) => String(n).replace('-', M)]) {
      const box = (n) => (p.kind === 'spread' && n > 0 ? '+' + n : s(n));
      assert.equal(C.compareLines(p.kind, box(p.line), s(p.odds), box(p.nearby), '-110').ok, true, p.id);
    }
  });
  // NGT / BAY are not NFL team codes.
  const nfl = 'ARI ATL BAL BUF CAR CHI CIN CLE DAL DEN DET GB HOU IND JAX KC LV LAC LA LAR MIA MIN NE NO NYG NYJ PHI PIT SF SEA TB TEN WAS'.split(' ');
  for (const c of ['RIV', 'LAK', 'HBR', 'SPR', 'NGT', 'BAY']) assert.ok(!nfl.includes(c), c);
});

test('E11b Tess: HTML wording, true minus signs only, accessible text, no links, no real books', () => {
  const h = C.lineBoardHtml();
  for (const [id, line, price, pct] of TABLE) {
    const re = new RegExp('id="ln-pick-' + id + '"[^>]*>(.*?)</button>');
    const inner = h.match(re)[1];
    assert.ok(inner.includes('<span class="ln-pick-line">' + line + '</span>'), id);
    assert.ok(inner.includes(sign(price) + ' · <span class="be">' + pct + '</span>'), id);
    assert.ok(inner.includes('<span class="ln-pick-tag" aria-hidden="true">Line A</span>'), id + ' tag hidden from screen readers');
  }
  assert.doesNotMatch(h, /-\d/, 'no ASCII hyphen-minus before a number');
  assert.doesNotMatch(h, /https?:|www\.|\.com|DraftKings|FanDuel|BetMGM|Caesars|PointsBet|Bet365|ESPN ?Bet|Fanatics|BetRivers|Hard Rock/i);
  assert.doesNotMatch(h, /white-space:\s*nowrap/);
  assert.equal(plain.bannedIn(h), null);
  assert.equal(plain.bannedIn(C.boardStatusText(null)), null);
  // Status texts for all 9 picks follow the spec pattern.
  C.LINE_BOARD.flatMap((g) => g.picks).forEach((p, i) => {
    const [, label, price, , kind, , nearby] = TABLE[i];
    const want = 'Line A is ' + label + ' at ' + sign(price) + '. ' + (kind === 'spread' ? label.split(' ')[0] + ' is Team A. ' : '') +
      'Now type a nearby Line B, like ' + nearby + ', and its price.';
    assert.equal(C.boardStatusText(p), want, p.id);
    assert.equal(plain.bannedIn(want), null);
  });
  const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'styles.css'), 'utf8');
  // Layout after Dahlia's design review (spec Layout paragraph, updated): 100px minimum columns, gap 10px 8px, 8px padding,
  // line and price text never wrap, smaller fonts under 480px. The browser test below checks that they really fit.
  const e11b = css.split('E11b')[1].split('Learn > Start here')[0];
  assert.match(e11b, /\.ln-picks\s*\{[^}]*grid-template-columns:\s*repeat\(auto-fit,\s*minmax\(100px,\s*1fr\)\);\s*gap:\s*10px 8px/);
  assert.match(e11b, /\.ln-pick\s*\{[^}]*padding:\s*8px;/);
  assert.match(e11b, /\.ln-pick-line,\s*\.ln-pick-price\s*\{\s*white-space:\s*nowrap;/);
  assert.match(e11b, /@media \(max-width: 479px\)\s*\{\s*\.ln-pick-line\s*\{\s*font-size:\s*14px;\s*\}\s*\.ln-pick-price,\s*\.ln-pick-price \.be\s*\{\s*font-size:\s*12px;/);
  assert.doesNotMatch(e11b, /\.ln-game-names[^}]*nowrap/, 'game names can still wrap');
});

test('E11b Tess: app/index.html is regenerated (matches build.js output)', () => {
  assert.equal(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), buildHtml());
});

// Pinned to the last commit before E11b (not HEAD), so this keeps working after E11b and later nights are committed.
const PRE_E11B = '2d8b8b6e57ad1b609e21fa55a87ada0e672e7539';
test('E11b Tess: E11 / E5 math and result HTML are byte-identical to the pre-E11b commit 2d8b8b6 for hand-typed inputs', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'e11b-pre-'));
  try {
    const files = execFileSync('git', ['ls-tree', '--name-only', PRE_E11B, 'app/src/'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').filter((f) => f.endsWith('.js'));
    for (const f of files) fs.writeFileSync(path.join(dir, path.basename(f)), execFileSync('git', ['show', PRE_E11B + ':' + f], { cwd: ROOT, encoding: 'utf8' }));
    const OLD = require(path.join(dir, 'compare.js'));
    const lineCases = [['spread', '-2.5', '-125', '-3.5', '+105'], ['over', '44.5', '-110', '45', '-120'], ['under', '47.5', '+100', '48', '-110'],
      ['spread', '+3.5', '−130', '+2.5', '+110'], ['over', '-2.5', '-110', '45', '-110'], ['spread', '', '', '', ''], ['spread', '3', '-110', '3', '-110'],
      ['spread', 'abc', '-110', '-3', '-110'], ['spread', '-2.5', '-110', '-30', '-110'], ['over', '44.5', '+0', '45', '99999999']];
    for (const c of lineCases) {
      const a = C.compareLines(...c), b = OLD.compareLines(...c);
      assert.deepEqual(a, b, c.join(' '));
      assert.equal(C.linesResultHtml(a), OLD.linesResultHtml(b), c.join(' '));
    }
    const priceCases = [['Moneyline', '-110', '+105', '50'], ['Spread', '+105', '−110', '55%'], ['Total', '', '', ''], ['Moneyline', '-50', '+100', '50'], ['Total', '-110', '-110', '101']];
    for (const c of priceCases) {
      const a = C.compare(...c), b = OLD.compare(...c);
      assert.deepEqual(a, b, c.join(' '));
      assert.equal(C.resultHtml(a), OLD.resultHtml(b));
    }
    assert.equal(C.formHtml(), OLD.formHtml(), '"Compare two prices" form unchanged');
    assert.equal(C.linesFormHtml(), '<div class="card compare-card" id="lines-card">' + C.lineBoardHtml() + OLD.linesFormHtml().slice('<div class="card compare-card" id="lines-card">'.length),
      'the E11 card is the old card with only the board added at the top');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

async function openCalc(browser, width, opts) {
  const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: width < 1000, isMobile: width < 1000 });
  const requests = [];
  await context.route('**/*', (r) => { requests.push(r.request().url()); return r.request().url().startsWith('file:') ? r.continue() : r.abort(); });
  if (opts && opts.blockStorage) {
    await context.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new Error('SecurityError: storage blocked'); } });
    });
  } else {
    await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
  }
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(FILE_URL);
  const gate = await page.$('#age-yes, [data-age="yes"]');
  if (gate && await gate.isVisible()) await gate.click();
  await page.click('#menu-btn');
  await page.click('[data-menu-go="calc"]');
  return { context, page, errors, requests };
}
const pressedIds = (page) => page.$$eval('.ln-pick[aria-pressed="true"]', (els) => els.map((e) => e.id));
const val = (page, id) => page.inputValue(id);

test('E11b Tess browser: double tap, re-tap resets an edited Line A, Line B edits keep the press, spread then Bet = Over', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { context, page, errors, requests } = await openCalc(browser, 390);
    const storeBefore = await page.evaluate(() => JSON.stringify(Object.assign({}, localStorage)));
    const slipBefore = await page.textContent('#slip-count');
    const reqBefore = requests.length;

    // Double tap: same result as one tap, still pressed (no toggle off).
    await page.dblclick('#ln-pick-g1-spread');
    assert.deepEqual(await pressedIds(page), ['ln-pick-g1-spread']);
    assert.equal(await val(page, '#ln-a'), M + '2.5');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'ln-b');
    assert.equal(await page.$$eval('#lines-card [aria-invalid]', (e) => e.length), 0);
    // Accessible name: line, price, %, no "Line A" tag text.
    const name = await page.locator('#ln-pick-g1-spread').evaluate((b) => b.innerText);
    // T39: the aria-label gives a clean name (no stray space before a comma, no "·"); the "Line A" tag is left out.
    assert.equal(await page.getByRole('button', { name: 'RIV ' + M + '2.5, price ' + M + '125, break-even 55.6%', exact: true, pressed: true }).count(), 1, 'accessible name/pressed: ' + name);
    assert.equal(await page.getByRole('button', { name: 'Over 44.5, price ' + M + '110, break-even 52.4%', exact: true, pressed: false }).count(), 1, 'total accessible name');

    // Line B edits do not clear the press.
    await page.fill('#ln-b', M + '3.5');
    await page.fill('#ln-b-odds', '+105');
    assert.deepEqual(await pressedIds(page), ['ln-pick-g1-spread']);
    assert.match(await page.locator('#ln-out tr.ln-differ').innerText(), /Team A wins by 3[\s\S]*Win \+\$80\.00[\s\S]*Loss −\$100\.00/);

    // Typed Line A after a tap: unpresses, default status, values kept.
    await page.fill('#ln-a', '-2');
    assert.deepEqual(await pressedIds(page), []);
    assert.equal(await page.textContent('#ln-board-status'), 'Or skip this and type your own lines below.');
    assert.equal(await val(page, '#ln-a'), '-2');
    // Typed Price A also unpresses.
    await page.click('#ln-pick-g1-spread');
    assert.equal(await val(page, '#ln-a'), M + '2.5', 're-tap resets the edited Line A');
    assert.equal(await val(page, '#ln-b'), M + '3.5', 'Line B kept');
    await page.fill('#ln-a-odds', '-120');
    assert.deepEqual(await pressedIds(page), []);

    // Tap a spread, then switch Bet to Over: honest total error, nothing pressed.
    await page.fill('#ln-b', ''); await page.fill('#ln-b-odds', '');
    await page.click('#ln-pick-g2-spread');
    assert.equal(await page.$$eval('#lines-card [aria-invalid]', (e) => e.length), 0, 'tap with empty B shows no errors');
    assert.equal((await page.textContent('#ln-out')).trim(), 'Type two lines and their prices to see where they differ.');
    await page.selectOption('#ln-kind', 'over');
    assert.deepEqual(await pressedIds(page), []);
    assert.equal(await val(page, '#ln-a'), '+3.5');
    assert.ok((await page.textContent('#ln-out')).includes(C.LINE_ERROR_TOTAL));
    assert.equal(await page.getAttribute('#ln-a', 'aria-invalid'), 'true');

    // Every one of the 9 buttons fills the right values, one pressed at a time.
    for (const [id, , price, , kind, box] of TABLE) {
      await page.click('#ln-pick-' + id);
      assert.equal(await val(page, '#ln-kind'), kind, id);
      assert.equal(await val(page, '#ln-a'), box, id);
      assert.equal(await val(page, '#ln-a-odds'), sign(price), id);
      assert.deepEqual(await pressedIds(page), ['ln-pick-' + id]);
    }
    // Clicking the inner % span still works (event delegation via closest()).
    await page.click('#ln-pick-g1-over .be');
    assert.deepEqual(await pressedIds(page), ['ln-pick-g1-over']);

    // Nothing saved, nothing in the slip, no requests, no errors.
    assert.equal(requests.length, reqBefore, 'no requests: ' + requests.slice(reqBefore).join(', '));
    assert.equal(await page.evaluate(() => JSON.stringify(Object.assign({}, localStorage))), storeBefore);
    assert.equal(await page.textContent('#slip-count'), slipBefore);
    assert.equal(await page.isHidden('#slip-pill'), true);
    assert.deepEqual(errors, []);
    await context.close();
  } finally { await browser.close(); }
});

test('E11b Tess browser: keyboard-only Tab order from the intro terms through the board to Bet; Enter and Space', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { context, page, errors } = await openCalc(browser, 1280);
    await page.locator('.ln-board-intro .term[data-term="spread"]').focus();
    const order = [await page.evaluate(() => document.activeElement.getAttribute('data-term') || document.activeElement.id)];
    for (let i = 0; i < 15; i++) {
      await page.keyboard.press('Tab');
      order.push(await page.evaluate(() => document.activeElement.getAttribute('data-term') || document.activeElement.id));
    }
    assert.deepEqual(order, ['spread', 'total', ...TABLE.map((r) => 'ln-pick-' + r[0]), 'ln-kind', 'ln-a', 'ln-a-odds', 'ln-b', 'ln-b-odds']);

    // Shift+Tab back onto HBR +3.5 and press Enter, then Tab to Over 41 and press Space.
    await page.locator('#ln-pick-g1-under').focus();
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'ln-pick-g2-spread');
    const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle + '|' + s.outlineColor + '|' + parseFloat(s.outlineWidth); });
    assert.match(ring, /^solid\|rgb\(163, 255, 18\)\|[1-9]/, 'lime ring visible: ' + ring);
    await page.keyboard.press('Enter');
    assert.deepEqual([await val(page, '#ln-kind'), await val(page, '#ln-a'), await val(page, '#ln-a-odds')], ['spread', '+3.5', M + '130']);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'ln-b');
    assert.equal(await page.textContent('#ln-board-status'), 'Line A is HBR +3.5 at ' + M + '130. HBR is Team A. Now type a nearby Line B, like +2.5, and its price.');
    await page.locator('#ln-pick-g2-spread').focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    assert.deepEqual([await val(page, '#ln-kind'), await val(page, '#ln-a'), await val(page, '#ln-a-odds')], ['over', '41', M + '105']);
    assert.deepEqual(await pressedIds(page), ['ln-pick-g2-over']);
    // Keyboard typing after the tap: user types B with the keyboard only.
    await page.keyboard.type('40.5'); await page.keyboard.press('Tab'); await page.keyboard.type('-125');
    assert.equal(await page.locator('#ln-out table.lines-table').count(), 1);
    assert.deepEqual(errors, []);
    await context.close();
  } finally { await browser.close(); }
});

test('E11b Tess browser: 320 / 390 / 1280 widths, no sideways scroll, 44px targets, columns, tag inside the card', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    for (const [width, cols] of [[320, 2], [390, 3], [1280, 3]]) {
      const { context, page, errors } = await openCalc(browser, width);
      await page.click('#ln-pick-g3-under'); // pressed state shows the tag
      const fits = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth, document.body.scrollWidth]);
      assert.ok(fits[0] <= fits[1] && fits[2] <= fits[1], width + ': ' + fits.join('/'));
      const card = await page.$eval('#lines-card', (e) => [e.scrollWidth, e.clientWidth]);
      assert.ok(card[0] <= card[1], width + ' card overflow ' + card.join('/'));
      const small = await page.$$eval('#lines-card .ln-pick, .ln-board-intro .term', (els) => els.map((e) => e.id + ':' + e.getBoundingClientRect().height).filter((s) => parseFloat(s.split(':').pop()) < 44));
      assert.deepEqual(small, [], width);
      const tops = await page.$$eval('.ln-game:first-child .ln-pick', (els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
      assert.equal(new Set(tops).size, cols === 3 ? 1 : 2, width + ' rows ' + tops);
      if (cols === 2) assert.equal(tops[0], tops[1], 'Spread + Over share a row at 320');
      // The Line A tag is visible and not clipped outside the card.
      const tag = await page.$eval('#ln-pick-g3-under .ln-pick-tag', (t) => { const r = t.getBoundingClientRect(), c = document.getElementById('lines-card').getBoundingClientRect(); return [getComputedStyle(t).display, r.right <= c.right, r.left >= c.left, r.height > 0]; });
      assert.deepEqual(tag, ['block', true, true, true], width);
      // Line 1 and line 2 of every button stay inside the button.
      const spill = await page.$$eval('.ln-pick', (els) => els.filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.id));
      assert.deepEqual(spill, [], width);
      // Line text and price text each render as exactly one line, the % sits on the same line as its price,
      // and neither runs past the button's padding (nowrap must not hide clipped text).
      const bad = await page.$$eval('.ln-pick', (els) => els.flatMap((b) => {
        const box = b.getBoundingClientRect(), cs = getComputedStyle(b), inner = [box.left + parseFloat(cs.paddingLeft), box.right - parseFloat(cs.paddingRight)];
        const out = [];
        for (const sel of ['.ln-pick-line', '.ln-pick-price']) {
          const el = b.querySelector(sel), r = document.createRange(); r.selectNodeContents(el);
          const lines = new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top)));
          const er = el.getBoundingClientRect();
          if (lines.size !== 1) out.push(b.id + sel + ' lines=' + lines.size);
          if (er.left < inner[0] - 0.5 || er.right > inner[1] + 0.5) out.push(b.id + sel + ' overflows ' + er.right.toFixed(1) + '>' + inner[1].toFixed(1));
        }
        const pr = b.querySelector('.ln-pick-price').getBoundingClientRect(), pe = b.querySelector('.ln-pick-price .be').getBoundingClientRect();
        if (Math.abs(pe.top - pr.top) > 2 || pe.height > pr.height + 1) out.push(b.id + ' % split from price');
        return out;
      }));
      assert.deepEqual(bad, [], width);
      const fonts = await page.$eval('#ln-pick-g1-spread', (b) => [getComputedStyle(b.querySelector('.ln-pick-line')).fontSize, getComputedStyle(b.querySelector('.be')).fontSize]);
      assert.deepEqual(fonts, width < 480 ? ['14px', '12px'] : ['15px', '13px'], width);
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally { await browser.close(); }
});

test('E11b Tess browser: localStorage blocked: the board still works, no page errors', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { context, page, errors } = await openCalc(browser, 390, { blockStorage: true });
    assert.equal(await page.evaluate(() => { try { localStorage.length; return 'open'; } catch (e) { return 'blocked'; } }), 'blocked');
    await page.click('#ln-pick-g1-over');
    assert.deepEqual([await val(page, '#ln-kind'), await val(page, '#ln-a'), await val(page, '#ln-a-odds')], ['over', '44.5', M + '110']);
    await page.fill('#ln-b', '45'); await page.fill('#ln-b-odds', '-120');
    assert.equal(await page.locator('#ln-out table.lines-table').count(), 1);
    assert.deepEqual(errors, []);
    await context.close();
  } finally { await browser.close(); }
});
