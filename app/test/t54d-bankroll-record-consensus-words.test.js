// T54d: Bankroll, Record, Last 5 games, Points a game and Consensus line get the E6 sections
// "The exact meaning", "Common mix-up" and "Related words" (spec docs/specs/t54d-bankroll-record-consensus-words.md).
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
const FIVE = ['bankroll', 'record', 'last-5', 'points-per-game', 'consensus'];
const EARLIER = ['moneyline', 'spread', 'total', 'parlay', 'push', 'over-under', 'odds', 'minus-odds', 'plus-odds', 'prop',
  'line', 'half-point', 'stake', 'payout', 'hit-miss'];
const OLD_FIELDS = ['term', 'aliases', 'short', 'story', 'screen', 'rule'];
const NEW_FIELDS = ['technical', 'misconception', 'related'];
const TEXT_FIELDS = ['technical', 'misconception'];

// The spec text, word for word.
const SPEC = {
  bankroll: {
    technical: 'Your bankroll is money set aside for betting that you can truly afford to lose; rent and bills are never part of it. Each bet is a small, fixed slice. Made-up example: a $500 bankroll with 1 unit = 2% means $10 bets. Ten losses in a row cost $100, 20% of the bankroll, so one bad stretch doesn\'t wipe it out.',
    misconception: 'Betting bigger to win back losses (chasing) turns the same bad luck into far bigger damage. Made-up: 4 losses in a row cost $400 at a flat $100, but $1,500 if you double after each loss (Betting 101 lesson 7).',
    related: ['unit', 'stake', 'variance'],
  },
  record: {
    technical: 'Wins–losses in this season\'s regular-season games, with ties added as a third number. Made-up 6–4–1 = 6 wins, 4 losses, 1 tie in 11 games. Overtime counts and playoff games don\'t. Game cards split it into home, away and neutral-site games; check the "Records through" date to see how current it is.',
    misconception: 'A better record doesn\'t make a team the better bet. Everyone, the sportsbook included, can see it, so it\'s usually already in the price: a made-up 9–2 favorite at −300 needs 75.0% to break even (Betting 101 lesson 2).',
    related: ['last-5', 'points-per-game', 'division-place', 'moneyline'],
  },
  'last-5': {
    technical: 'This season\'s 5 most recent regular-season games, newest first. W = won, L = lost, T = tie, then their score first. "vs" = at home (or a neutral site, which is marked), "at" = away. Made-up "W 27–20 at Team B" = won 27 to 20 away. Early in the season it shows fewer than 5.',
    misconception: 'A hot or cold last 5 doesn\'t decide the next game. Losing 4 in a row doesn\'t make a team "due", five games mix skill with lots of luck, and the line already knows those results (Betting 101 lesson 12).',
    related: ['record', 'points-per-game', 'variance', 'head-to-head'],
  },
  'points-per-game': {
    technical: 'Points scored ÷ games played, and points allowed ÷ games played, in this season\'s regular-season games, overtime included, to one decimal. Made-up: 22, 31, 17 and 24 scored in 4 games = 94 ÷ 4 = 23.5 scored a game.',
    misconception: 'One big game can pull an average up. Made-up scores of 45, 10, 12 and 13 average 20.0 points, yet 3 of the 4 games were 13 or fewer. The average doesn\'t say who they played (Betting 101 lessons 17 and 20).',
    related: ['record', 'last-5', 'total', 'spread'],
  },
  consensus: {
    technical: 'A consensus line is one typical line and price that sums up many sportsbooks, not one book\'s number. Made-up: if most books have Team A −3 and one has −3.5, the consensus is −3. The Games page copies consensus lines from free public data when the app\'s data is refreshed, so they can be out of date by kickoff.',
    misconception: 'A consensus line isn\'t a price you can bet. Your own sportsbook may be a half-point or a few cents off, and that changes the bet: made-up −105 needs 51.2% to break even, −115 needs 53.5% (Betting 101 lesson 8).',
    related: ['line', 'sportsbook', 'snapshot', 'closing-line'],
  },
};

// T54d's own change, pinned at both ends so later glossary tasks (T54e, ...) can't break the history check:
// BEFORE = the T54d spec commit (just before the build), AFTER = the T54d build commit.
const BEFORE = '3011134';
const AFTER = 'aa60529';
function gitShow(rev, file) {
  try { return execFileSync('git', ['show', rev + ':' + file], { cwd: path.join(__dirname, '..', '..'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return null; }
}
const oldGlossarySrc = gitShow(BEFORE, 'app/src/glossary.js');
const newGlossarySrc = gitShow(AFTER, 'app/src/glossary.js');
const noGit = oldGlossarySrc && newGlossarySrc ? false : 'T54d commits not available in git';
function loadGlossary(src, name) {
  const m = new Module(path.join(__dirname, '..', 'src', name));
  m.filename = m.id; m.paths = Module._nodeModulePaths(path.dirname(m.id));
  m._compile(src, m.id);
  return m.exports.TERMS;
}
const dollars = (s) => s.match(/\$\d{1,3}(?:,\d{3})*(?:\.\d+)?/g) || [];

test('T54d: the 10 text fields and 5 related lists equal the spec text exactly', () => {
  FIVE.forEach((k) => {
    assert.equal(T[k].technical, SPEC[k].technical, k + '.technical');
    assert.equal(T[k].misconception, SPEC[k].misconception, k + '.misconception');
    assert.deepEqual(T[k].related, SPEC[k].related, k + '.related');
  });
});

test('T54d: within the size limits (technical <= 320, mix-up <= 220)', () => {
  FIVE.forEach((k) => {
    assert.ok(T[k].technical.length <= 320, k + '.technical is ' + T[k].technical.length + ' chars');
    assert.ok(T[k].misconception.length <= 220, k + '.misconception is ' + T[k].misconception.length + ' chars');
  });
});

test('T54d: related words are real glossary words, not the word itself, not repeated, never Pass', () => {
  FIVE.forEach((k) => {
    T[k].related.forEach((r) => {
      assert.ok(T[r], k + ' -> unknown related word ' + r);
      assert.notEqual(r, k, k + ' relates to itself');
    });
    assert.equal(new Set(T[k].related).size, T[k].related.length, k + ' repeats a related word');
    assert.ok(!T[k].related.includes('pass'), k + ' must not relate to pass');
  });
});

test('T54d: the help sheet shows the three headings in E6 order (after the story and "On this screen", before the video note)', () => {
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

test('T54d: numbers match the app\'s own odds math and the hand checks', () => {
  assert.equal(odds.formatPct(odds.breakEven(-300)), '75.0%');
  assert.ok(T.record.misconception.includes('−300 needs ' + odds.formatPct(odds.breakEven(-300)) + ' to break even'));
  assert.equal(odds.formatPct(odds.breakEven(-105)), '51.2%');
  assert.equal(odds.formatPct(odds.breakEven(-115)), '53.5%');
  assert.ok(T.consensus.misconception.includes('−105 needs ' + odds.formatPct(odds.breakEven(-105))));
  assert.ok(T.consensus.misconception.includes('−115 needs ' + odds.formatPct(odds.breakEven(-115))));

  assert.equal(500 * 0.02, 10);
  assert.equal(10 * 10, 100);
  assert.equal(100 / 500, 0.2);
  assert.equal(4 * 100, 400);
  assert.equal(100 + 200 + 400 + 800, 1500);
  assert.equal(6 + 4 + 1, 11);
  assert.equal((22 + 31 + 17 + 24) / 4, 23.5);
  assert.equal((45 + 10 + 12 + 13) / 4, 20);
  assert.equal([45, 10, 12, 13].filter((x) => x <= 13).length, 3);
  assert.ok(27 > 20);

  assert.deepEqual(dollars(T.bankroll.technical), ['$500', '$10', '$100']);
  assert.deepEqual(dollars(T.bankroll.misconception), ['$400', '$100', '$1,500']);
  assert.ok(T.bankroll.technical.includes('20% of the bankroll'));
  assert.ok(T.record.technical.includes('6–4–1 = 6 wins, 4 losses, 1 tie in 11 games'));
  assert.ok(T['points-per-game'].technical.includes('= 94 ÷ 4 = 23.5'));
  assert.ok(T['points-per-game'].misconception.includes('average 20.0 points, yet 3 of the 4 games were 13 or fewer'));
});

test('T54d: "Betting 101 lesson N" references point at the right lessons', () => {
  assert.equal(LESSONS[1].id, 'moneyline');
  assert.equal(LESSONS[6].id, 'bankroll');
  assert.equal(LESSONS[7].id, 'line-shopping');
  assert.equal(LESSONS[11].id, 'regression-to-mean');
  assert.equal(LESSONS[16].id, 'prop-averages');
  assert.equal(LESSONS[19].id, 'matchup-home-away');
  assert.ok(JSON.stringify(LESSONS[6]).includes('$1,500'), 'lesson 7 has the $1,500 chasing example');
  const refs = {};
  FIVE.forEach((k) => {
    const m = T[k].misconception.match(/Betting 101 lessons? ([\d ,and]+)\)/);
    assert.ok(m, k + ' names its lessons');
    refs[k] = m[1].match(/\d+/g).map(Number);
  });
  assert.deepEqual(refs, { bankroll: [7], record: [2], 'last-5': [12], 'points-per-game': [17, 20], consensus: [8] });
});

test('T54d: the app facts the text states are still in games.js', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'games.js'), 'utf8');
  assert.ok(src.includes('\'Records through \''), 'Records through');
  assert.ok(src.includes('(neutral site)'), '(neutral site)');
  const note = src.split('\n').find((l) => l.includes('Consensus lines'));
  assert.ok(note && note.includes('free public data'), 'Games note: Consensus lines from free public data');
});

test('T54d: text hygiene (made-up, no real teams, typographic minus, clean endings)', () => {
  const hasNumbers = /[+−-]\d|\d\.5\b|\d–\d/;
  // Full names are checked in any case; nicknames only when capitalized, because Bankroll's
  // "rent and bills" is the everyday word, not the Buffalo Bills.
  const reEsc = (n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const realNames = [];
  Object.keys(teams.TEAMS).forEach((code) => {
    const full = teams.TEAMS[code][0];
    realNames.push(new RegExp('\\b' + reEsc(full) + '\\b', 'i'), new RegExp('\\b' + reEsc(full.split(' ').slice(-1)[0]) + '\\b'));
  });
  assert.ok(realNames.some((re) => re.test('the Bills won')), 'nickname check still catches a capitalized team name');
  FIVE.forEach((k) => {
    TEXT_FIELDS.forEach((f) => {
      const t = T[k][f];
      const where = k + '.' + f;
      if (hasNumbers.test(t)) assert.match(t, /made-up/i, where + ' example must say made-up');
      realNames.forEach((re) => assert.ok(!re.test(t), where + ' names ' + re.source));
      assert.ok(!/-\d/.test(t), where + ' uses "-" before a digit');
      assert.ok(!/undefined|NaN|  /.test(t), where + ' has undefined/NaN/double space');
      assert.match(t, /[.)]$/, where + ' ends with . or )');
    });
  });
});

test('T54d: no promise words in the new text', () => {
  FIVE.forEach((k) => {
    TEXT_FIELDS.forEach((f) => assert.equal(plain.bannedIn(T[k][f]), null, k + '.' + f));
  });
});

// Acceptance 5: search reads term, aliases and short meaning only, so the new text adds no results.
test('T54d: Glossary tab and library search give the same results with or without the new text', () => {
  const stripped = {};
  Object.keys(T).forEach((k) => {
    const copy = Object.assign({}, T[k]);
    if (FIVE.includes(k)) NEW_FIELDS.forEach((f) => delete copy[f]);
    stripped[k] = copy;
  });
  const tab = (terms, q) => Object.keys(terms).filter((k) => (terms[k].term + ' ' + (terms[k].aliases || []).join(' ') + ' ' + terms[k].short).toLowerCase().includes(q));
  ['bankroll', 'record', 'last five', 'ppg', 'consensus', 'form', 'made-up', '$1,500', 'chasing', 'due'].forEach((q) => {
    assert.deepEqual(tab(T, q), tab(stripped, q), 'Glossary tab: ' + q);
    const now = S.search(q, { terms: T, findTerm: glossary.findTerm, lessons: LESSONS });
    const before = S.search(q, { terms: stripped, findTerm: glossary.findTerm, lessons: LESSONS });
    assert.deepEqual(now, before, 'library search: ' + q);
  });
});

test('T54d: Break-even, Hit rate, Pass and Sportsbook still have no exact meaning or mix-up', () => {
  ['break-even', 'hit-rate', 'pass', 'sportsbook'].forEach((k) => {
    TEXT_FIELDS.forEach((f) => assert.ok(!(f in T[k]), k + ' must not have ' + f));
  });
});

test('T54d: T54d itself (3011134 -> aa60529) added only the 15 new fields (T54/T54b/T54c words byte-identical)', { skip: noGit }, () => {
  const OLD = loadGlossary(oldGlossarySrc, 'glossary-before-t54d.js');
  const T = loadGlossary(newGlossarySrc, 'glossary-after-t54d.js');
  assert.deepEqual(Object.keys(T), Object.keys(OLD), 'same words in the same order');
  Object.keys(T).forEach((k) => {
    if (FIVE.includes(k)) {
      NEW_FIELDS.forEach((f) => assert.ok(!(f in OLD[k]), k + ' had no ' + f + ' before'));
      const copy = Object.assign({}, T[k]);
      NEW_FIELDS.forEach((f) => delete copy[f]);
      assert.deepEqual(copy, OLD[k], k + ': old text unchanged');
      OLD_FIELDS.forEach((f) => assert.deepEqual(T[k][f], OLD[k][f], k + '.' + f + ' unchanged'));
    } else {
      assert.equal(JSON.stringify(T[k]), JSON.stringify(OLD[k]), k + ' unchanged');
    }
  });
  EARLIER.forEach((k) => assert.equal(JSON.stringify(T[k]), JSON.stringify(OLD[k]), 'T54/T54b/T54c ' + k + ' byte-identical'));
});

// ---- Browser: acceptance 1, 2, 3 (via the Glossary tab), 4 and 6 at 320 / 390 / 1280, plus a double-click ----
let FILE, srv, browser;
async function setup() {
  if (browser) return;
  FILE = path.join(__dirname, '..', '.test-t54d-' + process.pid + '.html');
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
  ['short', 'story', 'screen', 'rule'].forEach((f) => assert.ok(body.includes(T[k][f]), k + ' ' + f + ' shown as before'));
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
async function openFromGlossary(p, k) {
  await p.evaluate(() => window.BL.ui.selectTab('glossary'));
  await p.fill('#gloss-search', '');
  await p.locator('.gloss-item[data-open-term="' + k + '"]').click();
}

for (const width of [320, 390, 1280]) {
  test('T54d browser ' + width + 'px: lesson 7 bankroll -> Unit; Games note consensus -> Line; Record -> Last 5 -> Points a game; keyboard reaches each related word', { skip, timeout: 180000 }, async () => {
    const { ctx, p } = await open(width);
    try {
      // Acceptance 1: Learn > Betting 101 > lesson 7, tap "bankroll", then Unit under Related words.
      await p.evaluate(() => window.BL.ui.selectTab('start'));
      await p.locator('.lesson-row[data-lesson-open="bankroll"]').click();
      await clickTerm(p, '', 'bankroll');
      await sheetHasSections(p, 'bankroll', width);
      await related(p, 'unit').click();
      assert.match(await title(p), titleRe('unit'));
      assert.ok((await p.locator('#sheet-body').innerText()).includes(T.unit.short), 'Unit sheet as before');
      await closeSheet(p);

      // Acceptance 2: Learn > Games, open the top "What this means" note, tap Consensus lines, then Line.
      await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('games'); window.scrollTo(0, 0); });
      const head = p.locator('#games-list .more-btn[aria-controls="more-games-head"]');
      if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
      await clickTerm(p, '#more-games-head', 'consensus');
      await sheetHasSections(p, 'consensus', width);
      await related(p, 'line').click();
      assert.match(await title(p), titleRe('line'));
      await noSideScroll(p, width);
      await closeSheet(p);

      // Acceptance 3 (fixture has no "How they're doing" data, so through the Glossary tab): Record -> Last 5 games -> Points a game.
      await openFromGlossary(p, 'record');
      await sheetHasSections(p, 'record', width);
      await related(p, 'last-5').click();
      await sheetHasSections(p, 'last-5', width);
      await related(p, 'points-per-game').click();
      await sheetHasSections(p, 'points-per-game', width);
      await closeSheet(p);

      // Acceptance 4 and 6: Glossary tab, keyboard only: each word shows the sections; Tab reaches every related word, Enter opens it.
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

  test('T54d browser ' + width + 'px: double-click on a new related word opens only that word (T49)', { skip, timeout: 120000 }, async () => {
    const { ctx, p } = await open(width);
    try {
      // record <-> last-5 sit near the front of each other's list, so a stray second click would land on the other one.
      const pairs = [['record', 'last-5'], ['last-5', 'record'], ['points-per-game', 'record'], ['bankroll', 'unit'], ['consensus', 'line']];
      for (const [from, to] of pairs) {
        await openFromGlossary(p, from);
        assert.match(await title(p), titleRe(from));
        await related(p, to).dblclick();
        assert.match(await title(p), titleRe(to), from + ' -> dblclick ' + to);
        await p.keyboard.press('Escape');
      }
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}
