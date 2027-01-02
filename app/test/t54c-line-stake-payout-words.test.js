// T54c: Line, Half-point line, Stake, Payout and Hit / miss get the E6 sections
// "The exact meaning", "Common mix-up" and "Related words" (spec docs/specs/t54c-line-stake-payout-words.md).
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
const plain = require('../src/plain.js');
const teams = require('../src/teams.js');
const S = require('../src/library-search.js');
const { LESSONS } = require('../src/lessons.js');
const { buildHtml } = require('../build.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

const T = glossary.TERMS;
const FIVE = ['line', 'half-point', 'stake', 'payout', 'hit-miss'];
const T54B = ['over-under', 'odds', 'minus-odds', 'plus-odds', 'prop'];
const NEW_FIELDS = ['technical', 'misconception', 'related'];
const TEXT_FIELDS = ['technical', 'misconception'];

// T54c's own change, pinned at both ends so later glossary tasks (T54d, ...) can't break the history check:
// BEFORE = the T54c spec commit (just before the build), AFTER = the T54c build commit.
const BEFORE = 'd8cc80a';
const AFTER = 'c8232f2';
function gitShow(rev, file) {
  try { return execFileSync('git', ['show', rev + ':' + file], { cwd: path.join(__dirname, '..', '..'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return null; }
}
const oldGlossarySrc = gitShow(BEFORE, 'app/src/glossary.js');
const newGlossarySrc = gitShow(AFTER, 'app/src/glossary.js');
const noGit = oldGlossarySrc && newGlossarySrc ? false : 'T54c commits not available in git';
function loadGlossary(src, name) {
  const m = new Module(path.join(__dirname, '..', 'src', name));
  m.filename = m.id; m.paths = Module._nodeModulePaths(path.dirname(m.id));
  m._compile(src, m.id);
  return m.exports.TERMS;
}

test('T54c: the five words have an exact meaning, a common mix-up and related words (within the size limits)', () => {
  FIVE.forEach((k) => {
    assert.ok(typeof T[k].technical === 'string' && T[k].technical.length > 20, k + '.technical');
    assert.ok(typeof T[k].misconception === 'string' && T[k].misconception.length > 20, k + '.misconception');
    assert.ok(T[k].technical.length <= 320, k + '.technical is ' + T[k].technical.length + ' chars');
    assert.ok(T[k].misconception.length <= 220, k + '.misconception is ' + T[k].misconception.length + ' chars');
    assert.ok(Array.isArray(T[k].related) && T[k].related.length >= 2, k + '.related');
  });
});

test('T54c: related words are real glossary words, not the word itself, not repeated, never Pass', () => {
  FIVE.forEach((k) => {
    T[k].related.forEach((r) => {
      assert.ok(T[r], k + ' -> unknown related word ' + r);
      assert.notEqual(r, k, k + ' relates to itself');
    });
    assert.equal(new Set(T[k].related).size, T[k].related.length, k + ' repeats a related word');
    assert.ok(!T[k].related.includes('pass'), k + ' must not relate to pass');
  });
  assert.deepEqual(T.line.related, ['over-under', 'half-point', 'push', 'spread', 'opening-line']);
  assert.deepEqual(T['half-point'].related, ['push', 'line', 'spread', 'total']);
  assert.deepEqual(T.stake.related, ['payout', 'odds', 'unit', 'bankroll']);
  assert.deepEqual(T.payout.related, ['stake', 'odds', 'combined-odds', 'push']);
  assert.deepEqual(T['hit-miss'].related, ['hit-rate', 'push', 'line']);
});

test('T54c: the help sheet shows the three headings in E6 order (after the story and "On this screen", before the video note)', () => {
  FIVE.forEach((k) => {
    const h = render.renderHelpEntry(k);
    assert.match(h, /<h3 class="eyebrow">The exact meaning<\/h3><p class="gloss-technical">/, k);
    assert.match(h, /<h3 class="eyebrow">Common mix-up<\/h3><p class="gloss-mixup">/, k);
    assert.match(h, /<h3 class="eyebrow">Related words<\/h3><ul class="words gloss-related">/, k);
    assert.ok(h.includes(render.esc(T[k].technical)), k + ' technical shown in full');
    assert.ok(h.includes(render.esc(T[k].misconception)), k + ' mix-up shown in full');
    let last = -1;
    T[k].related.forEach((r) => {
      const at = h.indexOf('<button type="button" class="word" data-open-term="' + r + '">');
      assert.ok(at > last, k + ' -> ' + r + ' in listed order');
      last = at;
    });
    const story = h.indexOf(render.esc(T[k].story));
    const exact = h.indexOf('The exact meaning'), mix = h.indexOf('Common mix-up'), rel = h.indexOf('Related words');
    assert.ok(h.indexOf('On this screen') < exact, k + ': old sections first');
    assert.ok(story >= 0 && story < exact, k + ': story before exact meaning');
    assert.ok(exact < mix && mix < rel, k + ': exact, mix-up, related');
    assert.ok(rel < h.indexOf('Video explainer coming soon'), k + ': related before the video note');
  });
});

test('T54c: numbers match the app\'s own odds and grading math', () => {
  const money = (a, s) => odds.formatMoney(odds.profit(a, s));
  const back = (a, s) => odds.formatMoney(s + Math.round(odds.profit(a, s) * 100) / 100);

  assert.equal(money(-110, 50), '$45.45');
  assert.equal(back(-110, 50), '$95.45');
  assert.ok(T.stake.technical.includes('$50 at −110 wins ' + money(-110, 50) + ', so ' + back(-110, 50) + ' comes back'));

  assert.equal(odds.profit(-110, 11), 10);
  const m = T.stake.misconception;
  assert.ok(m.includes('stake $11 to win $' + odds.profit(-110, 11)), 'stake $11 to win $10');
  assert.ok(m.includes('$50 to win ' + money(-110, 50)), '$50 to win $45.45');

  assert.equal(odds.profit(120, 100), 120);
  assert.equal(odds.formatMoney(100 + odds.profit(120, 100)), '$220.00');
  assert.equal(money(-110, 100), '$90.91');
  assert.equal(back(-110, 100), '$190.91');
  const pt = T.payout.technical;
  assert.ok(pt.includes('$100 at +120 pays $' + (100 + odds.profit(120, 100)) + ' ($100 + $120 profit)'));
  assert.ok(pt.includes('$100 at −110 pays ' + back(-110, 100) + ' ($100 + ' + money(-110, 100) + ')'));
  const pm = T.payout.misconception;
  assert.ok(pm.includes('$100 at −110 is ' + back(-110, 100) + ' back but ' + money(-110, 100) + ' profit'));
  // Same numbers as the existing Payout formula and story.
  assert.ok(T.payout.formula.includes('$190.91') && T.payout.story.includes('$220'));

  // The line and half-point examples grade the same way as the app's own grading.
  assert.equal(grading.gradeVsLine(63, 62.5, 'over'), 'hit');
  assert.equal(grading.gradeVsLine(63, 64.5, 'over'), 'miss');
  assert.equal(grading.gradeVsLine(5, 4.5, 'over'), 'hit');
  assert.equal(grading.gradeVsLine(4, 4.5, 'over'), 'miss');
  assert.equal(grading.gradeVsLine(3, 3, 'over'), 'push');
  assert.equal(grading.gradeVsLine(null, 4.5, 'over'), 'no-data');
  assert.ok(T.line.technical.includes('Over 62.5 and Over 64.5') && T.line.technical.includes('63-yard game wins the first and loses the second'));
  assert.ok(T['half-point'].technical.includes('5 is Over and 4 is Under'));
  // Team B loses by 3: +3.5 → −3 + 3.5 = 0.5 > 0 (win); +3 → 0 (push).
  assert.ok(-3 + 3.5 > 0 && -3 + 3 === 0);
  assert.ok(T['half-point'].technical.includes('+3.5 wins if Team B loses by exactly 3; Team B +3 would only push'));
});

test('T54c: hit / miss text matches the grading rules (whole-number push, no data, hit rate = hits ÷ (hits + misses))', () => {
  const rows = [{ value: 5 }, { value: 4 }, { value: 5 }, { value: null }];
  const r = grading.historicalRecord(rows, 5, 'over');
  assert.equal(r.pushes, 2);
  assert.equal(r.noData, 1);
  assert.equal(r.hits + r.misses, 1);
  const t = T['hit-miss'].technical;
  ['Hit if the bet would have won', 'Miss if it would have lost', 'exactly on a whole-number line', 'No data if the stat is missing', 'Only hits and misses count toward the hit rate']
    .forEach((s) => assert.ok(t.includes(s), s));
});

test('T54c: "Betting 101 lesson N" references point at real lessons', () => {
  const refs = {};
  FIVE.forEach((k) => {
    const m = T[k].misconception.match(/Betting 101 lessons? ([\d ,and]+)\)/);
    assert.ok(m, k + ' names its lessons');
    refs[k] = m[1].match(/\d+/g).map(Number);
    refs[k].forEach((n) => assert.ok(LESSONS[n - 1], k + ': lesson ' + n + ' exists'));
  });
  assert.deepEqual(refs, { line: [13, 17], 'half-point': [3, 8], stake: [1], payout: [1], 'hit-miss': [4, 17] });
});

test('T54c: text hygiene (made-up, no real teams, typographic minus, clean endings)', () => {
  const hasNumbers = /[+−-]\d{3}\b|\d+\.5\b/;
  const realNames = [];
  Object.keys(teams.TEAMS).forEach((code) => {
    const full = teams.TEAMS[code][0];
    realNames.push(full, full.split(' ').slice(-1)[0]);
  });
  FIVE.forEach((k) => {
    TEXT_FIELDS.forEach((f) => {
      const t = T[k][f];
      const where = k + '.' + f;
      if (hasNumbers.test(t)) assert.match(t, /made-up/i, where + ' example must say made-up');
      realNames.forEach((n) => assert.ok(!new RegExp('\\b' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(t), where + ' names ' + n));
      assert.ok(!/(^|[\s(])-\d/.test(t), where + ' uses "-" for a minus price');
      assert.ok(!/undefined|NaN|  /.test(t), where + ' has undefined/NaN/double space');
      assert.match(t, /[.)]$/, where + ' ends with . or )');
    });
  });
});

test('T54c: no promise words in the new text', () => {
  FIVE.forEach((k) => {
    TEXT_FIELDS.forEach((f) => assert.equal(plain.bannedIn(T[k][f]), null, k + '.' + f));
  });
});

// Acceptance 4: search reads term, aliases and short meaning only, so the new text adds no results.
test('T54c: Glossary tab and library search give the same results with or without the new text', () => {
  const stripped = {};
  Object.keys(T).forEach((k) => {
    const copy = Object.assign({}, T[k]);
    if (FIVE.includes(k)) NEW_FIELDS.forEach((f) => delete copy[f]);
    stripped[k] = copy;
  });
  const tab = (terms, q) => Object.keys(terms).filter((k) => (terms[k].term + ' ' + (terms[k].aliases || []).join(' ') + ' ' + terms[k].short).toLowerCase().includes(q));
  ['line', 'hook', 'stake', 'payout', 'hit', 'miss'].forEach((q) => {
    assert.deepEqual(tab(T, q), tab(stripped, q), 'Glossary tab: ' + q);
    const now = S.search(q, { terms: T, findTerm: glossary.findTerm, lessons: LESSONS });
    const before = S.search(q, { terms: stripped, findTerm: glossary.findTerm, lessons: LESSONS });
    assert.deepEqual(now, before, 'library search: ' + q);
  });
});

test('T54c: Break-even, Hit rate and Pass stay untouched (no new sections)', () => {
  ['break-even', 'hit-rate', 'pass'].forEach((k) => {
    NEW_FIELDS.forEach((f) => assert.ok(!(f in T[k]), k + ' must not have ' + f));
  });
});

test('T54c: T54c itself (d8cc80a -> c8232f2) only added the 15 new fields (T54b words byte-identical)', { skip: noGit }, () => {
  const OLD = loadGlossary(oldGlossarySrc, 'glossary-before-t54c.js');
  const NEW = loadGlossary(newGlossarySrc, 'glossary-t54c.js');
  assert.deepEqual(Object.keys(NEW), Object.keys(OLD), 'same words in the same order');
  Object.keys(NEW).forEach((k) => {
    if (FIVE.includes(k)) {
      NEW_FIELDS.forEach((f) => assert.ok(!(f in OLD[k]), k + ' had no ' + f + ' before'));
      NEW_FIELDS.forEach((f) => assert.ok(f in NEW[k], k + ' got ' + f));
      const copy = Object.assign({}, NEW[k]);
      NEW_FIELDS.forEach((f) => delete copy[f]);
      assert.deepEqual(copy, OLD[k], k + ': old text unchanged');
    } else {
      assert.equal(JSON.stringify(NEW[k]), JSON.stringify(OLD[k]), k + ' unchanged');
    }
  });
  T54B.forEach((k) => assert.equal(JSON.stringify(NEW[k]), JSON.stringify(OLD[k]), 'T54b ' + k + ' byte-identical'));
});

// ---- Browser: acceptance 1, 2 and 5 at 320 / 390 / 1280, plus a double-click on a new related word ----
let FILE, srv, browser;
async function setup() {
  if (browser) return;
  FILE = path.join(__dirname, '..', '.test-t54c-' + process.pid + '.html');
  fs.writeFileSync(FILE, buildHtml({ dataFile: path.join(__dirname, 'fixtures', 'app-data.json'), ufcDir: path.join(__dirname, 'fixtures', 'ufc') }));
  srv = await startServer();
  browser = await playwright.chromium.launch();
}
test.after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.close();
  if (FILE) { try { fs.unlinkSync(FILE); } catch (e) { /* gone */ } }
});

async function open(width) {
  await setup();
  const ctx = await browser.newContext({ viewport: { width, height: 800 } });
  const outside = [];
  await ctx.route('**/*', (r) => (srv.isOwn(r.request().url()) ? r.continue() : (outside.push(r.request().url()), r.abort())));
  await ctx.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); localStorage.setItem('fts-tip-dismissed', '1'); } catch (e) { /* none */ } });
  const p = await ctx.newPage();
  p.errors = [];
  p.outside = outside;
  p.on('pageerror', (e) => p.errors.push(String(e)));
  await p.goto(srv.urlFor(FILE));
  return { ctx, p };
}

const noSideScroll = async (p, width) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no sideways scroll at ' + width);
const titleRe = (k) => new RegExp('^' + T[k].term.replace(/[()/.]/g, '\\$&') + '$');
const title = async (p) => (await p.textContent('#sheet-title')).trim();
const related = (p, k) => p.locator('#sheet-body .gloss-related .word[data-open-term="' + k + '"]');

async function sheetHasSections(p, k, width) {
  assert.ok(await p.locator('#sheet-backdrop').isVisible(), k + ' sheet open');
  assert.match(await title(p), titleRe(k));
  const body = await p.locator('#sheet-body').innerText();
  ['The exact meaning', 'Common mix-up', 'Related words'].forEach((hd) => assert.ok(body.toLowerCase().includes(hd.toLowerCase()), k + ': ' + hd));
  assert.ok(body.includes(T[k].technical), k + ' technical text shown verbatim');
  assert.ok(body.includes(T[k].misconception), k + ' mix-up text shown verbatim');
  assert.deepEqual((await p.locator('#sheet-body .gloss-related .word').allInnerTexts()).map((s) => s.trim()), T[k].related.map((r) => T[r].term));
  await noSideScroll(p, width);
}
async function closeSheet(p) {
  await p.keyboard.press('Escape');
  await p.mouse.move(0, 0);
  if (await p.locator('#tooltip').isVisible()) await p.keyboard.press('Escape');
  assert.ok(!(await p.locator('#sheet-backdrop').isVisible()), 'sheet closed');
}
async function clickTerm(p, scope, k) {
  const w = p.locator(scope + ' .term[data-term="' + k + '"]:visible').first();
  await w.scrollIntoViewIfNeeded();
  await w.click();
}

for (const width of [320, 390, 1280]) {
  test('T54c browser ' + width + 'px: lesson 1 stake -> Payout; demo card .5 line and Hit; keyboard reaches each related word', { skip, timeout: 180000 }, async () => {
    const { ctx, p } = await open(width);
    try {
      // Acceptance 1: Learn > Betting 101 > lesson 1, tap "stake", then Payout under Related words.
      await p.evaluate(() => window.BL.ui.selectTab('start'));
      await p.locator('.lesson-row[data-lesson-open="american-odds"]').click();
      await clickTerm(p, '', 'stake');
      await sheetHasSections(p, 'stake', width);
      await related(p, 'payout').click();
      await sheetHasSections(p, 'payout', width);
      await closeSheet(p);

      // Acceptance 2: Learn > Props demo card, expanded: ".5 line" and "wins" next to Hit; Hit rate opens as before.
      await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('props'); window.scrollTo(0, 0); });
      await p.click('#btn-demo');
      await p.locator('#cards button.expand').evaluateAll((bs) => bs.forEach((b) => b.click()));
      await clickTerm(p, '#cards .detail', 'half-point');
      await sheetHasSections(p, 'half-point', width);
      await closeSheet(p);
      await clickTerm(p, '#cards .detail', 'hit-miss');
      await sheetHasSections(p, 'hit-miss', width);
      await related(p, 'hit-rate').click();
      assert.match(await title(p), titleRe('hit-rate'));
      const hr = await p.locator('#sheet-body').innerText();
      assert.ok(hr.includes(T['hit-rate'].short), 'Hit rate short meaning');
      assert.ok(!/The exact meaning|Common mix-up|Related words/i.test(hr), 'Hit rate sheet as before (no new sections)');
      await noSideScroll(p, width);
      await closeSheet(p);

      // Acceptance 3 and 5: Glossary tab, keyboard only: each word shows the sections; Tab reaches every related word, Enter opens it.
      await p.evaluate(() => window.BL.ui.selectTab('glossary'));
      for (const k of FIVE) {
        await p.fill('#gloss-search', '');
        await p.locator('.gloss-item[data-open-term="' + k + '"]').focus();
        await p.keyboard.press('Enter');
        await sheetHasSections(p, k, width);
        for (const r of T[k].related) {
          let reached = false;
          for (let i = 0; i < 40 && !reached; i++) {
            await p.keyboard.press('Tab');
            reached = await p.evaluate((key) => { const a = document.activeElement; return !!a && a.matches('#sheet-body .gloss-related .word[data-open-term="' + key + '"]'); }, r);
          }
          assert.ok(reached, k + ': Tab reaches ' + r);
        }
        const last = T[k].related[T[k].related.length - 1];
        await p.keyboard.press('Enter');
        assert.match(await title(p), titleRe(last), k + ' -> ' + last);
        await p.keyboard.press('Escape');
      }
      assert.deepEqual(p.errors, []);
      // All outside requests are blocked; the app's own live-score check (ESPN) is the only one it tries.
      assert.deepEqual(p.outside.filter((u) => !u.startsWith('https://site.api.espn.com/')), [], 'no new outside requests');
    } finally { await ctx.close(); }
  });

  test('T54c browser ' + width + 'px: double-click on a new related word opens only that word (T49)', { skip, timeout: 120000 }, async () => {
    const { ctx, p } = await open(width);
    try {
      // stake <-> payout sit first in each other's list, so a stray second click would land on the other one.
      const pairs = [['stake', 'payout'], ['payout', 'stake'], ['line', 'half-point'], ['half-point', 'line'], ['hit-miss', 'push']];
      for (const [from, to] of pairs) {
        await p.evaluate(() => window.BL.ui.selectTab('glossary'));
        await p.fill('#gloss-search', '');
        await p.locator('.gloss-item[data-open-term="' + from + '"]').click();
        assert.match(await title(p), titleRe(from));
        await related(p, to).dblclick();
        assert.match(await title(p), titleRe(to), from + ' -> dblclick ' + to);
        await p.keyboard.press('Escape');
      }
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}
