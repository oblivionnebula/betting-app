// T54f: Snapshot, Capture time, Opening line, Closing line and Reverse line movement get the E6 sections
// "The exact meaning" and "Common mix-up" (and Related words for Snapshot and Capture time)
// (spec docs/specs/t54f-snapshot-capture-line-words.md).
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
const freshness = require('../src/freshness.js');
const cards = require('../src/cards.js');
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
const FIVE = ['snapshot', 'capture-time', 'opening-line', 'closing-line', 'reverse-line-movement'];
// T54, T54b, T54c, T54d and T54e words: byte-identical before and after this change.
const EARLIER = ['moneyline', 'spread', 'total', 'parlay', 'push', 'over-under', 'odds', 'minus-odds', 'plus-odds', 'prop',
  'line', 'half-point', 'stake', 'payout', 'hit-miss', 'bankroll', 'record', 'last-5', 'points-per-game', 'consensus',
  'division-place', 'head-to-head', 'neutral-site', 'weather', 'demo-data'];
const OLD_FIELDS = ['term', 'aliases', 'short', 'story', 'screen', 'rule'];
const NEW_FIELDS = ['technical', 'misconception', 'related'];
const TEXT_FIELDS = ['technical', 'misconception'];
// Fields this task adds, per word (Opening line, Closing line and RLM already had Related words).
const ADDED = {
  snapshot: NEW_FIELDS,
  'capture-time': NEW_FIELDS,
  'opening-line': TEXT_FIELDS,
  'closing-line': TEXT_FIELDS,
  'reverse-line-movement': TEXT_FIELDS,
};
const ROOT = path.join(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// The spec text, word for word.
const SPEC = {
  snapshot: {
    technical: 'A snapshot is a saved file of games, prices and past stats. It doesn\'t update by itself. The data bar shows when it was made and where it came from. Each price inside has its own capture time and a type: current, opening, closing or historical. Opening, closing and historical prices always get a Pass.',
    misconception: 'A snapshot isn\'t live. Prices and news can change after it was made, so a card can show a price that has since moved. Check the time on the data bar and each card\'s Captured time (Betting 101 lesson 13).',
    related: ['capture-time', 'demo-data', 'opening-line', 'closing-line'],
  },
  'capture-time': {
    technical: 'The time a price was copied, shown as "Captured" on each card. A price gets a verdict only if it was copied before kickoff, the game hasn\'t started, and it\'s no more than 12 hours old. Made-up: copied at 9:00 am, it\'s still judged at 8:00 pm (11 hours) but is a Pass at 10:00 pm (13 hours).',
    misconception: 'Captured isn\'t when the snapshot was made. Each price has its own time, so an early one can be old even in a new snapshot. A recent capture time means the price was current then, not that it still is.',
    related: ['snapshot', 'line', 'steam', 'clv'],
  },
  'opening-line': {
    technical: 'The first line and price a sportsbook posts for a game, often days before kickoff. Made-up: Team A opens −2.5 −110, then the line can move as news and bets come in. A price marked "opening" in a snapshot gets a Pass on Best Props: it\'s from the past, not a current price.',
    misconception: 'Your bet keeps the line you took, even if the line moves later. Made-up: you take Team A −2.5 at the open, it closes −4.5, and Team A wins by 3: your bet still wins (Betting 101 lesson 13).',
    related: ['closing-line', 'line', 'steam'],
  },
  'closing-line': {
    technical: 'The last line and price before kickoff, when the market has seen the week\'s news and bets. Made-up: Team A opens −2.5 −110 and closes −4.5 −110, so −4.5 −110 is the close. A price marked "closing" in a snapshot gets a Pass on Best Props: it\'s from the past, not a current price.',
    misconception: 'The close is the market\'s last guess, not the result. Made-up: Team A closes −4.5 and wins by only 1, so Team A −4.5 loses. Beating the close is a sign of a good price, not proof a bet wins (Betting 101 lesson 11).',
    related: ['opening-line', 'clv', 'line'],
  },
  'reverse-line-movement': {
    technical: 'Reverse line movement is when most bets are on one side, but the line moves as if the other side were getting them. Made-up: a website says 70% of bets are on Team B, yet Team A goes from −2.5 to −4.5, so Team A costs 2 points more and Team B gets 2 more.',
    misconception: 'RLM isn\'t proof that pros bet a side, or that the side will win. Public betting % online is often unverified, and lines also move on news like injuries (Betting 101 lesson 14).',
    related: ['steam', 'public-betting', 'opening-line'],
  },
};

// T54f's own change, pinned at both ends so later glossary tasks can't break the history check:
// BEFORE = the T54f spec commit (just before the build), AFTER = the T54f build commit.
const BEFORE = '863637e';
const AFTER = 'fde91e0';
function gitShow(rev, file) {
  try { return execFileSync('git', ['show', rev + ':' + file], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return null; }
}
const oldGlossarySrc = gitShow(BEFORE, 'app/src/glossary.js');
const newGlossarySrc = gitShow(AFTER, 'app/src/glossary.js');
const noGit = oldGlossarySrc && newGlossarySrc ? false : 'T54f commits not available in git';
function loadGlossary(src, name) {
  const m = new Module(path.join(__dirname, '..', 'src', name));
  m.filename = m.id; m.paths = Module._nodeModulePaths(path.dirname(m.id));
  m._compile(src, m.id);
  return m.exports.TERMS;
}

test('T54f: the 10 text fields and 5 related lists equal the spec text exactly', () => {
  FIVE.forEach((k) => {
    assert.equal(T[k].technical, SPEC[k].technical, k + '.technical');
    assert.equal(T[k].misconception, SPEC[k].misconception, k + '.misconception');
    assert.deepEqual(T[k].related, SPEC[k].related, k + '.related');
  });
});

test('T54f: within the size limits (technical <= 320, mix-up <= 220)', () => {
  FIVE.forEach((k) => {
    assert.ok(T[k].technical.length <= 320, k + '.technical is ' + T[k].technical.length + ' chars');
    assert.ok(T[k].misconception.length <= 220, k + '.misconception is ' + T[k].misconception.length + ' chars');
  });
});

test('T54f: related words are real glossary words, not the word itself, not repeated, never Pass', () => {
  FIVE.forEach((k) => {
    T[k].related.forEach((r) => {
      assert.ok(T[r], k + ' -> unknown related word ' + r);
      assert.notEqual(r, k, k + ' relates to itself');
    });
    assert.equal(new Set(T[k].related).size, T[k].related.length, k + ' repeats a related word');
    assert.ok(!T[k].related.includes('pass'), k + ' must not relate to pass');
  });
});

test('T54f: the help sheet shows the three headings in E6 order (after the story and "On this screen", before the video note)', () => {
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

// Made-up price for the freshness checks (spec "Number checks").
const GAME = { kickoff: '2026-10-04T23:30:00-04:00' };
const price = (extra) => Object.assign({ american_odds: -110, snapshot_type: 'current', captured_at: '2026-10-04T09:00:00-04:00' }, extra || {});
const at = (hhmm) => new Date('2026-10-04T' + hhmm + ':00-04:00');

test('T54f: capture time numbers match the app\'s own freshness code (12-hour limit)', () => {
  assert.equal(freshness.STALE_AFTER_HOURS, 12);
  assert.ok(T['capture-time'].technical.includes('12 hours'));
  assert.equal(freshness.priceStatus(price(), GAME, at('20:00')).fresh, true, '9:00 am -> 8:00 pm = 11 hours, still judged');
  const late = freshness.priceStatus(price(), GAME, at('22:00'));
  assert.equal(late.fresh, false);
  assert.equal(late.reason, 'Price is 13 hours old (limit 12)');
  assert.equal(freshness.priceStatus(price(), GAME, at('21:00')).fresh, true, 'exactly 12 hours is still fresh');
  assert.equal(freshness.priceStatus(price({ captured_at: undefined }), GAME, at('20:00')).fresh, false, 'no capture time');
  assert.equal(freshness.priceStatus(price({ captured_at: GAME.kickoff }), GAME, at('20:00')).reason, 'Price was captured after kickoff');
  assert.ok(T['capture-time'].technical.includes('9:00 am, it\'s still judged at 8:00 pm (11 hours) but is a Pass at 10:00 pm (13 hours)'));
});

test('T54f: opening, closing and historical prices get a Pass, as Snapshot, Opening line and Closing line say', () => {
  ['opening', 'closing', 'historical'].forEach((type) => {
    const s = freshness.priceStatus(price({ snapshot_type: type }), GAME, at('20:00'));
    assert.equal(s.fresh, false, type);
    const article = type === 'opening' ? 'an' : 'a';
    assert.equal(s.reason, 'This is ' + article + ' ' + type + ' price from the past, not a current price', type);
  });
  const stale = freshness.priceStatus(price({ snapshot_type: 'closing' }), GAME, at('20:00'));
  const v = cards.decideVerdict({ market: price(), isBetMGM: true, bookLabel: 'BetMGM', price: stale, record: { games: 99 }, edge: 0.05 });
  assert.equal(v.verdict, 'pass');
  assert.equal(v.reason, stale.reason);
  // The same card with a fresh price would not be passed for freshness.
  const fresh = freshness.priceStatus(price(), GAME, at('20:00'));
  assert.equal(cards.decideVerdict({ market: price(), isBetMGM: true, bookLabel: 'BetMGM', price: fresh, record: { games: 99 }, edge: 0.05 }).verdict, 'look');
});

test('T54f: line numbers (−2.5 -> −4.5, margins 3 and 1, 2 points)', () => {
  assert.ok(3 > 2.5, 'wins by 3 covers −2.5');
  assert.ok(3 < 4.5, 'wins by 3 would not cover −4.5 (not stated)');
  assert.ok(1 < 4.5, 'wins by 1 does not cover −4.5');
  assert.equal(4.5 - 2.5, 2);
  assert.ok(T['opening-line'].misconception.includes('Team A −2.5 at the open, it closes −4.5, and Team A wins by 3: your bet still wins'));
  assert.ok(T['closing-line'].misconception.includes('Team A closes −4.5 and wins by only 1, so Team A −4.5 loses'));
  assert.ok(T['reverse-line-movement'].technical.includes('from −2.5 to −4.5, so Team A costs 2 points more and Team B gets 2 more'));
});

test('T54f: "Betting 101 lesson N" references point at the right lessons', () => {
  assert.equal(LESSONS[10].id, 'closing-line-value');
  assert.equal(LESSONS[12].id, 'line-movement');
  assert.ok(LESSONS[12].example.title.includes('opens −2.5 −110 and closes −4.5 −110'), 'lesson 13 made-up game');
  assert.equal(LESSONS[13].id, 'reading-line-moves');
  const l14 = JSON.stringify(LESSONS[13]);
  assert.ok(l14.includes('70% of bets'), 'lesson 14: 70% of bets');
  assert.ok(l14.includes('unverified'), 'lesson 14: unverified');
  const refs = {};
  FIVE.forEach((k) => {
    const m = T[k].misconception.match(/Betting 101 lessons? ([\d ,and]+)\)/);
    if (m) refs[k] = m[1].match(/\d+/g).map(Number);
  });
  assert.deepEqual(refs, { snapshot: [13], 'opening-line': [13], 'closing-line': [11], 'reverse-line-movement': [14] });
});

// Plain string checks on source files, so a later wording change there flags this text for review.
test('T54f: the app facts the text states are still in the source', () => {
  const f = read('app/src/freshness.js');
  ['var STALE_AFTER_HOURS = 12;', 'ageHours > STALE_AFTER_HOURS', 'opening: \'an opening\', closing: \'a closing\', historical: \'a historical\'']
    .forEach((s) => assert.ok(f.includes(s), 'freshness.js: ' + s));
  assert.ok(read('app/src/schema.js').includes('[\'current\', \'opening\', \'closing\', \'historical\']'), 'schema.js snapshot types');
  const r = read('app/src/render.js');
  ['term(\'snapshot\', \'Snapshot\') + \' as of', '\'IMPORTED \'', 'term(\'capture-time\', \'Captured\')']
    .forEach((s) => {
      // 'IMPORTED ' sits inside a longer string in render.js ('...">IMPORTED ' + ...), so match its inner text there.
      const needle = s === '\'IMPORTED \'' ? 'IMPORTED \'' : s;
      assert.ok(r.includes(needle), 'render.js: ' + s);
    });
  assert.ok(read('app/src/results.js').includes('term(\'closing-line\', \'closing lines\')'), 'results.js closing lines');
  assert.ok(read('app/src/index.template.html').includes('>Best Props<'), 'index.template.html Best Props');
});

test('T54f: text hygiene (made-up, no real teams, no ASCII minus, no BetMGM, clean endings)', () => {
  const hasNumbers = /[+−-]\d|\d\.5\b|\d–\d|\$\d/;
  const reEsc = (n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const realNames = [];
  Object.keys(teams.TEAMS).forEach((code) => {
    const full = teams.TEAMS[code][0];
    realNames.push(new RegExp('\\b' + reEsc(full) + '\\b', 'i'), new RegExp('\\b' + reEsc(full.split(' ').slice(-1)[0]) + '\\b', 'i'));
  });
  assert.ok(realNames.some((re) => re.test('the bills won')), 'nickname check still catches a team name');
  assert.match(T['capture-time'].technical, /Made-up/, 'capture-time clock times say Made-up');
  FIVE.forEach((k) => {
    TEXT_FIELDS.forEach((f) => {
      const t = T[k][f];
      const where = k + '.' + f;
      if (hasNumbers.test(t)) assert.match(t, /made-up/i, where + ' example must say made-up');
      realNames.forEach((re) => assert.ok(!re.test(t), where + ' names ' + re.source));
      assert.ok(!/-\d/.test(t), where + ' uses "-" before a digit');
      assert.ok(!/undefined|NaN|  /.test(t), where + ' has undefined/NaN/double space');
      assert.ok(!/betmgm/i.test(t), where + ' mentions BetMGM');
      assert.match(t, /[.)]$/, where + ' ends with . or )');
    });
  });
});

test('T54f: no promise words in the new text', () => {
  FIVE.forEach((k) => {
    TEXT_FIELDS.forEach((f) => assert.equal(plain.bannedIn(T[k][f]), null, k + '.' + f));
  });
});

// Acceptance 5: search reads term, aliases and short meaning only, so the new text adds no results.
test('T54f: Glossary tab and library search give the same results with or without the new text', () => {
  const stripped = {};
  Object.keys(T).forEach((k) => {
    const copy = Object.assign({}, T[k]);
    if (FIVE.includes(k)) ADDED[k].forEach((f) => delete copy[f]);
    stripped[k] = copy;
  });
  const tab = (terms, q) => Object.keys(terms).filter((k) => (terms[k].term + ' ' + (terms[k].aliases || []).join(' ') + ' ' + terms[k].short).toLowerCase().includes(q));
  ['snapshot', 'captured', 'timestamp', 'opener', 'the close', 'rlm', 'stale', 'made-up', 'historical', '12 hours', 'pros'].forEach((q) => {
    assert.deepEqual(tab(T, q), tab(stripped, q), 'Glossary tab: ' + q);
    const now = S.search(q, { terms: T, findTerm: glossary.findTerm, lessons: LESSONS });
    const before = S.search(q, { terms: stripped, findTerm: glossary.findTerm, lessons: LESSONS });
    assert.deepEqual(now, before, 'library search: ' + q);
  });
});

test('T54f: Break-even, Hit rate, Pass and Sportsbook still have no exact meaning or mix-up; QB has none of the three; Public betting % only Related words', () => {
  ['break-even', 'hit-rate', 'pass', 'sportsbook'].forEach((k) => {
    TEXT_FIELDS.forEach((f) => assert.ok(!(f in T[k]), k + ' must not have ' + f));
  });
  NEW_FIELDS.forEach((f) => assert.ok(!(f in T.qb), 'qb must not have ' + f));
  TEXT_FIELDS.forEach((f) => assert.ok(!(f in T['public-betting']), 'public-betting must not have ' + f));
  assert.ok(Array.isArray(T['public-betting'].related), 'public-betting keeps its related words');
});

test('T54f: T54f itself (863637e -> fde91e0) added only the 12 new fields (T54–T54e words and Payout byte-identical)', { skip: noGit }, () => {
  const OLD = loadGlossary(oldGlossarySrc, 'glossary-before-t54f.js');
  const T = loadGlossary(newGlossarySrc, 'glossary-after-t54f.js');
  assert.deepEqual(Object.keys(T), Object.keys(OLD), 'same words in the same order');
  Object.keys(T).forEach((k) => {
    if (FIVE.includes(k)) {
      ADDED[k].forEach((f) => assert.ok(!(f in OLD[k]), k + ' had no ' + f + ' before'));
      const copy = Object.assign({}, T[k]);
      ADDED[k].forEach((f) => delete copy[f]);
      assert.equal(JSON.stringify(copy), JSON.stringify(OLD[k]), k + ': old text unchanged');
      OLD_FIELDS.forEach((f) => assert.deepEqual(T[k][f], OLD[k][f], k + '.' + f + ' unchanged'));
    } else {
      assert.equal(JSON.stringify(T[k]), JSON.stringify(OLD[k]), k + ' unchanged');
    }
  });
  EARLIER.forEach((k) => assert.equal(JSON.stringify(T[k]), JSON.stringify(OLD[k]), 'T54–T54e ' + k + ' byte-identical'));
  assert.equal(JSON.stringify(T.payout), JSON.stringify(OLD.payout), 'payout byte-identical');
  ['opening-line', 'closing-line', 'reverse-line-movement'].forEach((k) => assert.deepEqual(T[k].related, OLD[k].related, k + ' related unchanged'));
});

// ---- Browser: acceptance 1, 2, 3, 4 and 6 at 320 / 390 / 1280, plus a double-click ----
let FILE, srv, browser;
async function setup() {
  if (browser) return;
  FILE = path.join(__dirname, '..', '.test-t54f-' + process.pid + '.html');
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
const titleRe = (k) => new RegExp('^' + T[k].term.replace(/[()/.%]/g, '\\$&') + '$');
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
  test('T54f browser ' + width + 'px: demo data bar Snapshot -> Capture time; card Captured -> Snapshot; lessons 13 and 14; keyboard reaches each related word', { skip, timeout: 180000 }, async () => {
    const { ctx, p } = await open(width);
    try {
      // Acceptance 1: Best Props, Load demo, tap Snapshot in the data bar, then Capture time under Related words.
      await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('props'); window.scrollTo(0, 0); });
      await p.locator('#btn-demo').click();
      await clickTerm(p, '#status', 'snapshot');
      await sheetHasSections(p, 'snapshot', width);
      await related(p, 'capture-time').click();
      await sheetHasSections(p, 'capture-time', width);
      await closeSheet(p);

      // Acceptance 2: a demo card's "Captured", then Snapshot under Related words.
      await clickTerm(p, '#cards', 'capture-time');
      await sheetHasSections(p, 'capture-time', width);
      await related(p, 'snapshot').click();
      await sheetHasSections(p, 'snapshot', width);
      await closeSheet(p);

      // Acceptance 3: Betting 101 lesson 13 (opening line, closing line) and lesson 14 (RLM), through the lessons themselves.
      await p.evaluate(() => window.BL.ui.selectTab('start'));
      await p.locator('.lesson-row[data-lesson-open="line-movement"]').click();
      for (const k of ['opening-line', 'closing-line']) {
        await clickTerm(p, '.lesson-explain', k);
        await sheetHasSections(p, k, width);
        await closeSheet(p);
      }
      // Lesson 13's "Next lesson" button leads to lesson 14.
      await p.locator('[data-lesson-next="reading-line-moves"]').click();
      assert.match(await p.textContent('.lesson-progress'), /Lesson 14 of/);
      await clickTerm(p, '.lesson-explain', 'reverse-line-movement');
      await sheetHasSections(p, 'reverse-line-movement', width);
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

  test('T54f browser ' + width + 'px: double-click on a new related word opens only that word (T49)', { skip, timeout: 120000 }, async () => {
    const { ctx, p } = await open(width);
    try {
      // snapshot <-> capture-time sit first in each other's list, so a stray second click would land on another word.
      const pairs = [['snapshot', 'capture-time'], ['capture-time', 'snapshot'], ['snapshot', 'closing-line'], ['capture-time', 'clv']];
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
