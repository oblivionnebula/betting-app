// Learning moments (🧠 off-white boxes), real props on Learn > Props, and Save image inside the Claude link.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const P = require('../src/props-real.js');
const render = require('../src/render.js');
const { buildHtml, withoutPrices } = require('../build.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const FILE_URL = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const DATA = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'samples', 'app-data.json'), 'utf8'));
const CSS = fs.readFileSync(path.join(__dirname, '..', 'src', 'styles.css'), 'utf8');
const BRAIN = '\u{1F9E0}';

// ---- WCAG contrast helper ----
function luminance(hex) {
  const c = hex.replace('#', '').match(/../g).map((x) => parseInt(x, 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('contrast helper matches known values', () => {
  assert.equal(contrast('#000000', '#FFFFFF').toFixed(1), '21.0');
  assert.equal(contrast('#777777', '#FFFFFF').toFixed(2), '4.48');
});

test('learn colors pass WCAG AA (4.5:1 for body text) and are the ones in styles.css', () => {
  assert.ok(contrast('#1A1D24', '#F7F4EC') >= 4.5, 'text on off-white');
  assert.ok(contrast('#2B4C9B', '#F7F4EC') >= 4.5, 'accent label / vocab words on off-white');
  ['#F7F4EC', '#1A1D24', '#2B4C9B', '#E6E0D2'].forEach((c) => assert.ok(CSS.includes(c), c + ' missing from .learn styles'));
});

// ---- Prop sentence generator ----
test('price sentence: minus and plus odds, $100 and $10 versions, break-even %', () => {
  assert.equal(P.priceSentence(-115), '−115 means you\'d risk $115 to win $100 (or $11.50 to win $10). To come out even over time, this needs to hit 53.5% of the time.');
  assert.equal(P.priceSentence(120), '+120 means you\'d risk $100 to win $120 (or $10 to win $12). To come out even over time, this needs to hit 45.5% of the time.');
  assert.match(P.priceSentence(-111, 'Betting the Over'), /^Betting the Over at −111 means you'd risk \$111 to win \$100 \(or \$11\.10 to win \$10\)/);
  assert.match(P.priceSentence(100), /risk \$100 to win \$100 .*50\.0%/);
});

test('over/under yards: plain English, price, .5 only on the first card, one-line rule', () => {
  const p = { player: 'Bo Nix', market: 'player_pass_yds', line: 203.5, over: -115, under: -115 };
  const s = P.sentences(p, true);
  assert.equal(s.plain, 'Will Bo Nix throw for MORE than 203.5 yards in this game? Betting the Over = yes. Betting the Under = no.');
  assert.match(s.price, /−115 means you'd risk \$115 to win \$100.*53\.5%/);
  assert.equal(s.half, 'The half yard means there are no ties — he either goes over or under.');
  assert.equal(s.rule, 'A prop is a bet on one player\'s stat, not on who wins the game.');
  assert.equal(P.sentences(p, false).half, undefined);
  assert.match(P.sentences({ player: 'A', market: 'player_rush_yds', line: 74.5, over: -115, under: -115 }).plain, /^Will A run for MORE than 74\.5 yards/);
  assert.match(P.sentences({ player: 'A', market: 'player_reception_yds', line: 42.5, over: -120, under: -111 }).plain, /^Will A gain MORE than 42\.5 yards on his catches/);
});

test('receptions with a plus price on the Under side only', () => {
  const s = P.sentences({ player: 'Courtland Sutton', market: 'player_receptions', line: 2.5, over: null, under: 100 }, false);
  assert.match(s.plain, /^Will Courtland Sutton catch MORE than 2\.5 passes in this game\?/);
  assert.match(s.price, /^Betting the Under at \+100 means you'd risk \$100 to win \$100/);
});

test('anytime touchdown: yes-or-no question, Yes price, no .5 line', () => {
  const s = P.sentences({ player: 'DK Metcalf', market: 'player_anytime_td', line: null, over: 425, under: null }, true);
  assert.equal(s.plain, 'Will DK Metcalf score a touchdown at any point in the game? Yes or no.');
  assert.equal(s.price, 'Betting Yes at +425 means you\'d risk $100 to win $425 (or $10 to win $42.50). To come out even over time, this needs to hit 19.0% of the time.');
  assert.equal(s.half, undefined);
  assert.equal(P.sentences({ player: 'X', market: 'player_pass_tds', line: 1.5, over: 160, under: -220 }), null, 'unknown types are skipped');
});

test('each part of every callout stays short (60 words or fewer)', () => {
  const words = (t) => t.split(/\s+/).length;
  Object.values(P.WHAT_IS).forEach((t) => assert.ok(words(t) <= 60, t));
  DATA.realProps.props.forEach((p, i) => Object.values(P.sentences(p, i === 0)).forEach((t) => assert.ok(words(t) <= 60, t)));
});

test('real props come from the snapshot (BetMGM) and grades only where the grader scored that prop', () => {
  const snap = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'snapshots', '2026-11-27-DEN_PIT-props.json'), 'utf8'));
  const graded = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'snapshots', '2026_12_DEN_PIT-graded-receiving.json'), 'utf8'));
  const rp = DATA.realProps;
  assert.ok(rp.props.length >= 5);
  const markets = new Set(rp.props.map((p) => p.market));
  ['player_pass_yds', 'player_rush_yds', 'player_reception_yds', 'player_receptions', 'player_anytime_td'].forEach((m) => assert.ok(markets.has(m), m));
  rp.props.forEach((p) => {
    const row = snap.props.find((r) => r.player_name === p.player && r.market === p.market && r.bookmaker === 'betmgm');
    assert.ok(row, p.player + ' ' + p.market + ' not in the snapshot');
    assert.equal(p.line, row.line); assert.equal(p.over, row.over_odds); assert.equal(p.under, row.under_odds);
    const g = graded.picks.find((x) => x.player === p.player && x.line === p.line);
    if (p.graded) { assert.equal(p.market, 'player_reception_yds'); assert.equal(p.graded.grade, g.grade); assert.deepEqual(p.graded.why, g.why); }
    else assert.ok(!(p.market === 'player_reception_yds' && g && g.grade !== 'PASS'), p.player + ' should carry its grade');
  });
  const html = P.renderRealProps(rp);
  assert.match(html, /Real players from Broncos @ Steelers \(Fri Nov 27\)\. Practice only\./);
  assert.match(html, /BetMGM prices captured <span class="num">Fri, Nov 27, 3:05\sAM EST<\/span>/);
  assert.equal((html.match(/Learning example — not graded/g) || []).length, rp.props.filter((p) => !p.graded).length);
});

test('help sheet puts story, on-screen meaning and rule inside a learning box', () => {
  const h = render.renderHelpEntry('break-even');
  const box = h.slice(h.indexOf('<div class="learn"'));
  assert.ok(h.includes(BRAIN + ' Learning moment'));
  ['The everyday story', 'On this screen', 'Break-even is the passing grade'].forEach((t) => assert.ok(box.includes(t), t));
});

test('public build without prices leaves the real props out; with prices keeps them', () => {
  assert.equal(withoutPrices(DATA).realProps, undefined);
  assert.doesNotMatch(buildHtml({ public: true }), /"realProps"/);
  assert.match(buildHtml({ public: true, prices: true }), /"realProps"/);
});

// ---- Browser ----
let browser;
test.before(async () => { if (playwright) browser = await playwright.chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

async function openApp(initScript) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.route('**/*', (route) => (route.request().url().startsWith('file:') ? route.continue() : route.abort()));
  if (initScript) await context.addInitScript(initScript);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(FILE_URL);
  await page.click('#age-yes');
  return { page, context, errors };
}

test('browser: Props opens on real players, every card has a 🧠 learning box; first-time tip is in the intro', { skip }, async () => {
  const { page, context, errors } = await openApp();
  await page.click('.seg[data-tab="props"]');
  const text = await page.locator('#screen-props').innerText();
  assert.doesNotMatch(text, /Example WR|Jordan Vale/);
  ['Bo Nix', 'Jonah Coleman', 'DK Metcalf', 'Real players from Broncos @ Steelers'].forEach((t) => assert.ok(text.includes(t), t));
  const cards = page.locator('#real-props article.card');
  assert.equal(await cards.count(), DATA.realProps.props.length);
  for (let i = 0; i < await cards.count(); i++) {
    await cards.nth(i).locator('.more-btn').click(); // the 🧠 breakdown sits in "Show me more"
    const box = cards.nth(i).locator('.prop-learn');
    assert.equal(await box.count(), 1);
    assert.ok((await box.innerText()).includes(BRAIN), 'card ' + i);
    assert.match(await box.innerText(), /In plain English:.*\n?.*The price:/s);
  }
  await page.locator('#real-props > .more-btn').click();
  assert.match(await page.locator('#real-props').innerText(), /What's a prop\?/);
  assert.equal((await page.locator('#real-props .learn', { hasText: 'Why .5?' }).count()), 1);
  // Design pass 2026-11-28: the first-time tip is the last bullet of the Props intro (one explanation per page).
  assert.match(await page.textContent('[data-intro="props"] .page-intro-list'), /New here\? Tap any word with a dotted underline/);
  const bg = await page.locator('#real-props .learn').first().evaluate((e) => getComputedStyle(e).backgroundColor);
  assert.equal(bg, 'rgb(247, 244, 236)');
  const vocab = await page.locator('#real-props .learn .term').first().evaluate((e) => getComputedStyle(e).color);
  assert.equal(vocab, 'rgb(43, 76, 155)');
  // Demo is still one tap away, and the real props come back.
  await page.click('#btn-demo');
  assert.match(await page.locator('#cards').innerText(), /DEMO|Example/);
  assert.equal(await page.locator('#real-props').isHidden(), true);
  await page.click('#btn-real');
  assert.equal(await page.locator('#real-props article.card').count(), DATA.realProps.props.length);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  assert.equal(overflow, false, 'no sideways scroll at 390px');
  assert.deepEqual(errors, []);
  await context.close();
});

async function makeTicket(page) {
  await page.click('.seg[data-tab="games"]'); // Learn opens on Our Picks now; these checks are on the Games cards
  await page.locator('.game-card[data-game="2026_12_DEN_PIT"]').getByLabel('Add DEN ML to slip').click();
  await page.click('#slip-pill');
  assert.ok((await page.locator('#sheet .learn').innerText()).includes(BRAIN), 'honest parlay line is a learning box');
  await page.click('#slip-make');
}

test('browser: Save image uses Claude downloads when available (PNG blob)', { skip }, async () => {
  const { page, context, errors } = await openApp(() => {
    window.claude = { use: (name) => Promise.resolve(name === 'downloads' ? {
      save: (r) => { window.__saved = { filename: r.filename, isBlob: r.data instanceof Blob, size: r.data.size, type: r.data.type }; return Promise.resolve({ status: 'saved' }); }
    } : null) };
  });
  let downloaded = false;
  page.on('download', () => { downloaded = true; });
  await makeTicket(page);
  await page.click('#tk-image');
  await page.waitForFunction(() => window.__saved);
  const saved = await page.evaluate(() => window.__saved);
  assert.match(saved.filename, /\.png$/);
  assert.equal(saved.isBlob, true); assert.equal(saved.type, 'image/png'); assert.ok(saved.size > 1000);
  await page.locator('#tk-image-box', { hasText: 'Saved' }).waitFor();
  assert.equal(downloaded, false);
  assert.deepEqual(errors, []);
  await context.close();
});

test('browser: Save image falls back to press-and-hold when Claude downloads is declined or missing', { skip }, async () => {
  for (const mode of ['declined', 'null']) {
    const { page, context, errors } = await openApp(mode === 'declined'
      ? () => { window.claude = { use: (n) => Promise.resolve(n === 'downloads' ? { save: () => Promise.reject({ code: 'declined', message: 'no' }) } : null) }; }
      : () => { window.claude = { use: () => Promise.resolve(null) }; });
    await makeTicket(page);
    await page.click('#tk-image');
    await page.locator('.tk-img').waitFor();
    assert.match(await page.locator('#tk-image-box').textContent(), /Press and hold/);
    assert.deepEqual(errors, []);
    await context.close();
  }
});
