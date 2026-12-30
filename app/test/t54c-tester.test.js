// T54c tester checks (Tess): extra edge cases beyond app/test/t54c-line-stake-payout-words.test.js.
// - T54c's own change (d8cc80a -> c8232f2), pinned at BOTH ends so later glossary tasks can't break it:
//   only glossary.js, index.html and the new test changed; index.html grew by under 4 KB and carries the new text
// - today: the five words still carry their three fields
// - every $ amount, price and number in the new text is accounted for by the app's own odds / grading math
// - both sides (Over and Under) grade the line / half-point examples the way the text says
// - the "Betting 101 lesson N" references point at lessons that really teach that
// - search: strings that only appear in the new text (e.g. "$45.45", "made-up") find nothing new
// - browser: every Related word of the five opens with Enter AND Space, Back returns; double-click and double tap open
//   only that word; nothing scrolls sideways at 320/390/1280; on a short 320x568 screen the bottom of every sheet
//   (the last Related word) can be scrolled to and opened; the real Glossary tab search is unchanged
// Browser checks are served over http by test/serve.js; every outside request is blocked. Fixture data only. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const { execFileSync } = require('child_process');
const glossary = require('../src/glossary.js');
const render = require('../src/render.js');
const odds = require('../src/odds.js');
const grading = require('../src/grading.js');
const S = require('../src/library-search.js');
const { LESSONS } = require('../src/lessons.js');
const { buildHtml } = require('../build.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

const T = glossary.TERMS;
const FIVE = ['line', 'half-point', 'stake', 'payout', 'hit-miss'];
const NEW_FIELDS = ['technical', 'misconception', 'related'];
const TEXT_FIELDS = ['technical', 'misconception'];

// T54c's own change, pinned at both ends.
const BEFORE = 'd8cc80a';
const AFTER = 'c8232f2';
const ROOT = path.join(__dirname, '..', '..');
function git(args) {
  try { return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return null; }
}
const gitShow = (rev, file) => git(['show', rev + ':' + file]);
const newGlossarySrc = gitShow(AFTER, 'app/src/glossary.js');
const noGit = newGlossarySrc && gitShow(BEFORE, 'app/src/glossary.js') ? false : 'T54c commits not available in git';
function loadGlossary(src, name) {
  const m = new Module(path.join(__dirname, '..', 'src', name));
  m.filename = m.id; m.paths = Module._nodeModulePaths(path.dirname(m.id));
  m._compile(src, m.id);
  return m.exports.TERMS;
}

test('T54c Tess: T54c itself (d8cc80a -> c8232f2) changed only glossary.js, index.html and its new test', { skip: noGit }, () => {
  const files = git(['diff', '--name-only', BEFORE, AFTER]).trim().split('\n').sort();
  assert.deepEqual(files, ['app/index.html', 'app/src/glossary.js', 'app/test/t54c-line-stake-payout-words.test.js']);
});

test('T54c Tess: T54c itself (d8cc80a -> c8232f2) grew index.html by under 4 KB and put the new text in it', { skip: noGit }, () => {
  const before = gitShow(BEFORE, 'app/index.html');
  const after = gitShow(AFTER, 'app/index.html');
  assert.ok(before && after, 'index.html at both commits');
  const grew = Buffer.byteLength(after) - Buffer.byteLength(before);
  assert.ok(grew > 0 && grew < 4096, 'grew by ' + grew + ' bytes');
  const NEW = loadGlossary(newGlossarySrc, 'glossary-t54c-tess.js');
  FIVE.forEach((k) => TEXT_FIELDS.forEach((f) => {
    const t = NEW[k][f];
    assert.ok(after.includes(t.slice(0, 40).replace(/'/g, "\\'")) || after.includes(JSON.stringify(t).slice(1, 40)), k + '.' + f + ' in index.html');
  }));
});

test('T54c Tess: the five T54c words still carry their three new fields today', () => {
  FIVE.forEach((k) => {
    TEXT_FIELDS.forEach((f) => assert.ok(typeof T[k][f] === 'string' && T[k][f].length > 20, k + '.' + f + ' still present'));
    assert.ok(Array.isArray(T[k].related) && T[k].related.length >= 2, k + '.related still present');
    T[k].related.forEach((r) => assert.ok(T[r] && r !== k && r !== 'pass', k + ' -> ' + r + ' is a real other word'));
  });
});

test('T54c Tess: every $ amount and price in the new text comes from the app\'s odds math', () => {
  const m = (n) => odds.formatMoney(n).replace(/\.00$/, '');
  const p = (a, s) => m(odds.profit(a, s));
  const back = (a, s) => m(s + Math.round(odds.profit(a, s) * 100) / 100);
  const expected = {
    'line.technical': [], 'line.misconception': [],
    'half-point.technical': [], 'half-point.misconception': [],
    'stake.technical': ['$50', p(-110, 50), back(-110, 50)],
    'stake.misconception': [m(odds.profit(-110, 110)), '$11', p(-110, 11), '$50', p(-110, 50)],
    'payout.technical': ['$100', back(120, 100), '$100', p(120, 100), '$100', back(-110, 100), '$100', p(-110, 100), '$0'],
    'payout.misconception': ['$100', back(-110, 100), p(-110, 100)],
    'hit-miss.technical': [], 'hit-miss.misconception': [],
  };
  // Hand check of the app's math.
  assert.deepEqual(expected['stake.technical'], ['$50', '$45.45', '$95.45']);
  assert.deepEqual(expected['stake.misconception'], ['$100', '$11', '$10', '$50', '$45.45']);
  assert.deepEqual(expected['payout.technical'], ['$100', '$220', '$100', '$120', '$100', '$190.91', '$100', '$90.91', '$0']);
  FIVE.forEach((k) => TEXT_FIELDS.forEach((f) => {
    const t = T[k][f];
    assert.deepEqual(t.match(/\$\d+(?:\.\d+)?/g) || [], expected[k + '.' + f], k + '.' + f + ' dollar amounts');
    // Only the two made-up prices of the spec, written with the typographic minus.
    (t.match(/[+−-]\d{3}\b/g) || []).forEach((pr) => assert.ok(['−110', '+120'].includes(pr), k + '.' + f + ' price ' + pr));
    (t.match(/[+−]\d{3}\b/g) || []).forEach((pr) => assert.ok(odds.isValidAmericanOdds ? odds.isValidAmericanOdds(Number(pr.replace('−', '-'))) : true, pr + ' is valid odds'));
    assert.ok(!/\d\.\d{3}/.test(t), k + '.' + f + ' no unrounded cents');
  }));
  // "−110 is the price per $100 of profit": risk $110 to win $100.
  assert.equal(odds.profit(-110, 110), 100);
});

test('T54c Tess: every other number in the line, half-point and hit / miss text is one the examples grade', () => {
  assert.deepEqual(T.line.technical.match(/\d+(?:\.\d+)?/g), ['62.5', '64.5', '63']);
  assert.deepEqual(T['half-point'].technical.match(/\d+(?:\.\d+)?/g), ['5', '4.5', '5', '4', '3.5', '3', '3']);
  assert.equal(T['hit-miss'].technical.match(/\d/g), null);
  // "Over wins above it, Under below it" — both sides, with the app's grading.
  assert.equal(grading.gradeVsLine(63, 62.5, 'under'), 'miss');
  assert.equal(grading.gradeVsLine(63, 64.5, 'under'), 'hit');
  assert.equal(grading.gradeVsLine(5, 4.5, 'under'), 'miss');
  assert.equal(grading.gradeVsLine(4, 4.5, 'under'), 'hit');
  // "can never land exactly on a .5 line": a whole-number stat never pushes on a .5 line, either side.
  for (let v = 0; v <= 200; v++) {
    ['over', 'under'].forEach((side) => assert.notEqual(grading.gradeVsLine(v, 62.5, side), 'push'));
  }
  // Whole-number line: landing on it is a push for both sides.
  assert.equal(grading.gradeVsLine(3, 3, 'under'), 'push');
  assert.equal(grading.gradeVsLine(undefined, 3, 'under'), 'no-data');
  // Spread: Team B loses by exactly 3 (margin −3). +3.5 → +0.5 (win), +3 → 0 (push), so half a point decides the bet.
  const spread = (margin, pts) => (margin + pts > 0 ? 'win' : margin + pts === 0 ? 'push' : 'loss');
  assert.equal(spread(-3, 3.5), 'win');
  assert.equal(spread(-3, 3), 'push');
  // Hit rate leaves out pushes, missing stats and different-role games.
  const r = grading.historicalRecord([{ value: 70 }, { value: 50 }, { value: 62 }, { value: null }, { value: 90, comparable_role: false }], 62, 'over');
  assert.deepEqual([r.hits, r.misses, r.pushes, r.noData, r.notComparable], [1, 1, 1, 1, 1]);
  assert.equal(r.hitRate, 0.5);
});

test('T54c Tess: "Betting 101 lesson N" references point at lessons that teach that', () => {
  const s = (n) => JSON.stringify(LESSONS[n - 1]);
  assert.equal(LESSONS[0].id, 'american-odds');
  assert.ok(s(1).includes('[[stake|stake]]') && s(1).includes('−110'), 'lesson 1: stake and −110');
  assert.equal(LESSONS[2].id, 'spreads-totals');
  assert.ok(s(3).includes('Lines ending in .5 can\'t tie'), 'lesson 3: .5 lines and push');
  assert.equal(LESSONS[3].id, 'props');
  assert.ok(s(4).includes('[[hit-rate|hit rate]]'), 'lesson 4: hit rate');
  assert.equal(LESSONS[7].id, 'line-shopping');
  assert.ok(s(8).includes('Team B +3.5 wins, but Team B +3 only'), 'lesson 8: half a point');
  assert.equal(LESSONS[12].id, 'line-movement');
  assert.ok(s(13).includes('[[opening-line|opening line]]') && s(13).includes('lines move'), 'lesson 13: lines move');
  assert.equal(LESSONS[16].id, 'prop-averages');
  assert.ok(s(17).includes('today\'s exact [[line|line]], not the lines he had back then'), 'lesson 17: today\'s exact line');
});

test('T54c Tess: help sheets show the new text escaped, once each, and every Related word renders cleanly', () => {
  FIVE.forEach((k) => {
    const h = render.renderHelpEntry(k);
    TEXT_FIELDS.forEach((f) => assert.ok(h.includes(render.esc(T[k][f])), k + '.' + f + ' shown in full, escaped'));
    assert.ok(!/\[\[|\]\]|undefined|NaN/.test(h), k + ' no leftovers');
    ['The exact meaning', 'Common mix-up', 'Related words'].forEach((hd) => assert.equal((h.match(new RegExp('class="eyebrow">' + hd + '<', 'g')) || []).length, 1, k + ' one ' + hd));
    assert.ok(!h.includes('data-open-term="' + k + '"'), k + ' does not link to itself');
    T[k].related.forEach((r) => {
      const hr = render.renderHelpEntry(r);
      assert.ok(hr.length > 100 && !/undefined|NaN/.test(hr), k + ' -> ' + r + ' renders');
    });
  });
});

test('T54c Tess: search ignores strings that only live in the new text', () => {
  const stripped = {};
  Object.keys(T).forEach((k) => {
    const copy = Object.assign({}, T[k]);
    if (FIVE.includes(k)) NEW_FIELDS.forEach((f) => delete copy[f]);
    stripped[k] = copy;
  });
  ['$45.45', '45.45', '95.45', '190.91', 'made-up', 'whole-number', 'kickoff', 'receiving yards', 'Team B', 'profit', 'Hit / miss', 'half', '.5', '−110', '', '   ', 'LINE', 'Stake']
    .forEach((q) => {
      const now = S.search(q, { terms: T, findTerm: glossary.findTerm, lessons: LESSONS });
      const before = S.search(q, { terms: stripped, findTerm: glossary.findTerm, lessons: LESSONS });
      assert.deepEqual(now, before, 'library search: ' + JSON.stringify(q));
    });
});

// ---- Browser ----
let FILE, srv, browser;
async function setup() {
  if (browser) return;
  FILE = path.join(__dirname, '..', '.test-t54ct-' + process.pid + '.html');
  fs.writeFileSync(FILE, buildHtml({ dataFile: path.join(__dirname, 'fixtures', 'app-data.json'), ufcDir: path.join(__dirname, 'fixtures', 'ufc') }));
  srv = await startServer();
  browser = await playwright.chromium.launch();
}
test.after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.close();
  if (FILE) { try { fs.unlinkSync(FILE); } catch (e) { /* gone */ } }
});

async function open(width, opts) {
  await setup();
  opts = opts || {};
  const ctxOpts = { viewport: { width, height: opts.height || 800 } };
  if (opts.touch) Object.assign(ctxOpts, { hasTouch: true, isMobile: true });
  const ctx = await browser.newContext(ctxOpts);
  await ctx.route('**/*', (r) => (srv.isOwn(r.request().url()) ? r.continue() : r.abort()));
  await ctx.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); localStorage.setItem('fts-tip-dismissed', '1'); } catch (e) { /* none */ } });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(String(e)));
  await p.goto(srv.urlFor(FILE));
  return { ctx, p };
}
const title = async (p) => (await p.textContent('#sheet-title')).trim();
const re = (k) => new RegExp('^' + T[k].term.replace(/[()/.]/g, '\\$&') + '$');
const related = (p, k) => p.locator('#sheet-body .gloss-related .word[data-open-term="' + k + '"]');
const sheetOpen = (p) => p.evaluate(() => !document.getElementById('sheet-backdrop').hidden);
async function openFromGlossary(p, k) {
  if (await sheetOpen(p)) await p.evaluate(() => window.BL.ui.closeSheet());
  await p.evaluate(() => window.BL.ui.selectTab('glossary'));
  await p.fill('#gloss-search', '');
  await p.locator('.gloss-item[data-open-term="' + k + '"]').evaluate((el) => el.click());
  assert.match(await title(p), re(k));
}
async function fits(p, where) {
  const f = await p.evaluate(() => {
    const b = document.getElementById('sheet-body');
    return { page: document.documentElement.scrollWidth <= window.innerWidth, body: b.scrollWidth <= b.clientWidth + 1 };
  });
  assert.ok(f.page, where + ': page scrolls sideways');
  assert.ok(f.body, where + ': sheet body scrolls sideways');
}

for (const width of [320, 390, 1280]) {
  test('T54c Tess ' + width + 'px: Enter and Space open every Related word of the five; Back returns; nothing scrolls sideways', { skip, timeout: 240000 }, async () => {
    const { ctx, p } = await open(width);
    try {
      for (const k of FIVE) {
        for (const key of ['Enter', 'Space']) {
          for (const r of T[k].related) {
            await openFromGlossary(p, k);
            await fits(p, k);
            await related(p, r).focus();
            await p.keyboard.press(key);
            assert.match(await title(p), re(r), k + ' -> ' + key + ' on ' + r);
            await fits(p, k + ' -> ' + r);
            assert.ok(await p.locator('#sheet-back').isVisible(), k + ' -> ' + r + ': Back shown');
            await p.locator('#sheet-back').focus();
            await p.keyboard.press('Enter');
            assert.match(await title(p), re(k), k + ' -> ' + r + ' -> Back');
          }
        }
      }
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T54c Tess ' + width + 'px: double-click on every Related word of the five opens only that word', { skip, timeout: 180000 }, async () => {
    const { ctx, p } = await open(width);
    try {
      for (const k of FIVE) {
        for (const r of T[k].related) {
          await openFromGlossary(p, k);
          await related(p, r).dblclick();
          assert.ok(await sheetOpen(p), k + ' -> dblclick ' + r + ': sheet still open');
          assert.match(await title(p), re(r), k + ' -> dblclick ' + r);
          await p.locator('#sheet-back').click();
          assert.match(await title(p), re(k), k + ' -> ' + r + ' -> one Back returns');
        }
      }
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}

test('T54c Tess 390px touch: double tap on every Related word of the five opens only that word', { skip, timeout: 180000 }, async () => {
  const { ctx, p } = await open(390, { touch: true });
  try {
    for (const k of FIVE) {
      for (const r of T[k].related) {
        await openFromGlossary(p, k);
        const w = related(p, r);
        await w.evaluate((e) => e.scrollIntoView({ block: 'center' }));
        const b = await w.boundingBox();
        await p.waitForTimeout(600);
        await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
        await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
        await p.waitForTimeout(40);
        assert.ok(await sheetOpen(p), k + ' -> double tap ' + r + ': sheet still open');
        assert.match(await title(p), re(r), k + ' -> double tap ' + r);
      }
    }
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});

// The longer sheets on a small phone: the bottom of each sheet (last Related word) must still be reachable and tappable.
test('T54c Tess 320x568: the bottom of every longer sheet can be scrolled to and its last Related word opened', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await open(320, { height: 568 });
  try {
    for (const k of FIVE) {
      await openFromGlossary(p, k);
      await fits(p, k + ' at 320x568');
      const last = T[k].related[T[k].related.length - 1];
      const w = related(p, last);
      await w.scrollIntoViewIfNeeded();
      const b = await w.boundingBox();
      assert.ok(b && b.y >= 0 && b.y + b.height <= 568, k + ': last Related word inside the screen after scrolling');
      const hit = await p.evaluate(({ x, y, key }) => { const el = document.elementFromPoint(x, y); return !!el && !!el.closest('[data-open-term="' + key + '"]'); }, { x: b.x + b.width / 2, y: b.y + b.height / 2, key: last });
      assert.ok(hit, k + ': last Related word not covered by anything');
      await w.click();
      assert.match(await title(p), re(last), k + ' -> ' + last);
    }
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});

// Acceptance 4 through the real Glossary tab: same words, lessons and myths with and without the new text.
test('T54c Tess browser: Glossary tab search lists the same results with and without the new text', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await open(390);
  try {
    await p.evaluate(() => window.BL.ui.selectTab('glossary'));
    const queries = ['line', 'hook', 'stake', 'payout', 'hit', 'miss', 'LINE', '  stake  ', '', '.5', '45.45', 'made-up', 'profit', 'Team B', 'kickoff', 'half'];
    const list = async (q) => {
      await p.fill('#gloss-search', q);
      return p.evaluate(() => ({
        words: [...document.querySelectorAll('#gloss-list [data-open-term]')].map((e) => e.dataset.openTerm),
        lessons: [...document.querySelectorAll('#lib-lessons [data-lib-lesson]')].map((e) => e.dataset.libLesson),
        myths: [...document.querySelectorAll('#lib-myths [data-lib-myth]')].map((e) => e.dataset.libMyth),
      }));
    };
    const now = {};
    for (const q of queries) now[q] = await list(q);
    await p.evaluate((args) => {
      args.five.forEach((k) => args.fields.forEach((f) => { delete window.BL.glossary.TERMS[k][f]; }));
    }, { five: FIVE, fields: NEW_FIELDS });
    for (const q of queries) assert.deepEqual(await list(q), now[q], 'search ' + JSON.stringify(q));
    assert.ok(now.stake.words.includes('stake') && now.payout.words.includes('payout') && now.line.words.includes('line') && now.hook.words.includes('half-point'));
    assert.ok(!now['45.45'].words.length && !now['made-up'].words.some((w) => FIVE.includes(w)), 'new-text-only strings find none of the five');
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});
