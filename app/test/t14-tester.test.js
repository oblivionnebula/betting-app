// Tess's checks for T14 (results of the 8 Broncos-Steelers practice picks), on top of t14-forward-results.test.js.
// The results are worked out again here from the saved picks and the free stats files, sharing no code with the
// grader. Odd cases use made-up edits of the data. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { pathToFileURL } = require('url');
const results = require('../src/results.js');
const { buildHtml, withoutPrices } = require('../build.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const ROOT = path.join(__dirname, '..', '..');
const DATA = path.join(ROOT, 'app/samples/app-data.json');
const json = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const load = () => JSON.parse(fs.readFileSync(DATA, 'utf8'));
const saved = () => json('data/snapshots/2026_12_DEN_PIT-graded-receiving.json').picks.filter((p) => p.grade !== 'PASS');
const cards = (h) => (h.match(/<article class="card[\s\S]*?<\/article>/g) || []);
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/ ([.,:])/g, '$1');
const cents = (n) => Math.round(n * 100);

// Small CSV reader that understands quoted cells.
function csv(s) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  const head = rows.shift();
  return rows.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((k, i) => [k, r[i]])));
}

function recompute() {
  const stats = csv(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'data/nflverse/stats_player_week_2026.csv.gz'))).toString('utf8')).filter((r) => r.game_id === '2026_12_DEN_PIT');
  const snaps = json('data/results/2026_12_DEN_PIT-offense-snaps.json').players;
  return saved().map((p) => {
    const mine = stats.filter((r) => r.player_display_name === p.player && r.team === p.team), snap = snaps.filter((s) => s.player === p.player && s.team === p.team);
    assert.ok(mine.length <= 1 && snap.length === 1, p.player);
    if (!mine.length) { // no stats row: he must have played, and the team's yards must all be accounted for
      assert.ok(snap[0].offense_snaps > 0, p.player);
      const sum = (c) => stats.filter((r) => r.team === p.team).reduce((a, r) => a + Number(r[c] || 0), 0);
      assert.equal(sum('passing_yards'), sum('receiving_yards'));
    }
    const yards = mine.length ? Number(mine[0].receiving_yards) : 0, diff = p.side === 'OVER' ? yards - p.line : p.line - yards;
    const win = p.odds > 0 ? p.odds : 100 / (-p.odds / 100);
    return { player: p.player, yards, result: diff > 0 ? 'Won' : diff < 0 ? 'Lost' : 'Push', profit: cents(diff > 0 ? win : diff < 0 ? -100 : 0),
      note: mine.length ? [Number(mine[0].receptions), Number(mine[0].targets)] : snap[0].offense_snaps };
  });
}

test('Tess T14: all 8 results, yards, notes and the total match a separate recount', () => {
  const R = load().results, mine = recompute();
  assert.equal(mine.length, 8);
  assert.deepEqual(R.forward.map((p) => [p.player, p.actual, p.result, cents(p.profit)]), mine.map((m) => [m.player, m.yards, m.result, m.profit]));
  assert.equal(mine.reduce((a, m) => a + m.profit, 0), -3545);
  assert.equal(cents(R.forwardSummary.profit), -3545);
  mine.forEach((m, i) => {
    const n = R.forward[i].note, s = (x, w, many) => x + ' ' + (x === 1 ? w : many);
    if (Array.isArray(m.note)) assert.equal(n, s(m.note[0], 'catch', 'catches') + ' on ' + s(m.note[1], 'target', 'targets') + '.');
    else assert.ok(n.includes('played ' + m.note + ' offense snaps') && n.includes('no catches'), n);
  });
});

test('Tess T14: each card shows the saved side, line, price, grade and every reason word for word', () => {
  const d = load(), c = cards(results.renderResults(d));
  saved().forEach((p, i) => {
    const t = text(c[i]), items = (c[i].match(/<li>[\s\S]*?<\/li>/g) || []).map((x) => x.replace(/<[^>]+>/g, ''));
    assert.ok(t.includes(p.player + ': ' + (p.side === 'OVER' ? 'Over' : 'Under') + ' ' + p.line + ' ' + (p.odds > 0 ? '+' : '−') + Math.abs(p.odds)), t);
    assert.ok(t.includes('Grade ' + p.grade + ' · ' + p.score + '/100'), t);
    assert.deepEqual(items, p.why.concat(p.watch));
    assert.ok(t.includes((p.breakeven * 100).toFixed(1) + '%'), t);
  });
});

test('Tess T14: the forward section and the Lab list claim no edge', () => {
  const d = load(), h = results.renderResults(d), t = text(h.slice(h.indexOf('Locked before kickoff'), h.indexOf('Look-back:')));
  [t, d.lab.next.join(' ')].forEach((s) => assert.doesNotMatch(s, /\bedge\b|profitable|beats? the (book|market)|guarantee|\block of\b|sure thing|value bet|works!|winning rule/i));
  assert.match(t, /One game is too few to tell if the rule works\./);
  assert.match(text(h), /Practice only: no real money\./);
  assert.ok(!/Broncos|Steelers|Graded after the game/.test(d.lab.next.join(' ')));
});

// ---- made-up cases, summary worked out here the way build_app_data.py does ----
function withPicks(picks) {
  const d = load(), n = (r) => picks.filter((p) => p.result === r).length;
  d.results.forward = picks;
  d.results.forwardSummary = { picks: picks.length, won: n('Won'), lost: n('Lost'), pushes: n('Push'), voids: n('Void'), waiting: picks.filter((p) => p.status === 'waiting').length,
    stake: 100, profit: Math.round(picks.reduce((a, p) => a + cents(p.profit || 0), 0)) / 100 };
  return d;
}
const base = () => load().results.forward;
const set = (p, o) => Object.assign({}, p, o);
const wait = (p) => { const x = set(p, { status: 'waiting' }); ['result', 'actual', 'profit', 'note'].forEach((k) => delete x[k]); return x; };
const VOID = { result: 'Void', actual: null, profit: 0, note: "He didn't play, so the pick is void." };
const CASES = {
  'none graded': [() => base().map(wait), /kickoff\. No results yet\./, 8],
  'partly graded': [() => base().map((p, i) => (i < 3 ? wait(p) : p)), /3 won, 2 lost, 3 still waiting, up \$69\.31 so far/, 3],
  push: [() => base().map((p, i) => (i ? p : set(p, { line: 53, actual: 53, result: 'Push', profit: 0 }))), /4 won, 3 lost, 1 push \(money back\), up \$64\.55 /, 0],
  void: [() => base().map((p, i) => (i ? p : set(p, VOID))), /4 won, 3 lost, 1 void \(no bet\), up \$64\.55 /, 0],
  'all void': [() => base().map((p) => set(p, VOID)), /0 won, 0 lost, 8 void \(no bet\), no money up or down/, 0],
  'all won': [() => base().map((p) => set(p, { result: 'Won', profit: 100 })), /8 won, 0 lost, up \$800 /, 0],
  'even money': [() => base().slice(0, 2).map((p, i) => set(p, { odds: 100, result: i ? 'Won' : 'Lost', profit: i ? 100 : -100 })), /these 2 practice picks before kickoff: 1 won, 1 lost, no money up or down/, 0],
  'one pick': [() => base().slice(0, 1), /this practice pick before kickoff: 0 won, 1 lost, down \$100 if you'd risked \$100\./, 0],
  'one huge price': [() => [set(base()[1], { odds: 250000, profit: 250000 })], /up \$250,000 if/, 0],
};
Object.keys(CASES).forEach((k) => test('Tess T14 made-up case: ' + k, () => {
  const [make, want, waiting] = CASES[k], d = withPicks(make()), h = results.renderResults(d), fwd = cards(h).slice(0, d.results.forward.length).join('');
  assert.match(text(h), want);
  assert.equal((h.match(/Waiting for the final/g) || []).length, waiting);
  assert.doesNotMatch(fwd + text(h), /undefined|NaN|null|Infinity|-0\b/);
  if (waiting === d.results.forward.length) assert.doesNotMatch(text(fwd), /actual|Won|Lost|\$/);
}));

test('Tess T14 made-up case: no picks hides the whole section, the rest of Results stays', () => {
  const t = text(results.renderResults(withPicks([])));
  assert.doesNotMatch(t, /Locked before|We saved|locked at|Dollars use|capped at B/);
  assert.match(t, /Look-back: Thanksgiving/);
});

test('Tess T14: code hidden in any text of a pick is shown as text, never run', () => {
  const x = '<img src=x onerror=alert(1)>"\'</script>';
  const d = withPicks([set(base()[0], { player: x, note: x, why: [x], watch: [x], grade: x, score: x, result: x, side: x, game: x }), wait(set(base()[1], { player: x }))]);
  const h = results.renderResults(d);
  assert.doesNotMatch(h, /<img|<\/script/i);
});

// ---- public version without prices ----
const dataIn = (h) => JSON.parse(/window\.BL_DATA = (.*);\n/.exec(h)[1]);
test('Tess T14: the no-prices page gives no price away through a pick, a reason or a card', () => {
  const d = dataIn(buildHtml({ public: true })), R = d.results, shown = text(cards(results.renderResults(d)).slice(0, 8).join(''));
  R.forward.forEach((p) => ['odds', 'profit', 'breakeven'].forEach((k) => assert.ok(!(k in p), p.player + ' ' + k)));
  assert.doesNotMatch(JSON.stringify(R.forward) + shown, /[+−-]1\d\d\b(?!%)|break even|95\.24|74\.07/);
  saved().forEach((p, i) => assert.deepEqual(R.forward[i].why.concat(R.forward[i].watch), p.why.filter((w) => !w.startsWith('Price')).concat(p.watch)));
  assert.match(shown, /Won Evan Engram/);
});

test('Tess T14: with one winner, the no-prices total would be its exact price', () => {
  // One winner on the list: the total IS its price. "up $95.24" can only be -105.
  const one = withoutPrices(withPicks([base()[1]]));
  assert.doesNotMatch(JSON.stringify(one.results) + text(results.renderResults(one)), /95\.24/, 'one winner: the total gives its price away');
});

test('Tess T14: the no-prices page has no dollar total, and does not call it even instead', () => {
  const h = buildHtml({ public: true }), R = dataIn(h).results;
  assert.ok(!('profit' in (R.forwardSummary || {})), 'forwardSummary.profit is still in the no-prices page');
  assert.doesNotMatch(h, /35\.45/, 'the total is still somewhere in the page (a code comment counts)');
  const t = text(results.renderResults(dataIn(h)));
  assert.match(t, /4 won, 4 lost/);
  assert.doesNotMatch(t, /no money up or down|undefined|NaN/, 'a hidden total must not turn into a false "even"');
});

test('Tess T14: the public page with prices keeps prices, profit and the total', () => {
  const R = dataIn(buildHtml({ public: true, prices: true })).results, mine = load().results;
  assert.deepEqual(R.forward, mine.forward);
  assert.match(text(results.renderResults({ results: R })), /down \$35\.45 if you'd risked \$100 on each/);
});

// ---- real browser ----
const PAGES = { app: {}, 'public, no prices': { public: true }, 'public, with prices': { public: true, prices: true } };
[320, 390, 1280].forEach((width) => Object.keys(PAGES).forEach((name) => {
  test('Tess T14 browser at ' + width + 'px (' + name + '): nothing cut off or overlapping, underlined words open, no errors', { skip }, async () => {
    const file = path.join(os.tmpdir(), 't14-tess-' + process.pid + '-' + width + '-' + Object.keys(PAGES).indexOf(name) + '.html');
    fs.writeFileSync(file, buildHtml(PAGES[name]));
    const browser = await playwright.chromium.launch();
    try {
      const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: width < 1000 });
      await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
      await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
      const page = await context.newPage(), errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      // Older than T14 and harmless: a page opened as a file can't fetch the news list.
      page.on('console', (m) => { if (m.type() === 'error' && !/net::ERR_FAILED|ERR_BLOCKED|news\.json\. URL scheme "file"/.test(m.text())) errors.push(m.text()); });
      await page.goto(pathToFileURL(file).href);
      await page.click('.tab[data-tab="progress"]');
      await page.click('.tab[data-tab="progress"]'); // second tap: still one copy of everything
      const got = await page.evaluate(() => {
        const box = document.getElementById('results-list'), list = [...box.querySelectorAll('article')].filter((a) => a.querySelector('[data-kind="paper"]'));
        const els = [...list, ...box.querySelectorAll('.forward-summary')].flatMap((a) => [a, ...a.querySelectorAll('*')]);
        const hit = (a, b) => { const r = a.getBoundingClientRect(), s = b.getBoundingClientRect(); return r.left < s.right - 1 && s.left < r.right - 1 && r.top < s.bottom - 1 && s.top < r.bottom - 1; };
        return {
          cards: list.length, summaries: box.querySelectorAll('.forward-summary').length,
          cut: els.filter((e) => { const s = getComputedStyle(e); return s.display !== 'inline' && s.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1; }).map((e) => e.className),
          out: els.filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < -0.5 || r.right > innerWidth + 0.5); }).map((e) => e.className),
          hits: list.filter((a) => { const k = [...a.querySelector('.card-top').children]; return hit(k[0], k[1]); }).length,
          fits: document.documentElement.scrollWidth <= innerWidth,
        };
      });
      assert.deepEqual(got, { cards: 8, summaries: 1, cut: [], out: [], hits: 0, fits: true });
      const terms = page.locator('#results-list article:has([data-kind="paper"]) .term');
      const n = await terms.count();
      assert.ok(n >= 16, n + ' underlined words');
      const opened = new Set();
      for (let i = 0; i < n; i++) {
        await terms.nth(i).scrollIntoViewIfNeeded();
        if (width < 1000) await terms.nth(i).tap(); else await terms.nth(i).click();
        await page.locator('#sheet').waitFor({ state: 'visible', timeout: 3000 }); // a tap opens the meaning
        assert.ok((await page.locator('#sheet').innerText()).trim().length > 30, 'word ' + i);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'word ' + i + ' meaning makes the page scroll sideways');
        opened.add(await terms.nth(i).getAttribute('data-term'));
        await page.keyboard.press('Escape');
        await page.locator('#sheet').waitFor({ state: 'hidden', timeout: 3000 });
      }
      assert.ok(opened.has('over-under') && opened.has('evidence-score'));
      if (process.env.T14_SHOTS) await page.screenshot({ path: path.join(process.env.T14_SHOTS, 'tess-' + width + '-' + Object.keys(PAGES).indexOf(name) + '.png'), fullPage: true });
      assert.deepEqual(errors, []);
    } finally { await browser.close(); fs.unlinkSync(file); }
  });
}));
