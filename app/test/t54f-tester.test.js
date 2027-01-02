// T54f tester checks (Tess): extra edge cases beyond app/test/t54f-snapshot-capture-line-words.test.js.
// - T54f's own change (863637e -> fde91e0), pinned at BOTH ends: only glossary.js, index.html and the new test changed;
//   index.html grew by under 4 KB and carries the new text; every other word (Break-even, Hit rate, Pass, Payout,
//   Sportsbook, Public betting %, QB, T54–T54e) is byte-identical across it; only the two rule lines were rewritten
// - the text equals the spec FILE (docs/specs/t54f-...md at 863637e, parsed), not a hand copy of it
// - a fresh build (buildHtml) equals the committed app/index.html at fde91e0 and in the working copy
// - EVERY number in the new text is accounted for, tied to freshness.js / lessons where it exists
// - freshness edges: 12 h exactly, 12 h + 1 s, 12.4 h (rounds to "12 hours old"), future capture, missing capture time,
//   no odds; "Opening, closing and historical prices always get a Pass" through every decideVerdict branch and the
//   real buildCards pipeline, including a pasted snapshot judged on the device clock
// - the built-in demo really has an early capture in a new snapshot (the Capture time mix-up), and it is a Pass
// - browser: pasted data "IMPORTED SNAPSHOT" -> Snapshot sheet, opening/closing cards show Pass with the reason;
//   demo card with the 18-hour-old price; Enter and Space on every Related word of the five; double-click on every
//   Related word and on the data-bar / card words; 320x568 reach
// Served over http by test/serve.js; every outside request is blocked. Fake data only. Run: node --test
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
const schema = require('../src/schema.js');
const S = require('../src/library-search.js');
const { LESSONS } = require('../src/lessons.js');
const { buildHtml } = require('../build.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

const T = glossary.TERMS;
const FIVE = ['snapshot', 'capture-time', 'opening-line', 'closing-line', 'reverse-line-movement'];
const TEXT_FIELDS = ['technical', 'misconception'];
const ADDED = { snapshot: ['technical', 'misconception', 'related'], 'capture-time': ['technical', 'misconception', 'related'],
  'opening-line': TEXT_FIELDS, 'closing-line': TEXT_FIELDS, 'reverse-line-movement': TEXT_FIELDS };
const EARLIER = ['moneyline', 'spread', 'total', 'parlay', 'push', 'over-under', 'odds', 'minus-odds', 'plus-odds', 'prop',
  'line', 'half-point', 'stake', 'payout', 'hit-miss', 'bankroll', 'record', 'last-5', 'points-per-game', 'consensus',
  'division-place', 'head-to-head', 'neutral-site', 'weather', 'demo-data'];
const ROOT = path.join(__dirname, '..', '..');
const DEMO = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'samples', 'demo-snapshot.json'), 'utf8'));

const BEFORE = '863637e';
const AFTER = 'fde91e0';
function git(args) {
  try { return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return null; }
}
const gitShow = (rev, file) => git(['show', rev + ':' + file]);
const oldGlossarySrc = gitShow(BEFORE, 'app/src/glossary.js');
const newGlossarySrc = gitShow(AFTER, 'app/src/glossary.js');
const specMd = gitShow(BEFORE, 'docs/specs/t54f-snapshot-capture-line-words.md');
const noGit = oldGlossarySrc && newGlossarySrc && specMd ? false : 'T54f commits not available in git';
function loadGlossary(src, name) {
  const m = new Module(path.join(__dirname, '..', 'src', name));
  m.filename = m.id; m.paths = Module._nodeModulePaths(path.dirname(m.id));
  m._compile(src, m.id);
  return m.exports.TERMS;
}

test('T54f Tess: T54f itself (863637e -> fde91e0) changed only glossary.js, index.html and its new test', { skip: noGit }, () => {
  const files = git(['diff', '--name-only', BEFORE, AFTER]).trim().split('\n').sort();
  assert.deepEqual(files, ['app/index.html', 'app/src/glossary.js', 'app/test/t54f-snapshot-capture-line-words.test.js']);
});

test('T54f Tess: T54f grew index.html by under 4 KB and put the new text in it', { skip: noGit }, () => {
  const before = gitShow(BEFORE, 'app/index.html');
  const after = gitShow(AFTER, 'app/index.html');
  const grew = Buffer.byteLength(after) - Buffer.byteLength(before);
  assert.ok(grew > 0 && grew < 4096, 'grew by ' + grew + ' bytes');
  const NEW = loadGlossary(newGlossarySrc, 'glossary-t54f-tess.js');
  FIVE.forEach((k) => TEXT_FIELDS.forEach((f) => assert.ok(after.includes(NEW[k][f].replace(/'/g, "\\'")), k + '.' + f + ' in index.html in full')));
});

test('T54f Tess: a fresh build equals the committed index.html (at fde91e0 and today)', { skip: noGit }, () => {
  const fresh = buildHtml();
  assert.ok(fresh === gitShow(AFTER, 'app/index.html'), 'fresh build differs from app/index.html at ' + AFTER);
  assert.ok(fresh === fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), 'fresh build differs from app/index.html today');
});

test('T54f Tess: across T54f, every word except the five is byte-identical; only the two rule lines were rewritten', { skip: noGit }, () => {
  const OLD = loadGlossary(oldGlossarySrc, 'glossary-before-t54f-tess.js');
  const NEW = loadGlossary(newGlossarySrc, 'glossary-after-t54f-tess.js');
  assert.deepEqual(Object.keys(NEW), Object.keys(OLD));
  Object.keys(NEW).forEach((k) => {
    if (FIVE.includes(k)) {
      ADDED[k].forEach((f) => assert.ok(!(f in OLD[k]) && (f in NEW[k]), k + '.' + f + ' added'));
      Object.keys(OLD[k]).forEach((f) => assert.deepEqual(NEW[k][f], OLD[k][f], k + '.' + f + ' unchanged'));
      assert.equal(Object.keys(NEW[k]).length, Object.keys(OLD[k]).length + ADDED[k].length, k + ' no other field');
    } else {
      assert.equal(JSON.stringify(NEW[k]), JSON.stringify(OLD[k]), k + ' unchanged');
    }
  });
  ['break-even', 'hit-rate', 'pass', 'payout', 'sportsbook', 'public-betting', 'qb', 'steam', 'clv'].concat(EARLIER).forEach((k) => {
    assert.equal(JSON.stringify(NEW[k]), JSON.stringify(OLD[k]), k + ' byte-identical');
    assert.equal(JSON.stringify(T[k]), JSON.stringify(OLD[k]), k + ' byte-identical today');
  });
  ['opening-line', 'closing-line', 'reverse-line-movement'].forEach((k) => {
    const keys = Object.keys(NEW[k]);
    assert.ok(keys.indexOf('misconception') < keys.indexOf('related'), k + ': new text sits before its old Related words');
  });
  const diff = git(['diff', '-U0', BEFORE, AFTER, '--', 'app/src/glossary.js']);
  const removed = diff.split('\n').filter((l) => l.startsWith('-') && !l.startsWith('---'));
  assert.equal(removed.length, 2, 'only the Snapshot and Capture time rule lines were rewritten (to add a comma)');
  removed.forEach((l) => assert.match(l, /^-\s+rule: '.*' \},$/));
});

test('T54f Tess: the text equals the spec file itself (parsed from docs/specs at 863637e)', { skip: noGit }, () => {
  const secs = specMd.split(/^### `/m).slice(1);
  assert.deepEqual(secs.map((s) => s.match(/^([a-z-]+)`/)[1]), FIVE, 'five spec sections, in order');
  secs.forEach((s) => {
    const k = s.match(/^([a-z-]+)`/)[1];
    TEXT_FIELDS.forEach((f) => {
      const m = s.match(new RegExp('\\*\\*' + f + ':\\*\\* `([^`]+)`'));
      assert.ok(m, k + '.' + f + ' in spec');
      assert.equal(T[k][f], m[1], k + '.' + f + ' word for word');
    });
    const r = s.match(/\*\*related:\*\* `(\[[^`]+\])`/) || s.match(/keep `related` as it is: `(\[[^`]+\])`/);
    assert.deepEqual(T[k].related, JSON.parse(r[1].replace(/'/g, '"')), k + '.related');
  });
  // Typographic minus everywhere a price or spread appears; no ASCII hyphen before a digit.
  FIVE.forEach((k) => TEXT_FIELDS.forEach((f) => {
    assert.ok(!/-\d/.test(T[k][f]), k + '.' + f + ' ASCII minus');
    (T[k][f].match(/.\d+\.5\b|.110\b/g) || []).forEach((s) => assert.ok(/^[−( ]/.test(s) || /^from /.test(s), k + '.' + f + ': ' + s));
  }));
});

test('T54f Tess: every number in the new text is accounted for', () => {
  const nums = (t) => t.match(/\d+(?:\.\d+)?%?/g) || [];
  const lesson = (id) => String(LESSONS.findIndex((l) => l.id === id) + 1);
  const limit = String(freshness.STALE_AFTER_HOURS);
  // 9:00 am -> 8:00 pm and 10:00 pm, worked out with the app's own freshness code on a made-up late kickoff.
  const cap = { american_odds: -110, snapshot_type: 'current', captured_at: '2026-10-04T09:00:00-04:00' };
  const game = { kickoff: '2026-10-04T23:59:00-04:00' };
  const judged = freshness.priceStatus(cap, game, new Date('2026-10-04T20:00:00-04:00'));
  const passed = freshness.priceStatus(cap, game, new Date('2026-10-04T22:00:00-04:00'));
  assert.equal(judged.fresh, true);
  assert.equal(passed.fresh, false);
  const l13 = LESSONS[Number(lesson('line-movement')) - 1];
  const m13 = l13.example.title.match(/opens −(\d\.5) −(\d+) and closes −(\d\.5) −(\d+)/);
  assert.ok(m13, 'lesson 13 made-up game');
  const [, open, openPrice, close, closePrice] = m13;
  const pct = JSON.stringify(LESSONS[Number(lesson('reading-line-moves')) - 1]).match(/(\d+)% of bets were on Team B/)[1] + '%';
  const moved = String(Number(close) - Number(open));
  const expected = {
    'snapshot.technical': [],
    'snapshot.misconception': ['101', lesson('line-movement')],
    'capture-time.technical': [limit, '9', '00', '8', '00', String(judged.ageHours), '10', '00', String(passed.ageHours)],
    'capture-time.misconception': [],
    'opening-line.technical': [open, openPrice],
    'opening-line.misconception': [open, close, '3', '101', lesson('line-movement')],
    'closing-line.technical': [open, openPrice, close, closePrice, close, closePrice],
    'closing-line.misconception': [close, '1', close, '101', lesson('closing-line-value')],
    'reverse-line-movement.technical': [pct, open, close, moved, moved],
    'reverse-line-movement.misconception': ['101', lesson('reading-line-moves')],
  };
  assert.deepEqual([limit, String(judged.ageHours), String(passed.ageHours), open, close, openPrice, pct, moved], ['12', '11', '13', '2.5', '4.5', '110', '70%', '2']);
  FIVE.forEach((k) => TEXT_FIELDS.forEach((f) => assert.deepEqual(nums(T[k][f]), expected[k + '.' + f], k + '.' + f + ' numbers')));
  // Margins: wins by 3 covers −2.5 (and lesson 13 itself says "win by 3+"); wins by 1 doesn't cover −4.5.
  assert.ok(3 > Number(open) && 3 < Number(close) && 1 < Number(close));
  assert.ok(l13.example.lines.some((x) => x.includes('Team A wins by 3 or 4: −2.5 wins, −4.5 loses')), 'lesson 13 agrees: by 3, −2.5 wins');
  assert.ok(l13.quiz.some((q) => /keeps the line you took/.test(q.why)), 'lesson 13: a bet keeps the line you took');
  const l11 = JSON.stringify(LESSONS[Number(lesson('closing-line-value')) - 1]);
  assert.ok(/not proof the bet wins/.test(l11), 'lesson 11: beating the close is not proof');
  assert.ok(/news comes out|as bets come in/.test(JSON.stringify(l13)), 'lesson 13: lines move on news and bets');
});

// ---- Freshness edges (the rule the Capture time and Snapshot text describe) ----
const GAME = { kickoff: '2026-10-04T23:30:00-04:00' };
const price = (extra) => Object.assign({ american_odds: -110, snapshot_type: 'current', captured_at: '2026-10-04T09:00:00-04:00' }, extra || {});
const at = (iso) => new Date('2026-10-04T' + iso + '-04:00');

test('T54f Tess: 12-hour edge: exactly 12 h fresh, 12 h + 1 s stale; reason rounds the hours', () => {
  assert.equal(freshness.priceStatus(price(), GAME, at('21:00:00')).fresh, true, 'exactly 12 h');
  const over = freshness.priceStatus(price(), GAME, at('21:00:01'));
  assert.equal(over.fresh, false, '12 h + 1 s');
  // Existing behaviour, not T54f text: 12 h 24 m is stale yet reads "12 hours old (limit 12)".
  assert.equal(freshness.priceStatus(price(), GAME, at('21:24:00')).reason, 'Price is 12 hours old (limit 12)');
  assert.equal(freshness.priceStatus(price(), GAME, at('21:30:00')).reason, 'Price is 13 hours old (limit 12)');
  assert.equal(freshness.priceStatus(price(), GAME, at('09:00:00')).fresh, true, 'zero hours old');
});

test('T54f Tess: no verdict without odds, capture time, before-kickoff capture, a game not yet started', () => {
  const st = (p, t) => freshness.priceStatus(p, GAME, at(t));
  assert.equal(st(price({ captured_at: null }), '10:00:00').reason, 'Unknown when this price was captured');
  assert.equal(st(price({ american_odds: null }), '10:00:00').reason, 'No price in this snapshot');
  assert.equal(st(price({ captured_at: '2026-10-04T23:30:00-04:00' }), '10:00:00').reason, 'Price was captured after kickoff');
  assert.equal(st(price(), '23:30:00').reason, 'The game has already started');
  assert.equal(st(price({ captured_at: '2026-10-04T11:00:01-04:00' }), '10:00:00').fresh, false, 'captured over an hour after now');
  assert.equal(st(price({ captured_at: '2026-10-04T11:00:00-04:00' }), '10:00:00').fresh, true, 'captured exactly an hour after now is allowed');
  // null snapshot_type (allowed by schema, shown as "Type: unknown") is judged like a current price.
  assert.equal(st(price({ snapshot_type: null }), '10:00:00').fresh, true);
});

test('T54f Tess: opening, closing and historical prices get a Pass through every decideVerdict branch', () => {
  ['opening', 'closing', 'historical'].forEach((type) => {
    [at('09:00:01'), at('10:00:00'), at('20:59:59')].forEach((now) => {
      const s = freshness.priceStatus(price({ snapshot_type: type }), GAME, now);
      assert.equal(s.fresh, false, type + ' even when brand new');
      [true, false].forEach((isBetMGM) => [{ games: 0 }, { games: 999 }].forEach((record) => [null, -1, 0, 0.5, 99].forEach((edge) => {
        const v = cards.decideVerdict({ market: price({ snapshot_type: type }), isBetMGM, bookLabel: isBetMGM ? 'BetMGM' : 'Other book', price: s, record, edge });
        assert.equal(v.verdict, 'pass', type + ' ' + isBetMGM + ' ' + record.games + ' ' + edge);
      })));
    });
  });
});

test('T54f Tess: every card in a pasted snapshot of opening / closing / historical prices is a Pass (device clock)', () => {
  ['opening', 'closing', 'historical'].forEach((type) => {
    const snap = JSON.parse(JSON.stringify(DEMO));
    snap.metadata.status = 'imported';
    snap.markets.forEach((m) => { m.snapshot_type = type; });
    const r = schema.parseSnapshotText(JSON.stringify(snap));
    assert.ok(r.ok, type + ' pasted snapshot is accepted');
    const now = new Date(Date.parse(DEMO.metadata.generated_at) + 3600e3); // an hour after it was made: prices are recent
    const out = cards.buildCards(r.snapshot, now, { builtInDemo: false });
    assert.ok(out.length > 0);
    out.forEach((c) => assert.equal(c.verdict, 'pass', type + ' ' + c.id));
  });
  const bad = JSON.parse(JSON.stringify(DEMO));
  bad.markets[0].snapshot_type = 'live';
  assert.equal(schema.parseSnapshotText(JSON.stringify(bad)).ok, false, 'only the four types are accepted');
});

test('T54f Tess: the built-in demo has an early price in a new snapshot, and it is a Pass (Capture time mix-up)', () => {
  const out = cards.buildCards(DEMO, new Date('2031-07-15T12:00:00Z'), { builtInDemo: true });
  const made = Date.parse(DEMO.metadata.generated_at);
  const early = DEMO.markets.filter((m) => m.american_odds !== null && (made - Date.parse(m.captured_at)) / 3600e3 > freshness.STALE_AFTER_HOURS);
  assert.ok(early.length > 0, 'an old capture time inside a new snapshot');
  early.forEach((m) => {
    const c = out.find((x) => x.market.id === m.id);
    if (c) { assert.equal(c.verdict, 'pass'); assert.match(c.price.reason, /^Price is \d+ hours old \(limit 12\)$/); }
  });
  assert.ok(out.some((c) => c.verdict === 'pass' && /hours old/.test(c.price.reason)), 'a demo card shows the old-price Pass');
  // Every card shows "Captured", even with no capture time.
  const snap = JSON.parse(JSON.stringify(DEMO));
  snap.markets.forEach((m) => { m.captured_at = null; });
  cards.buildCards(snap, new Date(), { builtInDemo: true }).forEach((c) => {
    const h = render.renderCards([c], snap);
    assert.ok(h.includes('data-term="capture-time"') && /Captured<\/[a-z]+> <span class="num">unknown/.test(h), c.id + ' Captured unknown');
  });
});

test('T54f Tess: words that already linked to the five now land on sheets with the new sections', () => {
  const into = {};
  Object.keys(T).forEach((k) => (T[k].related || []).forEach((r) => { if (FIVE.includes(r)) (into[r] = into[r] || []).push(k); }));
  assert.ok((into.snapshot || []).includes('demo-data') && (into['capture-time'] || []).includes('demo-data'), 'Demo data links to both');
  FIVE.forEach((k) => {
    const h = render.renderHelpEntry(k);
    ['The exact meaning', 'Common mix-up', 'Related words'].forEach((hd) => assert.equal((h.match(new RegExp('class="eyebrow">' + hd + '<', 'g')) || []).length, 1, k + ' one ' + hd));
    assert.ok(!/\[\[|\]\]|undefined|NaN/.test(h), k + ' no leftovers');
    assert.ok(!h.includes('data-open-term="' + k + '"'), k + ' does not link to itself');
    TEXT_FIELDS.forEach((f) => assert.equal(h.split(render.esc(T[k][f])).length - 1, 1, k + '.' + f + ' shown once, escaped'));
    if (/"/.test(T[k].technical + T[k].misconception)) assert.ok(h.includes('&quot;'), k + ' double quotes escaped');
  });
});

test('T54f Tess: search ignores strings that only live in the new text', () => {
  const stripped = {};
  Object.keys(T).forEach((k) => {
    const copy = Object.assign({}, T[k]);
    if (FIVE.includes(k)) ADDED[k].forEach((f) => delete copy[f]);
    stripped[k] = copy;
  });
  ['snapshot', 'SNAPSHOT', 'captured', 'timestamp', 'opener', 'the close', 'rlm', 'stale', 'made-up', 'historical', '12 hours',
    'pros', 'kickoff', 'verdict', 'website', 'injuries', 'unverified', 'market', '−2.5', '−4.5 −110', '70%', '9:00 am', '"opening"',
    'Best Props', 'data bar', 'Pass', '', '   ', 'team a']
    .forEach((q) => {
      const now = S.search(q, { terms: T, findTerm: glossary.findTerm, lessons: LESSONS });
      const before = S.search(q, { terms: stripped, findTerm: glossary.findTerm, lessons: LESSONS });
      assert.deepEqual(now, before, 'library search: ' + JSON.stringify(q));
    });
});

// ---- Browser ----
let FIX, srv, browser;
async function setup() {
  if (browser) return;
  FIX = path.join(__dirname, '..', '.test-t54ft-fix-' + process.pid + '.html');
  fs.writeFileSync(FIX, buildHtml({ dataFile: path.join(__dirname, 'fixtures', 'app-data.json'), ufcDir: path.join(__dirname, 'fixtures', 'ufc') }));
  srv = await startServer();
  browser = await playwright.chromium.launch();
}
test.after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.close();
  if (FIX) { try { fs.unlinkSync(FIX); } catch (e) { /* gone */ } }
});

async function open(width, opts) {
  await setup();
  opts = opts || {};
  const ctx = await browser.newContext({ viewport: { width, height: opts.height || 800 } });
  const outside = [];
  await ctx.route('**/*', (r) => (srv.isOwn(r.request().url()) ? r.continue() : (outside.push(r.request().url()), r.abort())));
  await ctx.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); localStorage.setItem('fts-tip-dismissed', '1'); } catch (e) { /* none */ } });
  const p = await ctx.newPage();
  if (opts.time) await p.clock.setFixedTime(opts.time);
  p.errors = [];
  p.outside = outside;
  p.on('pageerror', (e) => p.errors.push(String(e)));
  await p.goto(srv.urlFor(FIX));
  return { ctx, p };
}
const title = async (p) => (await p.textContent('#sheet-title')).trim();
const re = (k) => new RegExp('^' + T[k].term.replace(/[()/.%]/g, '\\$&') + '$');
const related = (p, k) => p.locator('#sheet-body .gloss-related .word[data-open-term="' + k + '"]');
const sheetOpen = (p) => p.evaluate(() => !document.getElementById('sheet-backdrop').hidden);
const backShown = (p) => p.evaluate(() => !document.getElementById('sheet-back').hidden);
async function fits(p, where) {
  const f = await p.evaluate(() => {
    const b = document.getElementById('sheet-body');
    return { page: document.documentElement.scrollWidth <= window.innerWidth, body: b.scrollWidth <= b.clientWidth + 1 };
  });
  assert.ok(f.page, where + ': page scrolls sideways');
  assert.ok(f.body, where + ': sheet body scrolls sideways');
}
async function hasSections(p, k, where) {
  assert.ok(await sheetOpen(p), where + ': sheet open');
  assert.match(await title(p), re(k), where);
  const body = await p.locator('#sheet-body').innerText();
  TEXT_FIELDS.forEach((f) => assert.ok(body.includes(T[k][f]), where + ': ' + f + ' verbatim'));
  ['short', 'story', 'screen', 'rule'].forEach((f) => assert.ok(body.includes(T[k][f]), where + ': ' + f + ' as before'));
  assert.deepEqual((await p.locator('#sheet-body .gloss-related .word').allInnerTexts()).map((s) => s.trim()), T[k].related.map((r) => T[r].term), where + ' related order');
  await fits(p, where);
}
async function openFromGlossary(p, k) {
  if (await sheetOpen(p)) await p.evaluate(() => window.BL.ui.closeSheet());
  await p.evaluate(() => window.BL.ui.selectTab('glossary'));
  await p.fill('#gloss-search', '');
  await p.locator('.gloss-item[data-open-term="' + k + '"]').evaluate((el) => el.click());
  assert.match(await title(p), re(k));
}
async function toProps(p) {
  await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('props'); window.scrollTo(0, 0); });
}

for (const width of [320, 390, 1280]) {
  test('T54f Tess ' + width + 'px: pasted snapshot: IMPORTED SNAPSHOT opens Snapshot; opening/closing cards are a Pass with the reason', { skip, timeout: 120000 }, async () => {
    const made = Date.parse(DEMO.metadata.generated_at);
    const { ctx, p } = await open(width, { time: made + 3600e3 });
    try {
      const snap = JSON.parse(JSON.stringify(DEMO));
      snap.metadata.status = 'imported';
      snap.metadata.source = 'Made-up pasted test data';
      snap.markets.forEach((m) => { if (m.id === 'demo-m1') m.snapshot_type = 'opening'; if (m.id === 'demo-m3') m.snapshot_type = 'closing'; });
      await toProps(p);
      await p.locator('#btn-paste').click();
      await p.fill('#import-text', JSON.stringify(snap));
      await p.locator('#btn-import').click();
      assert.match(await p.locator('#import-msg').innerText(), /Snapshot loaded/);
      const status = await p.locator('#status').innerText();
      assert.match(status, /IMPORTED SNAPSHOT/);
      assert.ok(status.includes('Made-up pasted test data'), 'data bar shows where it came from');
      const typeCards = { opening: 'an opening', closing: 'a closing' };
      for (const [type, art] of Object.entries(typeCards)) {
        const card = p.locator('#cards .card', { hasText: 'Type: ' + type });
        assert.equal(await card.count(), 1, type + ' card shown');
        const txt = await card.innerText();
        assert.ok(txt.includes('This is ' + art + ' price from the past, not a current price'), type + ' reason shown');
        assert.ok(!(await card.locator('.term[data-term="worth-a-look"]').count()), type + ' card is not Worth a look');
      }
      const w = p.locator('#status .term[data-term="snapshot"]').first();
      await w.scrollIntoViewIfNeeded();
      await w.click();
      await hasSections(p, 'snapshot', width + ' IMPORTED SNAPSHOT');
      await related(p, 'opening-line').click();
      await hasSections(p, 'opening-line', width + ' Snapshot -> Opening line');
      await p.locator('#sheet-back').click();
      await related(p, 'closing-line').click();
      await hasSections(p, 'closing-line', width + ' Snapshot -> Closing line');
      assert.deepEqual(p.errors, []);
      // The clock here (Dec 2026) makes fixture games upcoming, so the app's existing kickoff-forecast and live-score
      // checks try to go out; both are blocked. Nothing else may be attempted.
      assert.deepEqual(p.outside.filter((u) => !u.startsWith('https://site.api.espn.com/') && !u.startsWith('https://api.open-meteo.com/')), [], 'no other outside requests');
    } finally { await ctx.close(); }
  });

  test('T54f Tess ' + width + 'px: demo: the 18-hour-old card is a Pass; double-click on data-bar Snapshot and card Captured opens one sheet', { skip, timeout: 120000 }, async () => {
    const { ctx, p } = await open(width, { time: Date.parse('2027-01-02T12:00:00Z') });
    try {
      await toProps(p);
      await p.locator('#btn-demo').click();
      assert.ok((await p.locator('#cards').innerText()).includes('Price is 18 hours old (limit 12)'), 'old capture in the demo is a Pass');
      for (const [scope, k] of [['#status', 'snapshot'], ['#cards', 'capture-time']]) {
        const w = p.locator(scope + ' .term[data-term="' + k + '"]:visible').first();
        await w.scrollIntoViewIfNeeded();
        await w.dblclick();
        assert.ok(await sheetOpen(p), scope + ' dblclick: sheet open');
        assert.match(await title(p), re(k), scope + ' dblclick');
        assert.equal(await backShown(p), false, scope + ' dblclick: only one sheet (no Back)');
        await hasSections(p, k, scope + ' dblclick');
        await p.evaluate(() => window.BL.ui.closeSheet());
      }
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T54f Tess ' + width + 'px: Enter and Space open every Related word of the five; Back returns', { skip, timeout: 240000 }, async () => {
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
            await p.locator('#sheet-back').focus();
            await p.keyboard.press('Enter');
            assert.match(await title(p), re(k), k + ' -> ' + r + ' -> Back');
          }
        }
      }
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T54f Tess ' + width + 'px: double-click on every Related word of the five opens only that word', { skip, timeout: 180000 }, async () => {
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
          assert.equal(await backShown(p), false, k + ': back at the first sheet');
        }
      }
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}

test('T54f Tess 320x568: the last Related word of each of the five can be scrolled to and opened', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await open(320, { height: 568 });
  try {
    for (const k of FIVE) {
      await openFromGlossary(p, k);
      await fits(p, k + ' at 320x568');
      const last = T[k].related[T[k].related.length - 1];
      const w = related(p, last);
      await w.scrollIntoViewIfNeeded();
      const b = await w.boundingBox();
      assert.ok(b && b.y >= 0 && b.y + b.height <= 568 + 1, k + ': last Related word inside the screen (bottom ' + (b && b.y + b.height) + ')');
      const hit = await p.evaluate(({ x, y, key }) => { const el = document.elementFromPoint(x, y); return !!el && !!el.closest('[data-open-term="' + key + '"]'); }, { x: b.x + b.width / 2, y: b.y + b.height / 2, key: last });
      assert.ok(hit, k + ': last Related word not covered');
      await w.click();
      assert.match(await title(p), re(last), k + ' -> ' + last);
    }
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});
