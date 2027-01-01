// T54e: Division place, Last meetings, Neutral site, Weather and Demo data get the E6 sections
// "The exact meaning", "Common mix-up" and "Related words" (spec docs/specs/t54e-game-card-weather-demo-words.md).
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
const games = require('../src/games.js');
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
const FIVE = ['division-place', 'head-to-head', 'neutral-site', 'weather', 'demo-data'];
// T54, T54b, T54c and T54d words: byte-identical before and after this change.
const EARLIER = ['moneyline', 'spread', 'total', 'parlay', 'push', 'over-under', 'odds', 'minus-odds', 'plus-odds', 'prop',
  'line', 'half-point', 'stake', 'payout', 'hit-miss', 'bankroll', 'record', 'last-5', 'points-per-game', 'consensus'];
const OLD_FIELDS = ['term', 'aliases', 'short', 'story', 'screen', 'rule'];
const NEW_FIELDS = ['technical', 'misconception', 'related'];
const TEXT_FIELDS = ['technical', 'misconception'];
const ROOT = path.join(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// The spec text, word for word.
const SPEC = {
  'division-place': {
    technical: 'Teams are ranked inside their 4-team division by this season\'s regular-season win %, with a tie counted as half a win. Equal win % share a place, marked "tied". Made-up records of 7–3, 6–4, 6–4 and 2–8 show as 1st, 2nd tied, 2nd tied and 4th of 4. The league\'s tie-breaking rules aren\'t used.',
    misconception: 'Division place isn\'t the official standings. It uses win % only, not the league\'s tie-breakers, so a team shown tied for 1st may not be the one the league lists first. Early in the season, one game can change it.',
    related: ['record', 'points-per-game', 'head-to-head'],
  },
  'head-to-head': {
    technical: 'The most recent final games between these two teams, up to 3, newest first, from any season back to 1999, playoffs included and marked "Playoffs". The winner is listed first, then where it was played. A team that moved cities counts as the same team. Made-up "won 2 of the last 3" = 2 wins and 1 loss.',
    misconception: 'Winning the last meetings doesn\'t decide the next one. They can be years old, with different players and coaches, 3 games is a tiny sample, and the line usually already knows them (Betting 101 lessons 17 and 20).',
    related: ['last-5', 'record', 'neutral-site', 'variance'],
  },
  'neutral-site': {
    technical: 'A game at a stadium that\'s neither team\'s home, like an international game. The schedule still lists one team as "home", but this app doesn\'t count it as home or away: records list them apart as "Neutral site", and Last 5 and Last meetings scores add "(neutral site)".',
    misconception: 'Neutral doesn\'t always mean equal. One team may have traveled farther or have more fans there. The sportsbook knows where the game is, so the line usually already includes it (Betting 101 lesson 20).',
    related: ['record', 'last-5', 'head-to-head', 'spread'],
  },
  weather: {
    technical: 'The forecast for the stadium at the hour nearest kickoff, from the free Open-Meteo service. It refreshes every 30 minutes, every 10 during a game. Indoor games show no forecast. A warning shows for wind 15+ mph or gusts 25+, rain chance 50%+, or 32°F or colder. Made-up: 12 mph wind with 26 mph gusts is flagged.',
    misconception: 'A weather warning isn\'t an automatic Under. Forecasts can change before kickoff, and sportsbooks see the same forecast, so the total may already have moved for it (Betting 101 lesson 13).',
    related: ['total', 'over-under', 'passing-yards', 'line'],
  },
  'demo-data': {
    technical: 'Demo data is a made-up set of players, teams, games and prices built into the app, so you can practice reading the cards. The status bar says DEMO DATA and each card has a DEMO tag. The built-in demo\'s prices are judged by the time it was made, not today\'s clock, so it looks the same any day you open it.',
    misconception: 'A demo card marked "Worth a look" isn\'t a tip. Its players, prices and results are invented to show how the screens work, so they say nothing about any real game.',
    related: ['snapshot', 'worth-a-look', 'prop', 'capture-time'],
  },
};

// T54e's own change, pinned at both ends so later glossary tasks (T54f, ...) can't break the history check:
// BEFORE = the T54e spec commit (just before the build), AFTER = the T54e build commit.
const BEFORE = 'e4420f3';
const AFTER = 'fb392b5';
function gitShow(rev, file) {
  try { return execFileSync('git', ['show', rev + ':' + file], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return null; }
}
const oldGlossarySrc = gitShow(BEFORE, 'app/src/glossary.js');
const newGlossarySrc = gitShow(AFTER, 'app/src/glossary.js');
const noGit = oldGlossarySrc && newGlossarySrc ? false : 'T54e commits not available in git';
function loadGlossary(src, name) {
  const m = new Module(path.join(__dirname, '..', 'src', name));
  m.filename = m.id; m.paths = Module._nodeModulePaths(path.dirname(m.id));
  m._compile(src, m.id);
  return m.exports.TERMS;
}

test('T54e: the 10 text fields and 5 related lists equal the spec text exactly', () => {
  FIVE.forEach((k) => {
    assert.equal(T[k].technical, SPEC[k].technical, k + '.technical');
    assert.equal(T[k].misconception, SPEC[k].misconception, k + '.misconception');
    assert.deepEqual(T[k].related, SPEC[k].related, k + '.related');
  });
});

test('T54e: within the size limits (technical <= 320, mix-up <= 220)', () => {
  FIVE.forEach((k) => {
    assert.ok(T[k].technical.length <= 320, k + '.technical is ' + T[k].technical.length + ' chars');
    assert.ok(T[k].misconception.length <= 220, k + '.misconception is ' + T[k].misconception.length + ' chars');
  });
});

test('T54e: related words are real glossary words, not the word itself, not repeated, never Pass', () => {
  FIVE.forEach((k) => {
    T[k].related.forEach((r) => {
      assert.ok(T[r], k + ' -> unknown related word ' + r);
      assert.notEqual(r, k, k + ' relates to itself');
    });
    assert.equal(new Set(T[k].related).size, T[k].related.length, k + ' repeats a related word');
    assert.ok(!T[k].related.includes('pass'), k + ' must not relate to pass');
  });
});

test('T54e: the help sheet shows the three headings in E6 order (after the story and "On this screen", before the video note)', () => {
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

test('T54e: division place numbers follow the division_place rule (1 + teams with a higher win %)', () => {
  assert.equal(7 / 10, 0.7);
  assert.equal(6 / 10, 0.6);
  assert.equal(2 / 10, 0.2);
  [[7, 3], [6, 4], [2, 8]].forEach(([w, l]) => assert.equal(w + l, 10));
  // Same as exact_pct: (2 × wins + ties) ÷ (2 × games).
  assert.equal((2 * 7 + 0) / (2 * 10), 0.7);
  const pct = [0.7, 0.6, 0.6, 0.2];
  const places = pct.map((p) => 1 + pct.filter((q) => q > p).length);
  assert.deepEqual(places, [1, 2, 2, 4]);
  const tied = pct.map((p) => pct.filter((q) => q === p).length > 1);
  assert.deepEqual(tied, [false, true, true, false]);
  const t = T['division-place'].technical;
  assert.ok(t.includes('7–3, 6–4, 6–4 and 2–8'));
  assert.ok(t.includes('1st, 2nd tied, 2nd tied and 4th of 4'));
});

test('T54e: last meetings and weather numbers match the app\'s own weather code', () => {
  assert.equal(2 + 1, 3);
  assert.ok(T['head-to-head'].technical.includes('"won 2 of the last 3" = 2 wins and 1 loss'));

  const ex = { temp: 50, wind: 12, gust: 26, rainChance: 0 };
  assert.deepEqual(games.weatherFlags(ex), { rain: false, wind: true, cold: false });
  assert.equal(games.weatherFlags({ temp: 50, wind: 14, gust: 24, rainChance: 0 }).wind, false);
  assert.equal(games.weatherFlags({ temp: 50, wind: 15, gust: 0, rainChance: 0 }).wind, true);
  assert.equal(games.weatherFlags({ temp: 50, wind: 0, gust: 0, rainChance: 50 }).rain, true);
  assert.equal(games.weatherFlags({ temp: 50, wind: 0, gust: 0, rainChance: 49 }).rain, false);
  assert.equal(games.weatherFlags({ temp: 32, wind: 0, gust: 0, rainChance: 0 }).cold, true);
  assert.equal(games.weatherFlags({ temp: 33, wind: 0, gust: 0, rainChance: 0 }).cold, false);
  assert.ok(games.describeWeather(ex).text.includes('gusts 26'), 'gusts shown: 26 > 12 + 5');
  assert.ok(26 > 12 + 5);
  assert.equal(games.weatherDelay([], Date.now()), 30 * 60 * 1000);
  const w = T.weather.technical;
  assert.ok(w.includes('wind 15+ mph or gusts 25+, rain chance 50%+, or 32°F or colder'));
  assert.ok(w.includes('every 30 minutes, every 10 during a game'));
  assert.ok(w.includes('12 mph wind with 26 mph gusts is flagged'));
});

test('T54e: "Betting 101 lesson N" references point at the right lessons', () => {
  assert.equal(LESSONS[12].id, 'line-movement');
  assert.ok(JSON.stringify(LESSONS[12]).includes('weather'), 'lesson 13 mentions weather');
  assert.equal(LESSONS[16].id, 'prop-averages');
  assert.equal(LESSONS[19].id, 'matchup-home-away');
  assert.ok(JSON.stringify(LESSONS[19]).includes('venue'), 'lesson 20 mentions the venue');
  const refs = {};
  FIVE.forEach((k) => {
    const m = T[k].misconception.match(/Betting 101 lessons? ([\d ,and]+)\)/);
    if (m) refs[k] = m[1].match(/\d+/g).map(Number);
  });
  assert.deepEqual(refs, { 'head-to-head': [17, 20], 'neutral-site': [20], weather: [13] });
});

// Plain string checks on source files, so a later wording change there flags this text for review.
// The spec quotes some of these with their JS quotes; in the source they sit inside longer strings
// (' (neutral site)', ' · Neutral site ', '<p ...>No meetings ...</p>', '...">IMPORTED '), so only the inner text is matched.
test('T54e: the app facts the text states are still in the source', () => {
  const g = read('app/src/games.js');
  ['(neutral site)\'', '\' · Playoffs\'', 'No meetings in our data (since 1999).', 'Neutral site \'', 'so weather doesn\\\'t matter.', '10 * 60 * 1000 : 30 * 60 * 1000']
    .forEach((s) => assert.ok(g.includes(s), 'games.js: ' + s));
  const r = read('app/src/render.js');
  ['\'DEMO DATA\'', '>DEMO<', 'IMPORTED \''].forEach((s) => assert.ok(r.includes(s), 'render.js: ' + s));
  assert.ok(read('app/src/freshness.js').includes('builtInDemo === true'), 'freshness.js: builtInDemo === true');
  const py = read('scripts/pick_reasons.py');
  ['Fraction(2 * w + t, 2 * len(gs))', 'game_type'].forEach((s) => assert.ok(py.includes(s), 'pick_reasons.py: ' + s));
});

test('T54e: text hygiene (made-up, no real teams, no ASCII minus, clean endings)', () => {
  const hasNumbers = /[+−-]\d|\d\.5\b|\d–\d|\$\d/;
  const reEsc = (n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const realNames = [];
  Object.keys(teams.TEAMS).forEach((code) => {
    const full = teams.TEAMS[code][0];
    realNames.push(new RegExp('\\b' + reEsc(full) + '\\b', 'i'), new RegExp('\\b' + reEsc(full.split(' ').slice(-1)[0]) + '\\b', 'i'));
  });
  assert.ok(realNames.some((re) => re.test('the bills won')), 'nickname check still catches a team name');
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

test('T54e: no promise words in the new text', () => {
  FIVE.forEach((k) => {
    TEXT_FIELDS.forEach((f) => assert.equal(plain.bannedIn(T[k][f]), null, k + '.' + f));
  });
});

// Acceptance 5: search reads term, aliases and short meaning only, so the new text adds no results.
test('T54e: Glossary tab and library search give the same results with or without the new text', () => {
  const stripped = {};
  Object.keys(T).forEach((k) => {
    const copy = Object.assign({}, T[k]);
    if (FIVE.includes(k)) NEW_FIELDS.forEach((f) => delete copy[f]);
    stripped[k] = copy;
  });
  const tab = (terms, q) => Object.keys(terms).filter((k) => (terms[k].term + ' ' + (terms[k].aliases || []).join(' ') + ' ' + terms[k].short).toLowerCase().includes(q));
  ['division', 'standings', 'h2h', 'neutral', 'london', 'wind', 'forecast', 'demo', 'made-up', 'tie-breakers', 'open-meteo', 'playoffs'].forEach((q) => {
    assert.deepEqual(tab(T, q), tab(stripped, q), 'Glossary tab: ' + q);
    const now = S.search(q, { terms: T, findTerm: glossary.findTerm, lessons: LESSONS });
    const before = S.search(q, { terms: stripped, findTerm: glossary.findTerm, lessons: LESSONS });
    assert.deepEqual(now, before, 'library search: ' + q);
  });
});

test('T54e: Break-even, Hit rate, Pass and Sportsbook still have no exact meaning or mix-up; QB has none of the three', () => {
  ['break-even', 'hit-rate', 'pass', 'sportsbook'].forEach((k) => {
    TEXT_FIELDS.forEach((f) => assert.ok(!(f in T[k]), k + ' must not have ' + f));
  });
  NEW_FIELDS.forEach((f) => assert.ok(!(f in T.qb), 'qb must not have ' + f));
});

test('T54e: T54e itself (e4420f3 -> fb392b5) added only the 15 new fields (T54/T54b/T54c/T54d words byte-identical)', { skip: noGit }, () => {
  const OLD = loadGlossary(oldGlossarySrc, 'glossary-before-t54e.js');
  const T = loadGlossary(newGlossarySrc, 'glossary-after-t54e.js');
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
  EARLIER.forEach((k) => assert.equal(JSON.stringify(T[k]), JSON.stringify(OLD[k]), 'T54–T54d ' + k + ' byte-identical'));
});

// ---- Browser: acceptance 1 and 2 (via the Glossary tab), 3, 4 and 6 at 320 / 390 / 1280, plus a double-click ----
let FILE, srv, browser;
async function setup() {
  if (browser) return;
  FILE = path.join(__dirname, '..', '.test-t54e-' + process.pid + '.html');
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
  test('T54e browser ' + width + 'px: Division place -> Last meetings -> Neutral site; Weather -> Total; demo DEMO DATA -> Snapshot; keyboard reaches each related word', { skip, timeout: 180000 }, async () => {
    const { ctx, p } = await open(width);
    try {
      // Acceptance 1 (fixture has no "How they're doing" data, so through the Glossary tab): Division place -> Last meetings -> Neutral site.
      await openFromGlossary(p, 'division-place');
      await sheetHasSections(p, 'division-place', width);
      await related(p, 'head-to-head').click();
      await sheetHasSections(p, 'head-to-head', width);
      await related(p, 'neutral-site').click();
      await sheetHasSections(p, 'neutral-site', width);
      await closeSheet(p);

      // Acceptance 2 (no live forecast, outside requests are blocked, so through the Glossary tab): Weather -> Total.
      await openFromGlossary(p, 'weather');
      await sheetHasSections(p, 'weather', width);
      await related(p, 'total').click();
      assert.match(await title(p), titleRe('total'));
      assert.ok((await p.locator('#sheet-body').innerText()).includes(T.total.short), 'Total sheet as before');
      await noSideScroll(p, width);
      await closeSheet(p);

      // Acceptance 3: Best Props, Load demo, tap DEMO DATA in the status bar, then Snapshot under Related words.
      await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('props'); window.scrollTo(0, 0); });
      await p.locator('#btn-demo').click();
      await clickTerm(p, '#status', 'demo-data');
      await sheetHasSections(p, 'demo-data', width);
      await related(p, 'snapshot').click();
      assert.match(await title(p), titleRe('snapshot'));
      assert.ok((await p.locator('#sheet-body').innerText()).includes(T.snapshot.short), 'Snapshot sheet as before');
      await noSideScroll(p, width);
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

  test('T54e browser ' + width + 'px: double-click on a new related word opens only that word (T49)', { skip, timeout: 120000 }, async () => {
    const { ctx, p } = await open(width);
    try {
      // head-to-head <-> neutral-site and division-place -> record sit near each other, so a stray second click would land on another word.
      const pairs = [['division-place', 'record'], ['head-to-head', 'neutral-site'], ['neutral-site', 'head-to-head'], ['weather', 'total'], ['demo-data', 'snapshot']];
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
