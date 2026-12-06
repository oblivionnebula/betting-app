// "Why this pick" in football words (Nebula, 2026-11-29): bullets made by scripts/pick_reasons.py into app/samples/app-data.json,
// drawn by app/src/picks.js. Checks the numbers against games.csv (recomputed here in JS), 3–5 short bullets, no banned words,
// the market % and model numbers, and the card layout. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const picks = require('../src/picks.js');
const plain = require('../src/plain.js');

const ROOT = path.join(__dirname, '..', '..');
const DATA_FILE = path.join(__dirname, '..', 'samples', 'app-data.json');
const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
const withWhy = data.upcoming.filter((g) => g.why);
const nick = (name) => String(name).split(/\s+/).pop();

// This season's completed games from games.csv, per team (a second, independent count).
function seasonStats(file) {
  const lines = fs.readFileSync(file || path.join(ROOT, 'data', 'nflverse', 'games.csv'), 'utf8').trim().split('\n');
  const head = lines[0].split(',');
  const col = (name) => head.indexOf(name);
  const games = lines.slice(1).map((l) => l.split(',')).filter((r) => r[col('season')] === '2026' && r[col('game_type')] === 'REG' && r[col('result')] !== '')
    .sort((a, b) => (a[col('gameday')] + a[col('game_id')]).localeCompare(b[col('gameday')] + b[col('game_id')]));
  const T = {};
  const add = (t, pf, pa) => (T[t] = T[t] || []).push({ pf, pa });
  games.forEach((r) => {
    const hs = Number(r[col('home_score')]), as = Number(r[col('away_score')]);
    add(r[col('home_team')], hs, as); add(r[col('away_team')], as, hs);
  });
  const out = {};
  Object.keys(T).forEach((t) => {
    const g = T[t], w = g.filter((x) => x.pf > x.pa).length, l = g.filter((x) => x.pf < x.pa).length, ties = g.length - w - l;
    out[t] = { record: w + '–' + l + (ties ? '–' + ties : ''), last5: g.slice(-5).filter((x) => x.pf > x.pa).length,
      pf: (g.reduce((s, x) => s + x.pf, 0) / g.length).toFixed(1), pa: (g.reduce((s, x) => s + x.pa, 0) / g.length).toFixed(1) };
  });
  return out;
}
const S = seasonStats();

// Spot checks on named week-12 games use frozen Nov 29 inputs (fixtures/reasons-2026-11-29: that day's games.csv,
// model v1 rows and games), so a weekly data refresh doesn't move them. The bullets are made fresh by today's
// scripts/pick_reasons.py, so a code change still shows up here.
const FROZEN = path.join(__dirname, 'fixtures', 'reasons-2026-11-29');
const FROZEN_S = seasonStats(path.join(FROZEN, 'games.csv'));
let frozenCache = null;
function frozenWhy(id) {
  if (!frozenCache) {
    const code = ['import json, os, sys; sys.path.insert(0, "scripts")',
      'from pick_reasons import add_reasons',
      'd = json.load(open(os.path.join(sys.argv[1], "inputs.json")))',
      'add_reasons(d["upcoming"], d["names"], path=os.path.join(sys.argv[1], "games.csv"), gl_rows=d["gl"])',
      'print(json.dumps({g["id"]: g.get("why") for g in d["upcoming"]}))'].join('\n');
    frozenCache = JSON.parse(execFileSync('python3', ['-c', code, FROZEN], { cwd: ROOT, encoding: 'utf8' }));
  }
  return frozenCache[id];
}
const noPython = (() => { try { execFileSync('python3', ['--version']); return false; } catch (e) { return 'python3 not available'; } })();

function allLists() {
  const out = [];
  withWhy.forEach((g) => ['likely', 'spread', 'total', 'ml'].forEach((k) => { if (g.why[k]) out.push({ g, k, side: g.why[k].side, bullets: g.why[k].bullets }); }));
  return out;
}

test('the sample data has Why bullets for this week, and every list is 3–5 short bullets', () => {
  const lists = allLists();
  assert.ok(lists.length >= 10, 'lists: ' + lists.length);
  lists.forEach(({ g, k, bullets }) => {
    assert.ok(bullets.length >= 3 && bullets.length <= 5, g.id + ' ' + k + ': ' + bullets.length + ' bullets');
    bullets.forEach((b) => assert.ok(b.split(/\s+/).length <= 14, 'too long (' + b.split(/\s+/).length + ' words): ' + b));
  });
  // Every model pick shown on Our Picks has its own list.
  data.upcoming.filter((g) => g.leans).forEach((g) => ['spread', 'total', 'ml'].forEach((m) => {
    const side = g.leans[m] && g.leans[m].side;
    if (side) assert.deepEqual(picks.whyFor(g, m, side).length >= 3, true, g.id + ' ' + m);
  }));
});

test('no banned words: no locks, no "bet this", no guarantees, no made-up news', () => {
  const banned = /\blocks?\b|bet this|guarantee|sure thing|can't lose|cannot lose|free money|injur|ruled out|questionable|news/i;
  const { QB_NAMES } = require('./qb-names.js'); // W2l: an exact real QB name (e.g. Drew Lock) is not a promise
  allLists().forEach(({ bullets }) => bullets.forEach((b) => assert.doesNotMatch(plain.withoutNames(b, QB_NAMES, /\blocks?\b/i), banned, b)));
});

test('numbers match games.csv: records, last 5 and points per game for every team named', () => {
  const byNick = {};
  data.upcoming.forEach((g) => { byNick[nick(g.awayName)] = g.away; byNick[nick(g.homeName)] = g.home; });
  let checked = 0;
  allLists().forEach(({ bullets }) => bullets.forEach((b) => {
    let m;
    const rec = /(\w+) are ([\d–]+) this season; (\w+) are ([\d–]+)\./.exec(b);
    if (rec) { assert.equal(S[byNick[rec[1]]].record, rec[2], b); assert.equal(S[byNick[rec[3]]].record, rec[4], b); checked++; }
    if ((m = /(\w+) won (\d) of their last 5; (\w+) won (\d)/.exec(b))) { assert.equal(S[byNick[m[1]]].last5, Number(m[2]), b); assert.equal(S[byNick[m[3]]].last5, Number(m[4]), b); checked++; }
    if ((m = /(\w+) score ([\d.]+),? (?:and )?allow ([\d.]+) a game; (\w+) score ([\d.]+), allow ([\d.]+)\./.exec(b))) {
      assert.deepEqual([S[byNick[m[1]]].pf, S[byNick[m[1]]].pa, S[byNick[m[4]]].pf, S[byNick[m[4]]].pa], [m[2], m[3], m[5], m[6]], b); checked++;
    }
    if ((m = /^(\w+) score ([\d.]+) a game; (\w+) allow ([\d.]+)\.$/.exec(b))) { assert.equal(S[byNick[m[1]]].pf, m[2], b); assert.equal(S[byNick[m[3]]].pa, m[4], b); checked++; }
  }));
  assert.ok(checked >= 20, 'checked ' + checked + ' bullets');
});

test('week-12 spot checks on frozen Nov 29 data: Raiders/Browns records, Giants/Colts and Seahawks/49ers model lines, Texans at home', { skip: noPython }, () => {
  // One team spelled out: the Raiders and Browns from games.csv.
  const g = frozenWhy('2026_12_LV_CLE');
  assert.ok(g.likely.bullets.includes('Browns are ' + FROZEN_S.CLE.record + ' this season; Raiders are ' + FROZEN_S.LV.record + '.'), g.likely.bullets.join(' | '));
  const ind = frozenWhy('2026_12_NYG_IND').ml.bullets;
  assert.ok(ind.includes('Watch out: team strength favors the Giants: Giants +0.3, Colts −5.8.'), ind.join(' | '));
  assert.ok(ind.some((b) => /^Watch out: our model subtracts 3 points: (Anthony )?Richardson (started just \d+ of \d+ Colts games|has no Colts starts in 2026\.|hasn't started a Colts game in 2026\.)/.test(b)), ind.join(' | '));
  const sf = frozenWhy('2026_12_SEA_SF').spread.bullets;
  assert.ok(sf.includes('Our model subtracts 3 points: Sam Darnold started just 4 of 10 Seahawks games.'), sf.join(' | '));
  // Real data: the Texans' 1–4 home record shows on both Texans model picks.
  const hou = frozenWhy('2026_12_BAL_HOU');
  ['spread', 'ml'].forEach((m) => assert.ok(hou[m].bullets.includes('Watch out: Texans are only 1–4 at home this season.'), m));
});

test('Most likely: first bullet is the market favorite with the same no-vig % the app uses; same favorite as the card', () => {
  withWhy.filter((g) => g.why.likely).forEach((g) => {
    const side = g.homeML < g.awayML ? 'HOME' : 'AWAY';
    assert.equal(g.why.likely.side, side, g.id);
    const p = plain.noVigChance(side === 'HOME' ? g.homeML : g.awayML, side === 'HOME' ? g.awayML : g.homeML).p;
    assert.equal(g.why.likely.bullets[0], 'The betting market favors the ' + nick(side === 'HOME' ? g.homeName : g.awayName) + ': about ' + Math.round(p * 100) + '% after removing the sportsbook\'s cut.');
  });
});

test('model picks: first bullet is what the model expects, from its own numbers', () => {
  withWhy.forEach((g) => {
    const L = g.leans;
    if (g.why.total) assert.match(g.why.total.bullets[0], new RegExp('^Our model expects about ' + Math.round(L.projTotal) + ' points; the over/under line is ' + g.total + '\\.$'));
    if (g.why.spread) assert.match(g.why.spread.bullets[0], new RegExp('^Our model expects (the \\w+ by about ' + Math.round(Math.abs(L.projMargin)) + '|a very close game);'));
    if (g.why.ml) {
      const mine = g.why.ml.side === 'HOME' ? L.modelHomeWin : 1 - L.modelHomeWin;
      assert.match(g.why.ml.bullets[0], new RegExp('win about ' + Math.round(mine * 100) + ' in 100 games like this'));
    }
    ['spread', 'ml'].forEach((m) => { if (g.why[m]) assert.match(g.why[m].bullets[1], /^(Team strength, points better than average|Watch out: team strength favors the \w+): \w+ [+−]\d+\.\d, \w+ [+−]\d+\.\d\.$/); });
  });
});

test('the stored bullets are exactly what scripts/pick_reasons.py makes today (data is up to date)', { skip: (() => { try { execFileSync('python3', ['--version']); return false; } catch (e) { return 'python3 not available'; } })() }, () => {
  const code = [
    'import json, sys; sys.path.insert(0, "scripts")',
    'from pick_reasons import add_reasons',
    'd = json.load(open(sys.argv[1])); gl = {r["game"]: r for r in json.load(open("backtests/game_lines_v1_rows.json"))}',
    'up = [dict((k, v) for k, v in g.items() if k != "why") for g in d["upcoming"]]',
    'names = dict([(g["away"], g["awayName"]) for g in up] + [(g["home"], g["homeName"]) for g in up] + [(g["away"], g["awayName"]) for g in d["lastweek"]] + [(g["home"], g["homeName"]) for g in d["lastweek"]])',
    'add_reasons(up, names, gl_rows=gl); print(json.dumps({g["id"]: g.get("why") for g in up}))'].join('\n');
  const fresh = JSON.parse(execFileSync('python3', ['-c', code, DATA_FILE], { cwd: ROOT, encoding: 'utf8' }));
  data.upcoming.forEach((g) => assert.deepEqual(fresh[g.id] || undefined, g.why || undefined, g.id));
});

test('card: Most likely face shows no Why; all Why bullets and the note once lead "Why? Show me more"; last 5 moved to the face (G1); Watch out is marked', () => {
  const g = withWhy.find((x) => x.why.likely && x.why.likely.bullets.some((b) => /^Watch out:/.test(b)));
  assert.ok(g, 'a sample game with a Watch out');
  const html = picks.likelyCardHtml({ g, side: g.why.likely.side, bucket: data.mostLikely.buckets[0] });
  const [card, more] = html.split('class="more-btn"');
  const panel = /<div class="form-panel">[\s\S]*$/.exec(card);
  assert.ok(panel, 'G1: "How they\'re doing" is on the card face');
  assert.doesNotMatch(card.replace(panel[0], ''), /why-|<li/, 'nothing from Why on the card face');
  assert.match(more, /^ aria-expanded="false" aria-controls="more-ml-[^"]+" data-more="Why\? Show me more ▾">Why\? Show me more ▾<\/button><div class="more" id="more-ml-[^"]+" hidden><p class="why-label">Why<\/p><ul class="why why-list">/, 'Why leads the expand');
  assert.equal((more.match(/<li/g) || []).length, g.why.likely.bullets.length);
  assert.equal((html.match(/why-note/g) || []).length, 1, 'note once per card');
  assert.match(more, /<li class="why-watch"><b>Watch out:<\/b> /);
  assert.doesNotMatch(more, /why-last5|last 5 \(newest first\)/, 'G1: last 5 left Show me more (it is on the face now)');
  assert.match(panel[0], /<span class="form-chip is-[WLT] num">[WLT] \d+–\d+ (vs|at) /);
  // No Why data (older files): the card is unchanged, no empty list.
  const bare = Object.assign({}, g); delete bare.why;
  delete bare.form;
  assert.doesNotMatch(picks.likelyCardHtml({ g: bare, side: 'HOME', bucket: data.mostLikely.buckets[0] }), /why-|more-btn|form-panel/);
  assert.deepEqual(picks.whyFor(g, 'likely', g.why.likely.side === 'HOME' ? 'AWAY' : 'HOME'), [], 'other side: no bullets');
  assert.equal(picks.whyHtml([]), '');
  assert.equal(picks.WHY_NOTE, 'Reasons explain the pick — they don\'t guarantee it.');
});

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

test('browser 390px on the real sample data: Why on every Our Picks card; model Why inside Show me more', { skip }, async () => {
  const { buildHtml } = require('../build.js');
  const { pathToFileURL } = require('url');
  const file = path.join(__dirname, '..', '.test-why-' + process.pid + '.html');
  fs.writeFileSync(file, buildHtml({ dataFile: DATA_FILE }));
  const browser = await playwright.chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await context.clock.setFixedTime(new Date('2026-11-29T12:00:00Z')); // Sunday morning, before the week-12 games
    await context.addInitScript(() => localStorage.setItem('bl-age-ok', 'yes'));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(pathToFileURL(file).href);
    const body = page.locator('#picks-body');
    const likely = body.locator('.ml-card');
    assert.ok(await likely.count() >= 1);
    for (let i = 0; i < await likely.count(); i++) {
      const c = likely.nth(i);
      assert.equal(await c.locator(':scope > .why-list, :scope > .why-note, :scope > .why-label').count(), 0, 'card face unchanged');
      assert.ok(await c.locator('.ml-hit').isVisible());
      const btn = c.locator(':scope > .more-btn');
      assert.equal((await btn.innerText()).trim(), 'Why? Show me more ▾');
      assert.ok((await btn.boundingBox()).height >= 44, 'tap target');
      assert.equal(await c.locator('.more .why-list > li').first().isVisible(), false, 'closed at first');
      await btn.click();
      const shown = c.locator('.more .why-list > li');
      const n = await shown.count();
      assert.ok(n >= 3 && n <= 5, 'bullets: ' + n);
      assert.ok(await shown.first().isVisible(), 'the expand opens and shows the bullets');
      assert.match(await shown.first().innerText(), /^The betting market favors the \w+: about \d+% after removing the sportsbook's cut\.$/);
      assert.equal((await c.locator('.more .why-note').innerText()).trim(), 'Reasons explain the pick — they don\'t guarantee it.');
      assert.equal(await c.locator('.more .why-last5, .more .form-panel').count(), 0, 'G1: last 5 is not in Show me more');
      assert.equal(await c.locator(':scope > .form-panel').count(), 1, 'G1: the panel is on the card face');
      assert.equal((await btn.innerText()).trim(), 'Show less ▴');
      await btn.click();
      assert.equal((await btn.innerText()).trim(), 'Why? Show me more ▾', 'label comes back when closed');
      await btn.click();
      assert.doesNotMatch(await c.innerText(), /\block\b|bet this|chance to win/i);
    }
    const model = body.locator('.pick-card');
    assert.ok(await model.count() >= 1);
    for (let i = 0; i < await model.count(); i++) {
      const c = model.nth(i);
      assert.equal(await c.locator(':scope > .why-list').count(), 0, 'model Why sits inside Show me more');
      await c.locator(':scope > .more-btn').click();
      const n = await c.locator('.more .why-list > li').count();
      assert.ok(n >= 3 && n <= 5, 'model bullets: ' + n);
      assert.match(await c.locator('.more .why-list > li').first().innerText(), /^Our model/);
      assert.equal(await c.locator('.more .why-note').count(), 1);
      assert.equal(await c.locator('.more .pick-reason').count(), 0, 'the Why list replaces the one-line reason');
    }
    const rose = await body.locator('li.why-watch').first().evaluate((e) => getComputedStyle(e, '::marker').color);
    assert.equal(rose, 'rgb(244, 63, 94)', 'Watch out marker is rose');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(overflow, false, 'no sideways scroll at 390px');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    try { fs.unlinkSync(file); } catch (e) { /* gone */ }
  }
});

// ---- Tester's honesty fixes (2026-11-29) ----
test('model picks: lines that help the other team say "Watch out:" (team strength, quarterback change, rest)', () => {
  let checked = 0;
  withWhy.forEach((g) => ['spread', 'ml'].forEach((m) => {
    const w = g.why[m];
    if (!w) return;
    const me = nick(w.side === 'HOME' ? g.homeName : g.awayName);
    w.bullets.forEach((b) => {
      let x;
      if ((x = /^(Watch out: )?[Oo]ur model subtracts 3 points: .+ (?:started (?:just )?\d+ of \d+ (\w+) games|hasn't started a (\w+) game in 2026|has no (\w+) starts in 2026)\.$/.exec(b))) {
        assert.equal(!!x[1], (x[2] || x[3] || x[4]) === me, g.id + ' ' + m + ': ' + b); checked++;
      }
      if (/subtracts 3 points/.test(b)) assert.doesNotMatch(b, / yet\b|this season/, 'a quarterback line must name the season it counts: ' + b);
      assert.doesNotMatch(b, /usual starter/, 'old wording: ' + b);
      if ((x = /^(Watch out: )?(\w+) had \d+ more days of rest/.exec(b))) { assert.equal(!!x[1], x[2] !== me, b); checked++; }
      if (/strength/.test(b)) {
        const nums = {};
        b.replace(/(\w+) ([+−]\d+\.\d)/g, (_, t, v) => { nums[t] = Number(v.replace('−', '-')); });
        const op = Object.keys(nums).find((t) => t !== me);
        assert.equal(/^Watch out:/.test(b), nums[me] < nums[op], g.id + ' ' + m + ': ' + b);
        checked++;
      }
    });
  }));
  assert.ok(checked >= 10, 'checked ' + checked);
  // Named-game spot checks (Giants/Colts, Seahawks/49ers): see the frozen week-12 test above.
});

const PY = (body) => JSON.parse(execFileSync('python3', ['-c', 'import sys, json; sys.path.insert(0, "scripts")\nimport pick_reasons as P\n' + body], { cwd: ROOT, encoding: 'utf8' }));

test('model picks: a line against the pick is never dropped for fixed model lines; football lines come first; 3–5 bullets', { skip: noPython }, () => {
  const r = PY([
    'first = ["Our model expects X.", "Team strength: A +3, B -3."]',
    'factors = [("B quarterback change.", True), ("A had more rest.", True)]',
    'items = [("A have the better record.", True), ("A won more lately.", True), ("Watch out: A are 1-4 at home.", False)]',
    'none = [("A have the better record.", True)]',
    'print(json.dumps([P.choose_model(first, factors, items), P.choose_model(first, [], none), P.choose_model(first, factors, [("Watch out: B better.", False)])]))'].join('\n'));
  assert.ok(r[0].includes('Watch out: A are 1-4 at home.'), r[0].join(' | '));
  assert.ok(r[0].includes('A have the better record.'), 'a football line is kept');
  assert.equal(r[0].length, 5);
  assert.equal(r[0][r[0].length - 1], 'Watch out: A are 1-4 at home.', 'Watch out goes last');
  assert.deepEqual(r[1], ['Our model expects X.', 'Team strength: A +3, B -3.', 'A have the better record.']);
  assert.ok(r[2].includes('Watch out: B better.'));
  // Real data (Texans 1–4 at home): see the frozen week-12 test above.
  // Every model list with a Watch out somewhere in the Most likely list for the same team shows at least one Watch out.
  withWhy.forEach((g) => ['spread', 'ml'].forEach((m) => {
    const w = g.why[m], l = g.why.likely;
    if (w && l && l.side === w.side && l.bullets.some((b) => /^Watch out:/.test(b))) assert.ok(w.bullets.some((b) => /^Watch out:/.test(b)), g.id + ' ' + m);
  }));
});

test('no "last 5" line when a team has played fewer than 3 games ("won 1 of their last 1")', { skip: noPython }, () => {
  const r = PY([
    'g = lambda pf, pa, home=True: dict(opp="X", home=home, pf=pf, pa=pa, date="2026-09-10")',
    'S = {"AAA": P.stats([g(20, 10)]), "BBB": P.stats([g(10, 20), g(10, 20), g(10, 20), g(10, 20)])}',
    'S3 = {"AAA": P.stats([g(20, 10)] * 3), "BBB": S["BBB"]}',
    'me, op = dict(code="AAA", n="As"), dict(code="BBB", n="Bs")',
    'print(json.dumps([[t for t, _ in P.football(me, op, S, True)], [t for t, _ in P.football(me, op, S3, True)]]))'].join('\n'));
  assert.ok(r[0].every((t) => !/last \d/.test(t)), r[0].join(' | '));
  assert.ok(r[1].includes('As won 3 of their last 3; Bs won 0 of 4.'), r[1].join(' | '));
  allLists().forEach(({ bullets }) => bullets.forEach((b) => assert.doesNotMatch(b, /of their last [12]\b/, b)));
});

test('halves round up like the app (31.25 → 31.3, 12.5 → 13), not Python\'s round-half-to-even', { skip: noPython }, () => {
  const r = PY('print(json.dumps([P.one(31.25), P.one(29.25), P.signed(-0.25), P.rnd(12.5), P.rnd(0.5), P.one(31.24)]))');
  assert.deepEqual(r, ['31.3', '29.3', '−0.3', 13, 1, '31.2']);
  assert.deepEqual([(31.25).toFixed(1), Math.round(12.5)], ['31.3', 13], 'same as the JavaScript the app and these tests use');
});
