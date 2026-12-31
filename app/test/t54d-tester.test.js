// T54d tester checks (Tess): extra edge cases beyond app/test/t54d-bankroll-record-consensus-words.test.js.
// - T54d's own change (3011134 -> aa60529), pinned at BOTH ends so later glossary tasks can't break it:
//   only glossary.js, index.html and the new test changed; index.html grew by under 4 KB and carries the new text;
//   Break-even, Hit rate, Pass and Payout (and every other word) are byte-identical across it
// - today: the five words still carry their three fields
// - EVERY number in the new text is accounted for (not only the $ amounts), and the prices are valid odds
// - the facts the text states match the code that makes the numbers (scripts/pick_reasons.py, app/src/games.js)
// - the "Betting 101 lesson N" references point at lessons that really teach that
// - real team names: full names, cities and nicknames, case-insensitive; only the phrase "rent and bills" is allowed
// - search: strings that only appear in the new text find nothing new
// - browser: every Related word of the five opens with Enter AND Space, Back returns; double-click on every Related word
//   opens only that word; nothing scrolls sideways at 320/390/1280; on a short 320x568 screen the last Related word can
//   be reached and opened; the real Glossary tab search is unchanged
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
const NEW_FIELDS = ['technical', 'misconception', 'related'];
const TEXT_FIELDS = ['technical', 'misconception'];

// T54d's own change, pinned at both ends.
const BEFORE = '3011134';
const AFTER = 'aa60529';
const ROOT = path.join(__dirname, '..', '..');
function git(args) {
  try { return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return null; }
}
const gitShow = (rev, file) => git(['show', rev + ':' + file]);
const oldGlossarySrc = gitShow(BEFORE, 'app/src/glossary.js');
const newGlossarySrc = gitShow(AFTER, 'app/src/glossary.js');
const noGit = oldGlossarySrc && newGlossarySrc ? false : 'T54d commits not available in git';
function loadGlossary(src, name) {
  const m = new Module(path.join(__dirname, '..', 'src', name));
  m.filename = m.id; m.paths = Module._nodeModulePaths(path.dirname(m.id));
  m._compile(src, m.id);
  return m.exports.TERMS;
}

test('T54d Tess: T54d itself (3011134 -> aa60529) changed only glossary.js, index.html and its new test', { skip: noGit }, () => {
  const files = git(['diff', '--name-only', BEFORE, AFTER]).trim().split('\n').sort();
  assert.deepEqual(files, ['app/index.html', 'app/src/glossary.js', 'app/test/t54d-bankroll-record-consensus-words.test.js']);
});

test('T54d Tess: T54d itself grew index.html by under 4 KB and put the new text in it', { skip: noGit }, () => {
  const before = gitShow(BEFORE, 'app/index.html');
  const after = gitShow(AFTER, 'app/index.html');
  assert.ok(before && after, 'index.html at both commits');
  const grew = Buffer.byteLength(after) - Buffer.byteLength(before);
  assert.ok(grew > 0 && grew < 4096, 'grew by ' + grew + ' bytes');
  const NEW = loadGlossary(newGlossarySrc, 'glossary-t54d-tess.js');
  FIVE.forEach((k) => TEXT_FIELDS.forEach((f) => {
    const src = NEW[k][f].replace(/'/g, "\\'");
    assert.ok(after.includes(src), k + '.' + f + ' in index.html in full');
  }));
});

test('T54d Tess: across T54d, every word except the five is byte-identical (Break-even, Hit rate, Pass, Payout named)', { skip: noGit }, () => {
  const OLD = loadGlossary(oldGlossarySrc, 'glossary-before-t54d-tess.js');
  const NEW = loadGlossary(newGlossarySrc, 'glossary-after-t54d-tess.js');
  assert.deepEqual(Object.keys(NEW), Object.keys(OLD));
  Object.keys(NEW).forEach((k) => {
    if (FIVE.includes(k)) {
      NEW_FIELDS.forEach((f) => assert.ok(!(f in OLD[k]) && (f in NEW[k]), k + '.' + f + ' added'));
      assert.deepEqual(Object.keys(NEW[k]), Object.keys(OLD[k]).concat(NEW_FIELDS), k + ' field order');
      Object.keys(OLD[k]).forEach((f) => assert.deepEqual(NEW[k][f], OLD[k][f], k + '.' + f + ' unchanged'));
    } else {
      assert.equal(JSON.stringify(NEW[k]), JSON.stringify(OLD[k]), k + ' unchanged');
    }
  });
  ['break-even', 'hit-rate', 'pass', 'payout'].forEach((k) => {
    assert.equal(JSON.stringify(NEW[k]), JSON.stringify(OLD[k]), k + ' byte-identical');
    assert.equal(JSON.stringify(T[k]), JSON.stringify(OLD[k]), k + ' byte-identical today');
  });
  // Outside the five entries and the math comment, glossary.js lines are unchanged.
  const diff = git(['diff', '-U0', BEFORE, AFTER, '--', 'app/src/glossary.js']);
  const removed = diff.split('\n').filter((l) => l.startsWith('-') && !l.startsWith('---'));
  assert.equal(removed.length, 5, 'only the five rule lines were re-written (to add a comma)');
  removed.forEach((l) => assert.match(l, /^-\s+rule: '.*' \},$/));
});

test('T54d Tess: the five words still carry their three new fields today', () => {
  FIVE.forEach((k) => {
    TEXT_FIELDS.forEach((f) => assert.ok(typeof T[k][f] === 'string' && T[k][f].length > 20, k + '.' + f));
    assert.ok(Array.isArray(T[k].related) && T[k].related.length >= 3, k + '.related');
    T[k].related.forEach((r) => assert.ok(T[r] && r !== k && r !== 'pass', k + ' -> ' + r + ' is a real other word'));
  });
});

test('T54d Tess: every number in the new text is accounted for', () => {
  const nums = (t) => t.match(/[$−]?\d{1,3}(?:,\d{3})*(?:\.\d+)?%?/g) || [];
  const pct = (o) => odds.formatPct(odds.breakEven(o));
  const usd = (n) => '$' + n.toLocaleString('en-US');
  const bankroll = 500, unit = bankroll * 0.02, losses = 10;
  const flat = 4 * 100, chase = [100, 200, 400, 800].reduce((a, b) => a + b, 0);
  const pts = [22, 31, 17, 24], big = [45, 10, 12, 13];
  const expected = {
    'bankroll.technical': [usd(bankroll), '1', '2%', usd(unit), usd(losses * unit), (losses * unit / bankroll * 100) + '%'],
    'bankroll.misconception': ['4', usd(flat), usd(100), usd(chase), '101', '7'],
    'record.technical': ['6', '4', '1', '6', '4', '1', String(6 + 4 + 1)],
    'record.misconception': ['9', '2', '−300', pct(-300), '101', '2'],
    'last-5.technical': ['5', '27', '20', '27', '20', '5'],
    'last-5.misconception': ['5', '4', '101', '12'],
    'points-per-game.technical': ['22', '31', '17', '24', '4', String(pts.reduce((a, b) => a + b)), '4', (pts.reduce((a, b) => a + b) / 4).toFixed(1)],
    'points-per-game.misconception': ['45', '10', '12', '13', (big.reduce((a, b) => a + b) / 4).toFixed(1), String(big.filter((x) => x <= 13).length), '4', '13', '101', '17', '20'],
    'consensus.technical': ['−3', '−3.5', '−3'],
    'consensus.misconception': ['−105', pct(-105), '−115', pct(-115), '101', '8'],
  };
  assert.deepEqual(expected['bankroll.technical'], ['$500', '1', '2%', '$10', '$100', '20%']);
  assert.deepEqual(expected['bankroll.misconception'], ['4', '$400', '$100', '$1,500', '101', '7']);
  assert.deepEqual(expected['record.misconception'], ['9', '2', '−300', '75.0%', '101', '2']);
  assert.deepEqual(expected['consensus.misconception'], ['−105', '51.2%', '−115', '53.5%', '101', '8']);
  FIVE.forEach((k) => TEXT_FIELDS.forEach((f) => {
    const t = T[k][f];
    assert.deepEqual(nums(t), expected[k + '.' + f], k + '.' + f + ' numbers');
    (t.match(/[+−]\d{3}\b/g) || []).forEach((pr) => assert.ok(odds.breakEven(Number(pr.replace('−', '-'))) > 0.5, pr + ' is a valid favorite price'));
  }));
  // "9–2 favorite at −300": a −300 price is a favorite (needs over 50%).
  assert.ok(odds.breakEven(-300) > 0.5);
  // "Ten losses in a row cost $100, 20%": the bankroll survives with 80% left.
  assert.equal(bankroll - losses * unit, 400);
  // Consensus example: most books −3, one −3.5 -> the most common line is −3.
  const books = [-3, -3, -3.5];
  const mode = books.slice().sort((a, b) => books.filter((x) => x === b).length - books.filter((x) => x === a).length)[0];
  assert.equal(mode, -3);
});

test('T54d Tess: the facts the text states match the code that makes the numbers', () => {
  const py = fs.readFileSync(path.join(ROOT, 'scripts', 'pick_reasons.py'), 'utf8');
  const gs = fs.readFileSync(path.join(__dirname, '..', 'src', 'games.js'), 'utf8');
  // Record / Points a game / Last 5: this season's regular-season games with a final result.
  assert.ok(/r\['season'\] == str\(season\) and r\['game_type'\] == 'REG' and r\['result'\] != ''/.test(py), 'this season, REG only, finished');
  // Last 5: the last 5 games, newest first.
  assert.ok(py.includes('reversed(gs[-5:])'), 'last 5, newest first');
  // Chip: "W 27–20 at Team B": result, own score first, "at" = away, "vs" otherwise, neutral marked.
  assert.ok(gs.includes("var where = x.where === 'at' ? 'at' : 'vs';"), 'at = away, vs = home or neutral');
  assert.ok(gs.includes("x.res + ' ' + x.pf + '–' + x.pa + ' ' + where + ' ' + x.oppName + (x.where === 'neutral' ? ' (neutral site)' : '')"), 'chip shape');
  // Points a game to one decimal.
  assert.ok(gs.includes("Number(T.pf).toFixed(1)) + ' scored") && gs.includes("Number(T.pa).toFixed(1)) + ' allowed"), 'one decimal');
  assert.ok(gs.includes("'Records through '"), 'Records through');
  assert.ok(gs.includes("' from free public data, not BetMGM."), 'Games note');
});

test('T54d Tess: "Betting 101 lesson N" references point at lessons that teach that', () => {
  const s = (n) => JSON.stringify(LESSONS[n - 1]);
  assert.equal(LESSONS[1].id, 'moneyline');
  assert.ok(s(2).includes('favorite') && s(2).includes('[[minus-odds|minus odds]]'), 'lesson 2: favorites and minus odds');
  assert.equal(LESSONS[6].id, 'bankroll');
  assert.ok(s(7).includes('4 × $100 = down $400') && s(7).includes('$100 + $200 + $400 + $800 = down $1,500'), 'lesson 7: the same $400 / $1,500');
  assert.equal(LESSONS[7].id, 'line-shopping');
  assert.ok(s(8).includes('−105') && s(8).includes('−115'), 'lesson 8: −105 vs −115');
  assert.equal(LESSONS[11].id, 'regression-to-mean');
  assert.ok(s(12).includes('due'), 'lesson 12: "due"');
  assert.equal(LESSONS[16].id, 'prop-averages');
  assert.ok(s(17).includes('drag an average'), 'lesson 17: one game drags an average');
  assert.equal(LESSONS[19].id, 'matchup-home-away');
  assert.ok(s(20).includes('Check who they played'), 'lesson 20: who they played');
});

// Stricter than the builder's check: nicknames and cities case-insensitive; only "rent and bills" is allowed.
test('T54d Tess: no real team full names, cities or nicknames in any case (only "rent and bills" allowed)', () => {
  const reEsc = (n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const words = new Set();
  Object.keys(teams.TEAMS).forEach((code) => {
    const full = teams.TEAMS[code][0];
    const parts = full.split(' ');
    words.add(full); words.add(parts[parts.length - 1]); words.add(parts.slice(0, -1).join(' '));
  });
  const res = [...words].filter(Boolean).map((w) => new RegExp('\\b' + reEsc(w) + '\\b', 'i'));
  assert.ok(res.some((re) => re.test('the bills won')), 'lowercase nickname still caught');
  FIVE.forEach((k) => TEXT_FIELDS.forEach((f) => {
    const t = T[k][f].replace('rent and bills', 'rent and other costs');
    res.forEach((re) => assert.ok(!re.test(t), k + '.' + f + ' names ' + re.source));
  }));
  assert.equal(T.bankroll.technical.split(/bills/i).length - 1, 1, 'exactly one "bills", in "rent and bills"');
});

test('T54d Tess: help sheets show the new text escaped, once each, and every Related word renders cleanly', () => {
  FIVE.forEach((k) => {
    const h = render.renderHelpEntry(k);
    TEXT_FIELDS.forEach((f) => assert.equal(h.split(render.esc(T[k][f])).length - 1, 1, k + '.' + f + ' shown once, escaped'));
    assert.ok(h.includes('&quot;') || !/"/.test(T[k].technical + T[k].misconception), k + ' quotes escaped');
    assert.ok(!/\[\[|\]\]|undefined|NaN/.test(h), k + ' no leftovers');
    ['The exact meaning', 'Common mix-up', 'Related words'].forEach((hd) => assert.equal((h.match(new RegExp('class="eyebrow">' + hd + '<', 'g')) || []).length, 1, k + ' one ' + hd));
    assert.ok(!h.includes('data-open-term="' + k + '"'), k + ' does not link to itself');
    T[k].related.forEach((r) => {
      const hr = render.renderHelpEntry(r);
      assert.ok(hr.length > 100 && !/undefined|NaN/.test(hr), k + ' -> ' + r + ' renders');
    });
  });
});

test('T54d Tess: search ignores strings that only live in the new text', () => {
  const stripped = {};
  Object.keys(T).forEach((k) => {
    const copy = Object.assign({}, T[k]);
    if (FIVE.includes(k)) NEW_FIELDS.forEach((f) => delete copy[f]);
    stripped[k] = copy;
  });
  ['$1,500', '1,500', '$500', 'rent', 'bills', 'chasing', 'due', 'overtime', 'playoff', 'neutral', 'Records through', '23.5', '94',
    '75.0%', '51.2%', '−300', '−3.5', 'kickoff', 'free public data', 'made-up', 'Team A', 'Team B', 'hot', '', '   ', 'BANKROLL', 'Consensus']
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
  FILE = path.join(__dirname, '..', '.test-t54dt-' + process.pid + '.html');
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
  const ctx = await browser.newContext({ viewport: { width, height: opts.height || 800 } });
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
  test('T54d Tess ' + width + 'px: Enter and Space open every Related word of the five; Back returns; nothing scrolls sideways', { skip, timeout: 240000 }, async () => {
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

  test('T54d Tess ' + width + 'px: double-click on every Related word of the five opens only that word', { skip, timeout: 180000 }, async () => {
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

test('T54d Tess 320x568: the last Related word of each of the five can be scrolled to and opened', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await open(320, { height: 568 });
  try {
    for (const k of FIVE) {
      await openFromGlossary(p, k);
      await fits(p, k + ' at 320x568');
      const last = T[k].related[T[k].related.length - 1];
      const w = related(p, last);
      await w.scrollIntoViewIfNeeded();
      const b = await w.boundingBox();
      // 1px slack: scrollIntoViewIfNeeded can leave the word a fraction of a pixel past the edge (record: 568.27).
      assert.ok(b && b.y >= 0 && b.y + b.height <= 568 + 1, k + ': last Related word inside the screen after scrolling (bottom ' + (b && b.y + b.height) + ')');
      const hit = await p.evaluate(({ x, y, key }) => { const el = document.elementFromPoint(x, y); return !!el && !!el.closest('[data-open-term="' + key + '"]'); }, { x: b.x + b.width / 2, y: b.y + b.height / 2, key: last });
      assert.ok(hit, k + ': last Related word not covered by anything');
      await w.click();
      assert.match(await title(p), re(last), k + ' -> ' + last);
    }
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});

test('T54d Tess browser: Glossary tab search lists the same results with and without the new text', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await open(390);
  try {
    await p.evaluate(() => window.BL.ui.selectTab('glossary'));
    const queries = ['bankroll', 'record', 'last five', 'ppg', 'consensus', 'form', 'BANKROLL', '  record  ', '', '$1,500', 'chasing', 'due', 'rent', 'made-up', 'overtime', 'kickoff', '23.5'];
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
    assert.ok(now.bankroll.words.includes('bankroll') && now.record.words.includes('record') && now['last five'].words.includes('last-5') && now.consensus.words.includes('consensus'));
    ['made-up', 'rent', 'chasing', 'overtime', 'kickoff', '23.5'].forEach((q) => assert.ok(!now[q].words.some((w) => FIVE.includes(w)), JSON.stringify(q) + ' (new text only) finds none of the five'));
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});
