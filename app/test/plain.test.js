// Simple view (Nebula, 2026-11-28): "$100 wins $X", chance words, confidence words, plain prop questions,
// and "Show me more" on every card. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const P = require('../src/plain.js');
const games = require('../src/games.js');
const picks = require('../src/picks.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const FILE_URL = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;

test('winOn: profit on a $100 bet by default, 2 decimals, ".00" dropped', () => {
  assert.equal(P.STAKE, 100);
  // Favorites (minus odds)
  assert.equal(P.winOn(-248), '$40.32');
  assert.equal(P.winOn(-115), '$86.96');
  assert.equal(P.winOn(-120), '$83.33');
  assert.equal(P.winOn(-111), '$90.09');
  assert.equal(P.winOn(-200), '$50');
  // Underdogs (plus odds)
  assert.equal(P.winOn(205), '$205');
  assert.equal(P.winOn(425), '$425');
  assert.equal(P.winOn(15000), '$15,000');
  // Even money
  assert.equal(P.winOn(100), '$100');
  assert.equal(P.winOn(-100), '$100');
  [null, undefined, 0, 50, -99, 'x', 110.5].forEach((o) => assert.equal(P.winOn(o), null, String(o)));
});

test('winOn with a $10 stake (the moneyline "Same bet with $10" line)', () => {
  assert.equal(P.winOn(205, 10), '$20.50');
  assert.equal(P.winOn(-248, 10), '$4.03');
  assert.equal(P.winOn(100, 10), '$10');
  assert.equal(P.winOn(-115, 10), '$8.70');
  assert.equal(P.winOn(null, 10), null);
});

test('chanceWord boundaries', () => {
  const cases = [[0.95, 'Very likely'], [0.70, 'Very likely'], [0.6999, 'Likely'], [0.55, 'Likely'], [0.5499, 'Coin flip'], [0.5, 'Coin flip'],
    [0.45, 'Coin flip'], [0.4499, 'Less likely'], [0.30, 'Less likely'], [0.2999, 'Long shot'], [0.15, 'Long shot'], [0.1499, 'Big long shot'], [0.01, 'Big long shot']];
  cases.forEach(([p, w]) => assert.equal(P.chanceWord(p), w, String(p)));
  assert.equal(P.chanceWord(NaN), '');
  assert.equal(P.chanceOfOdds(-115), 'Coin flip'); // 53.5%
  assert.equal(P.chanceOfOdds(425), 'Long shot'); // 19.0%
  assert.equal(P.chanceOfOdds(-248), 'Very likely'); // 71.3%
  assert.equal(P.chanceOfOdds(null), '');
});

test('confidenceWord: "Low" for every graded pick while MODEL_PROVEN is false', () => {
  assert.equal(P.MODEL_PROVEN, false);
  assert.equal(P.CONFIDENCE_NOTE, 'Low until a model passes our tests.');
  ['A', 'B', 'C', 'D', 'F', 'a'].forEach((g) => assert.equal(P.confidenceWord(g), 'Low'));
  assert.equal(P.confidenceWord('PASS'), 'No pick');
  assert.equal(P.confidenceWord(undefined), 'No pick');
  assert.equal(P.confidenceWord('Z'), 'No pick');
});

test('confidenceWord: once proven, graded words return; still never "High"', () => {
  assert.equal(P.confidenceWord('A', true), 'Medium');
  assert.equal(P.confidenceWord('B', true), 'Medium');
  assert.equal(P.confidenceWord('C', true), 'Low');
  assert.equal(P.confidenceWord('D', true), 'Very low');
  assert.equal(P.confidenceWord('F', true), 'Very low');
  assert.equal(P.confidenceWord('PASS', true), 'No pick');
  ['A', 'B', 'C', 'D', 'F', 'PASS'].forEach((g) => [true, false].forEach((pr) => assert.doesNotMatch(P.confidenceWord(g, pr), /High/)));
});

test('noVigChance: both sides divided by their sum; −248/+205 → about 68.5%, High, "about 2 in 3"', () => {
  const be = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100));
  const expected = be(-248) / (be(-248) + be(205)); // 0.7126 / (0.7126 + 0.3279)
  const c = P.noVigChance(-248, 205);
  assert.equal(c.approx, false);
  assert.ok(Math.abs(c.p - expected) < 1e-12);
  assert.ok(Math.abs(c.p - 0.6849) < 0.0001, String(c.p));
  assert.equal(P.chanceBand(c.p), 'High');
  assert.equal(P.aboutFraction(c.p), '2 in 3');
  assert.equal(P.chanceLine(c), 'Chance it hits: High — about 2 in 3');
  // The other side adds up to 100% with it.
  assert.ok(Math.abs(P.noVigChance(205, -248).p + c.p - 1) < 1e-12);
  assert.equal(P.chanceLine(P.noVigChance(205, -248)), 'Chance it hits: Low — about 1 in 3');
  // −110 / −110 → exactly 50%: Medium, "about 1 in 2".
  assert.equal(P.chanceLine(P.noVigChance(-110, -110)), 'Chance it hits: Medium — about 1 in 2');
  assert.equal(P.noVigChance(null, -110), null);
  assert.equal(P.chanceLine(null), '');
});

test('noVigChance: one side only uses that side\'s implied % and says "about"', () => {
  const c = P.noVigChance(-248, null);
  assert.equal(c.approx, true);
  assert.ok(Math.abs(c.p - 248 / 348) < 1e-12);
  assert.equal(P.chanceLine(c), 'Chance it hits: High — about 3 in 4');
  assert.match(P.chanceDetail(c, 'ml'), /^Chance it hits: about 71\.3% \(from this side's price only/);
  assert.doesNotMatch(P.chanceDetail(c, 'ml'), /checked on/);
});

test('chanceBand edges: High ≥ 65%, Medium 50–65%, Low < 50%', () => {
  assert.equal(P.chanceBand(0.65), 'High');
  assert.equal(P.chanceBand(0.6499), 'Medium');
  assert.equal(P.chanceBand(0.50), 'Medium');
  assert.equal(P.chanceBand(0.4999), 'Low');
  assert.equal(P.chanceBand(0.95), 'High');
  assert.equal(P.chanceBand(0.05), 'Low');
  assert.equal(P.chanceBand(NaN), '');
});

test('aboutFraction picks the nearest of the fixed list', () => {
  [[0.05, '1 in 5'], [0.25, '1 in 4'], [0.33, '1 in 3'], [0.41, '2 in 5'], [0.52, '1 in 2'], [0.59, '3 in 5'], [0.67, '2 in 3'],
    [0.74, '3 in 4'], [0.81, '4 in 5'], [0.88, '9 in 10'], [0.99, '9 in 10']].forEach(([p, f]) => assert.equal(P.aboutFraction(p), f, String(p)));
});

test('chanceDetail: moneylines say "checked on 2,750 past games"; spreads, totals and props never claim testing', () => {
  const c = P.noVigChance(-248, 205);
  assert.equal(P.chanceDetail(c, 'ml'), 'Chance it hits: 68.5%, from the market\'s price with the sportsbook\'s cut taken out (checked on 2,750 past games).');
  ['spread', 'total', 'prop'].forEach((m) => {
    const t = P.chanceDetail(P.noVigChance(-110, -110), m);
    assert.doesNotMatch(t, /checked on|tested on/, m);
    assert.match(t, /Spreads, totals and props are close to a coin flip; not separately tested\.$/, m);
  });
  assert.doesNotMatch(P.chanceDetail(P.noVigChance(-120, null), 'prop'), /checked on/);
});

test('edge line: "Edge: not proven yet" while MODEL_PROVEN is false; no lock/guarantee words', () => {
  assert.equal(P.MODEL_PROVEN, false);
  assert.equal(P.edgeLine(), 'Edge: not proven yet');
  assert.equal(P.edgeLine(true), '');
  assert.equal(P.EDGE_NOTE, 'A likely winner can still be a bad price. Edge means our chance beats the price\'s break-even.');
  [P.EDGE_NOTE, P.COIN_FLIP_NOTE, P.chanceLine(P.noVigChance(-500, 400))].forEach((t) => assert.doesNotMatch(t, /lock|bet this|guarantee|sure thing/i));
});

test('glossary: Moneyline, Spread and Total point at the Games page; Edge has story, screen and rule', () => {
  const G = require('../src/glossary.js').TERMS;
  ['moneyline', 'spread', 'total'].forEach((k) => {
    assert.doesNotMatch(G[k].screen, /Coming with/, k);
    assert.match(G[k].screen, /Games page/, k);
  });
  ['story', 'screen', 'rule', 'short'].forEach((f) => assert.ok(G.edge[f], f));
});

test('glossary Moneyline: $100 example plus a short $10 version (14 words or fewer)', () => {
  const ex = require('../src/glossary.js').TERMS.moneyline.example;
  assert.match(ex, /\$100 wins \$205\./);
  const ten = ex.slice(ex.indexOf('Same bet with $10'));
  assert.equal(ten, 'Same bet with $10: $10 wins $20.50.');
  assert.ok(ten.split(/\s+/).length <= 14);
});

test('prop question for each stat type, line rounded down', () => {
  assert.equal(P.propQuestion('player_reception_yds', 'Jaylen Waddle', 42.5), 'Will Jaylen Waddle catch for more than 42 yards?');
  assert.equal(P.propQuestion('player_anytime_td', 'DK Metcalf', null), 'Will DK Metcalf score a touchdown?');
  assert.equal(P.propQuestion('player_receptions', 'Courtland Sutton', 2.5), 'Will Courtland Sutton catch more than 2 passes?');
  assert.equal(P.propQuestion('player_receptions', 'A', 1.5), 'Will A catch more than 1 pass?');
  assert.equal(P.propQuestion('player_receptions', 'A', 0.5), 'Will A catch at least 1 pass?');
  assert.equal(P.propQuestion('player_pass_yds', 'Bo Nix', 203.5), 'Will Bo Nix throw for more than 203 yards?');
  assert.equal(P.propQuestion('player_rush_yds', 'Jonah Coleman', 74.5), 'Will Jonah Coleman run for more than 74 yards?');
  assert.equal(P.propQuestion('player_rush_yds', 'A', 74), 'Will A run for more than 74 yards?', 'whole lines stay as they are');
  assert.equal(P.propQuestion('player_pass_tds', 'A', 1.5), null, 'unknown type');
  assert.equal(P.propQuestion('player_pass_yds', 'A', null), null, 'no line');
});

test('spread and total in words; short reason; bad-weather line', () => {
  assert.equal(P.spreadSide('Broncos', -4.5), 'Broncos win by 5+');
  assert.equal(P.spreadSide('Steelers', 4.5), 'Steelers win or lose by 4 or less');
  assert.equal(P.spreadSide('Rams', -3), 'Rams win by 4+');
  assert.equal(P.spreadSide('Bears', 3), 'Bears win or lose by 2 or less');
  assert.equal(P.spreadSide('Jets', 0.5), 'Jets win');
  assert.equal(P.spreadSide('Jets', 0), 'Jets win');
  assert.equal(P.winBy(-4.5), 5);
  assert.equal(P.shortText('one two three', 12), 'one two three');
  assert.equal(P.shortText('a b c d e f g h i j k l m n', 12), 'a b c d e f g h i j k l…');
  assert.equal(P.badWeatherLine({ rain: true, wind: true }), '\u{1F327}️ Rain + wind — usually fewer points');
  assert.equal(P.badWeatherLine({ wind: true }), 'Strong wind — usually fewer points');
  assert.equal(P.badWeatherLine({ cold: true }), 'Freezing cold — usually fewer points');
  assert.equal(P.badWeatherLine({}), '');
  assert.deepEqual(games.weatherFlags({ temp: 40, wind: 16, gust: 20, rainChance: 70 }), { rain: true, wind: true, cold: false });
});

test('Our Picks: plain pick text and a reason of 12 words or fewer', () => {
  const g = { awayName: 'Denver Broncos', homeName: 'Pittsburgh Steelers', spread: -4.5, total: 37.5, leans: { projTotal: 44 } };
  assert.equal(picks.plainPick({ g, market: 'ml', side: 'HOME' }), 'Steelers win');
  assert.equal(picks.plainPick({ g, market: 'spread', side: 'AWAY' }), 'Broncos win by 5+');
  assert.equal(picks.plainPick({ g, market: 'spread', side: 'HOME' }), 'Steelers win or lose by 4 or less');
  assert.equal(picks.plainPick({ g, market: 'total', side: 'OVER' }), 'More than 37.5 total points');
  assert.equal(picks.pickReason({ g, market: 'total', side: 'OVER' }), 'We expect about 44 points, more than the 37.5 line.');
  ['ml', 'spread', 'total'].forEach((m) => ['HOME', 'AWAY', 'OVER'].forEach((side) => {
    assert.ok(picks.pickReason({ g, market: m, side }).split(/\s+/).length <= 12);
  }));
});

test('bookLine: the same bet in sportsbook notation, from the data', () => {
  const g = { away: 'DEN', home: 'PIT', spread: -4.5, awaySpreadOdds: -118, homeSpreadOdds: -102, total: 37.5, overOdds: -101, underOdds: -119, awayML: -248, homeML: 205 };
  assert.equal(games.bookLine(g, 'moneyline', 'AWAY'), 'DEN −248', 'favorite');
  assert.equal(games.bookLine(g, 'moneyline', 'HOME'), 'PIT +205', 'underdog');
  assert.equal(P.winOn(-248), '$40.32'); // the plain line next to "DEN −248"
  assert.equal(P.winOn(205), '$205');
  assert.equal(games.bookLine(g, 'spread', 'AWAY'), 'DEN −4.5  −118');
  assert.equal(games.bookLine(g, 'spread', 'HOME'), 'PIT +4.5  −102');
  assert.equal(games.bookLine(g, 'total', 'OVER'), 'O 37.5  −101');
  assert.equal(games.bookLine(g, 'total', 'UNDER'), 'U 37.5  −119');
  assert.equal(games.bookLine({ ...g, spread: 0 }, 'spread', 'HOME'), 'PIT PK  −102');
  assert.equal(games.bookLine({ ...g, overOdds: null }, 'total', 'OVER'), 'O 37.5', 'line without a price');
  assert.equal(games.bookLine({ ...g, homeML: null }, 'moneyline', 'HOME'), '');
  assert.equal(games.bookLine({ ...g, total: null }, 'total', 'OVER'), '');
  // On the card: sportsbook names as tags, plain lines kept, notation added.
  const html = games.plainRows({ ...g, id: 'x', awayName: 'Denver Broncos', homeName: 'Pittsburgh Steelers' });
  assert.match(html, /Who wins\? <button[^>]*q-tag[^>]*data-term="moneyline">Moneyline</);
  assert.match(html, /Win by 5\+\? <button[^>]*data-term="spread">Spread</);
  assert.match(html, /than <span class="num">37\.5<\/span>\? <button[^>]*data-term="total">Total \(Over\/Under\)</);
  assert.match(html, /Broncos<\/span><span class="side-win">\$100 wins <b class="num">\$40\.32<\/b><\/span><span class="side-book num">DEN −248</);
});

// ---- Browser, 390px ----
test('browser 390px: Props first card is a plain question with YES/NO rows; Show me more reveals the price and %', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await context.addInitScript(() => { localStorage.setItem('bl-age-ok', 'yes'); });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(FILE_URL);
    await page.click('.seg[data-tab="props"]');
    const card = page.locator('#real-props article.card').first();
    const text = await card.innerText();
    assert.match(text, /^Will Bo Nix throw for more than 203 yards\?/);
    assert.match(text, /YES →\s*bet \$100, win \$86\.96\s*Coin flip/);
    assert.match(text, /NO →\s*bet \$100, win \$86\.96\s*Coin flip/);
    assert.match(text, /Bet YES or NO on one player's number\./);
    assert.match(text, /Show me more ▾/);
    assert.doesNotMatch(text, /−1|%|Grade|BetMGM|captured/i);
    const btn = card.locator('.more-btn');
    assert.equal(await btn.getAttribute('aria-expanded'), 'false');
    assert.ok((await btn.boundingBox()).height >= 44);
    // The anytime TD card has only a YES row; only the first card has the 🧠 line.
    const td = page.locator('#real-props article.card', { hasText: 'DK Metcalf' });
    assert.match(await td.innerText(), /^Will DK Metcalf score a touchdown\?/);
    assert.equal(await td.locator('.yn-row').count(), 1);
    assert.equal(await page.locator('#real-props .learn-line').count(), 1);

    await btn.click();
    assert.equal(await btn.getAttribute('aria-expanded'), 'true');
    assert.match(await btn.innerText(), /Show less/);
    const open = await card.innerText();
    assert.match(open, /−115/);
    assert.match(open, /53\.5%/);
    assert.match(open, /The price:/);
    // Remembered for the visit: switching tabs and back keeps it open.
    await page.click('.seg[data-tab="games"]');
    await page.click('.seg[data-tab="props"]');
    assert.equal(await card.locator('.more-btn').getAttribute('aria-expanded'), 'true');
    await btn.click();
    assert.equal(await card.locator('.more').isHidden(), true);

    // Games: plain rows plus the sportsbook way of writing each side; no % or grades until Show me more.
    await page.click('.seg[data-tab="games"]');
    const game = page.locator('.game-card[data-game="2026_12_DEN_PIT"]');
    const gt = await game.innerText();
    // The title reads as written (normal case).
    assert.match(await game.locator('.game-title').textContent(), /Broncos @ Steelers · \w{3}, \w{3} \d{1,2} · \d{1,2}:\d{2} [AP]M P[SD]T/);
    assert.match(gt, /Who wins\?\s*Moneyline[\s\S]*Broncos\s*\$100 wins \$40\.32\s*DEN −248[\s\S]*Steelers\s*\$100 wins \$205\s*PIT \+205/);
    assert.match(gt, /Win by 5\+\?\s*Spread[\s\S]*Broncos win by 5\+\s*\$100 wins \$84\.75\s*DEN −4\.5  −118[\s\S]*Steelers win or lose by 4 or less\s*\$100 wins \$98\.04\s*PIT \+4\.5  −102/);
    assert.match(gt, /Total points: more or less than 37\.5\?\s*Total \(Over\/Under\)[\s\S]*More\s*\$100 wins \$99\.01\s*O 37\.5  −101[\s\S]*Less\s*\$100 wins \$84\.03\s*U 37\.5  −119/);
    assert.doesNotMatch(gt, /\(spread\)|%|Grade|Evidence/);
    await game.locator(':scope > .more-btn').click();
    assert.match(await game.innerText(), /−248\s+71\.3%/);
    // The legend translates the moneyline back to $10, using the underdog's price.
    assert.match(await game.locator('.learn-line').innerText(), /Same bet with \$10: \$10 wins \$20\.50\./);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390), 'no sideways scroll');
    assert.ok(await game.evaluate((el) => [...el.querySelectorAll('.side-add')].every((b) => b.scrollWidth <= b.clientWidth)), 'side buttons do not overflow');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('chance word and fraction never contradict (design pass 2026-11-28)', () => {
  assert.equal(P.chanceLine({ p: 0.48 }), 'Chance it hits: Low — a bit under 1 in 2');
  assert.equal(P.chanceLine({ p: 0.5 }), 'Chance it hits: Medium — about 1 in 2');
  assert.equal(P.chanceLine({ p: 0.64 }), 'Chance it hits: Medium — a bit under 2 in 3');
  assert.equal(P.chanceLead(0.685), 'about');
});

test('chance chips light one chip per 10% and are hidden from screen readers', () => {
  const h = P.chanceChips(0.48);
  assert.equal((h.match(/chip-dot on/g) || []).length, 5);
  assert.equal((h.match(/chip-dot/g) || []).length, 10);
  assert.match(h, /aria-hidden="true"/);
  assert.equal(P.chanceChips(NaN), '');
});
