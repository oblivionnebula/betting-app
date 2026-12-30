// T54b tester checks (Tess): extra edge cases beyond app/test/t54b-more-bet-words.test.js.
// - nothing else in the glossary changed compared with the commit before T54b (every other word, every old field)
// - every % and $ in the new text is one the app's odds math produces (no stray or mistyped numbers)
// - the "Betting 101 lesson N" references point at lessons that really teach that (and lessons 1 and 4 use those prices)
// - the help sheet shows the new text in full, escaped; index.html grew by under 4 KB
// - browser: every Related word of the five opens with Enter AND with Space, Back returns; double-click / double tap on
//   every Related word opens only that word; the sheet body never scrolls sideways at 320/390/1280;
//   the real Glossary tab search gives the same lists with and without the new text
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
const { LESSONS } = require('../src/lessons.js');
const { buildHtml } = require('../build.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

const T = glossary.TERMS;
const FIVE = ['over-under', 'odds', 'minus-odds', 'plus-odds', 'prop'];
const NEW_FIELDS = ['technical', 'misconception', 'related'];
// T54b's own change, pinned at both ends so later glossary tasks (T54c, T54d, ...) can't break these checks:
// BEFORE = the commit just before T54b, AFTER = T54b itself.
const BEFORE = 'd60487f^';
const AFTER = 'd60487f';
function gitShow(rev, file) {
  try { return execFileSync('git', ['show', rev + ':' + file], { cwd: path.join(__dirname, '..', '..'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return null; }
}
const oldGlossarySrc = gitShow(BEFORE, 'app/src/glossary.js');
const newGlossarySrc = gitShow(AFTER, 'app/src/glossary.js');
const noGit = oldGlossarySrc && newGlossarySrc ? false : 'T54b commits not available in git';
function loadGlossary(src, name) {
  const m = new Module(path.join(__dirname, '..', 'src', name));
  m.filename = m.id; m.paths = Module._nodeModulePaths(path.dirname(m.id));
  m._compile(src, m.id);
  return m.exports.TERMS;
}

test('T54b Tess: T54b itself (d60487f^ -> d60487f) only added the 15 new fields', { skip: noGit }, () => {
  const OLD = loadGlossary(oldGlossarySrc, 'glossary-before-t54b.js');
  const NEW = loadGlossary(newGlossarySrc, 'glossary-t54b.js');
  assert.deepEqual(Object.keys(NEW), Object.keys(OLD), 'same words in the same order');
  Object.keys(NEW).forEach((k) => {
    const now = Object.assign({}, NEW[k]);
    if (FIVE.includes(k)) {
      NEW_FIELDS.forEach((f) => { assert.ok(!(f in OLD[k]), k + ' had no ' + f + ' before'); assert.ok(f in NEW[k], k + ' got ' + f); delete now[f]; });
    }
    assert.deepEqual(now, OLD[k], k + ' unchanged apart from the new fields');
  });
});

test('T54b Tess: the five T54b words still carry their three new fields today', () => {
  FIVE.forEach((k) => {
    ['technical', 'misconception'].forEach((f) => assert.ok(typeof T[k][f] === 'string' && T[k][f].length > 20, k + '.' + f + ' still present'));
    assert.ok(Array.isArray(T[k].related) && T[k].related.length >= 2, k + '.related still present');
    T[k].related.forEach((r) => assert.ok(T[r] && r !== k, k + ' -> ' + r + ' is a real other word'));
  });
});

test('T54b Tess: every % and $ in the new text comes from the app\'s odds math', () => {
  const pct = (a) => odds.formatPct(odds.breakEven(a));
  const expected = {
    'over-under.technical': { pct: [], money: [] },
    'over-under.misconception': { pct: [pct(-115), pct(-105), odds.formatPct(odds.breakEven(-115) + odds.breakEven(-105))], money: [] },
    'odds.technical': { pct: [pct(-110), pct(120)], money: ['$100', '$100', '$100'] },
    'odds.misconception': { pct: [pct(-110), odds.formatPct(2 * odds.breakEven(-110)), '100%'], money: [] },
    'minus-odds.technical': { pct: [pct(-125)], money: ['$100', '$50', '$' + odds.profit(-125, 50)] },
    'minus-odds.misconception': { pct: [pct(-200)], money: [] },
    'plus-odds.technical': { pct: [pct(150)], money: ['$100', '$20', '$' + odds.profit(150, 20)] },
    'plus-odds.misconception': { pct: [pct(250)], money: [] },
    'prop.technical': { pct: [], money: [] },
    'prop.misconception': { pct: [], money: [] },
  };
  assert.deepEqual(expected['odds.technical'].pct, ['52.4%', '45.5%']);
  assert.deepEqual(expected['over-under.misconception'].pct, ['53.5%', '51.2%', '104.7%']);
  assert.deepEqual(expected['minus-odds.technical'].money, ['$100', '$50', '$40']);
  assert.deepEqual(expected['plus-odds.technical'].money, ['$100', '$20', '$30']);
  FIVE.forEach((k) => ['technical', 'misconception'].forEach((f) => {
    const t = T[k][f];
    assert.deepEqual(t.match(/\d+(\.\d+)?%/g) || [], expected[k + '.' + f].pct, k + '.' + f + ' percentages');
    assert.deepEqual(t.match(/\$\d+/g) || [], expected[k + '.' + f].money, k + '.' + f + ' dollar amounts');
  }));
  // The worked formulas in the text, re-done by hand with the app's numbers.
  assert.ok(T['minus-odds'].technical.includes('125 ÷ 225'), '125 + 100 = 225');
  assert.ok(T['plus-odds'].technical.includes('100 ÷ 250'), '150 + 100 = 250');
  assert.equal(odds.profit(-200, 200) * 2, 200, '−200: one $200 loss = two $100 wins');
  assert.equal(odds.breakEven(-110) > 0.5 && odds.breakEven(120) < 0.5, true);
  // The −115 / −105 pair: the two break-evens really do add to more than 100%.
  assert.ok(odds.breakEven(-115) + odds.breakEven(-105) > 1);
  // Whole-number line 62: exactly 62 is a push; 62.5 line: 63 Over, 62 Under.
  assert.ok(T['over-under'].technical.includes('exactly 62 is a push'));
});

test('T54b Tess: "Betting 101 lesson N" references point at the right lessons', () => {
  const refs = {};
  FIVE.forEach((k) => {
    const m = T[k].misconception.match(/Betting 101 lessons? ([\d ,and]+)\)/);
    assert.ok(m, k + ' names its lessons');
    refs[k] = m[1].match(/\d+/g).map(Number);
  });
  assert.deepEqual(refs, { 'over-under': [4, 6], odds: [1, 6], 'minus-odds': [1, 2], 'plus-odds': [1, 2], prop: [4, 17] });
  const id = (n) => LESSONS[n - 1].id;
  assert.equal(id(1), 'american-odds');
  assert.equal(id(2), 'moneyline');
  assert.equal(id(4), 'props');
  assert.equal(id(6), 'implied-vig');
  assert.equal(id(17), 'prop-averages');
  const s = (n) => JSON.stringify(LESSONS[n - 1]);
  assert.ok(s(4).includes('−115') && s(4).includes('−105'), 'lesson 4 uses the −115 / −105 prices');
  assert.ok(s(1).includes('−200') && s(1).includes('+250'), 'lesson 1 uses −200 and +250');
});

test('T54b Tess: the help sheet shows the new text in full, escaped, with no stray markup', () => {
  FIVE.forEach((k) => {
    const h = render.renderHelpEntry(k);
    ['technical', 'misconception'].forEach((f) => {
      assert.ok(h.includes(render.esc(T[k][f])), k + '.' + f + ' shown in full');
    });
    assert.ok(!/\[\[|\]\]|undefined|NaN/.test(h), k + ' no leftovers');
    assert.equal((h.match(/class="eyebrow">The exact meaning</g) || []).length, 1, k + ' one exact meaning');
    assert.equal((h.match(/data-open-term="/g) || []).length >= T[k].related.length, true);
  });
});

test('T54b Tess: T54b itself (d60487f^ -> d60487f) grew index.html by under 4 KB and put the new text in it', { skip: noGit }, () => {
  const before = gitShow(BEFORE, 'app/index.html');
  const after = gitShow(AFTER, 'app/index.html');
  assert.ok(before && after, 'index.html at both commits');
  const grew = Buffer.byteLength(after) - Buffer.byteLength(before);
  assert.ok(grew > 0 && grew < 4096, 'grew by ' + grew + ' bytes');
  const NEW = loadGlossary(newGlossarySrc, 'glossary-t54b.js');
  FIVE.forEach((k) => assert.ok(after.includes(JSON.stringify(NEW[k].technical).slice(1, 30)) || after.includes(NEW[k].technical.slice(0, 30).replace(/'/g, "\\'")), k + ' text in index.html'));
});

// ---- Browser ----
let FILE, srv, browser;
async function setup() {
  if (browser) return;
  FILE = path.join(__dirname, '..', '.test-t54bt-' + process.pid + '.html');
  fs.writeFileSync(FILE, buildHtml({ dataFile: path.join(__dirname, 'fixtures', 'app-data.json'), ufcDir: path.join(__dirname, 'fixtures', 'ufc') }));
  srv = await startServer();
  browser = await playwright.chromium.launch();
}
test.after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.close();
  if (FILE) { try { fs.unlinkSync(FILE); } catch (e) { /* gone */ } }
});

async function open(width, touch) {
  await setup();
  const opts = { viewport: { width, height: 800 } };
  if (touch) Object.assign(opts, { hasTouch: true, isMobile: true });
  const ctx = await browser.newContext(opts);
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
  test('T54b Tess ' + width + 'px: Enter and Space open every Related word of the five; Back returns; nothing scrolls sideways', { skip, timeout: 180000 }, async () => {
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

  test('T54b Tess ' + width + 'px: double-click on every Related word of the five opens only that word', { skip, timeout: 180000 }, async () => {
    const { ctx, p } = await open(width);
    try {
      for (const k of FIVE) {
        for (const r of T[k].related) {
          await openFromGlossary(p, k);
          await related(p, r).dblclick();
          assert.ok(await sheetOpen(p), k + ' -> dblclick ' + r + ': sheet still open');
          assert.match(await title(p), re(r), k + ' -> dblclick ' + r);
          // One Back press returns to the word we came from (the 2nd click did not push another sheet).
          await p.locator('#sheet-back').click();
          assert.match(await title(p), re(k), k + ' -> ' + r + ' -> Back');
        }
      }
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}

test('T54b Tess 390px touch: double tap on every Related word of the five opens only that word', { skip, timeout: 180000 }, async () => {
  const { ctx, p } = await open(390, true);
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

// Acceptance 4 through the real Glossary tab: same words, lessons and myths listed with and without the new text.
test('T54b Tess browser: Glossary tab search lists the same results with and without the new text', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await open(390);
  try {
    await p.evaluate(() => window.BL.ui.selectTab('glossary'));
    const queries = ['odds', 'over', 'under', 'prop', 'minus', 'ODDS', '  over  ', '', 'sportsbook', 'cut', 'touchdown', '%', '−'];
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
    assert.ok(now.odds.words.includes('odds') && now.over.words.includes('over-under') && now.prop.words.includes('prop'));
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});
