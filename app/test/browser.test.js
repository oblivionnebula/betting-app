// Browser checks for the built single file (app/index.html opened from disk, file://),
// with every network request blocked. Skips if Playwright isn't available. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

const { FILE_URL } = require('./fixture-app.js'); // frozen data, see fixture-app.js
const FIXTURE_NOW = '2026-11-27T12:00:00Z'; // fixture data's day (Fri Nov 27), before DEN @ PIT kicks off (T28)
const ALLOWED_HOSTS = ['api.open-meteo.com', 'site.api.espn.com']; // weather + public scoreboard (same list as slip-browser.test.js)
const allBlocked = []; // every outside request from every test in this file, checked by the last test (T24)
const DEMO_TEXT = fs.readFileSync(path.join(__dirname, '..', 'samples', 'demo-snapshot.json'), 'utf8');

let browser;
test.before(async () => { if (playwright) browser = await playwright.chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

async function openPage(opts) {
  const context = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 } }, opts || {}));
  const blocked = [];
  await context.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith('file:')) return route.continue();
    blocked.push(u);
    allBlocked.push(u);
    return route.abort();
  });
  // T28: freeze the clock when asked, so "opens on Our Picks" keeps working after the fixture's week is over.
  if (opts && opts.now) await context.clock.setFixedTime(new Date(opts.now));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(FILE_URL);
  // Answer the 21+ check so the older tests can reach the app.
  if (!(opts && opts.keepAgeGate) && await page.locator('#age-gate').isVisible()) await page.click('#age-yes');
  // The app opens on Learn > Games; most older tests are about the Props screen.
  if (!(opts && opts.keepAgeGate) && !(opts && opts.stayHome)) {
    await page.click('.seg[data-tab="props"]');
    // Props now opens on real props; the older tests are about the made-up demo, so load it (unless asked not to).
    if (!(opts && opts.realProps)) await page.click('#btn-demo');
  }
  return { page, context, errors, blocked };
}

async function pasteAndLoad(page, text) {
  if (await page.locator('#import-box').isHidden()) await page.click('#btn-paste');
  await page.fill('#import-text', text);
  await page.click('#btn-import');
  return (await page.textContent('#import-msg')).trim();
}

test('1/9: offline file:// flow: demo -> cards -> evidence -> Copy says Copied', { skip }, async () => {
  const { page, context, errors } = await openPage();
  await page.click('#btn-demo');
  const cards = page.locator('#cards article.card');
  assert.ok(await cards.count() >= 1 && await cards.count() <= 3);
  const first = cards.first();
  await first.locator('button.expand').click();
  assert.equal(await first.locator('.detail').isVisible(), true);
  assert.match(await first.locator('.detail').innerText(), /Break-even/);
  await first.locator('button.copy').click();
  await page.waitForFunction(() => /Copied|Selected/.test(document.querySelector('.card .copied').textContent));
  assert.equal((await first.locator('.copied').textContent()).trim(), 'Copied');
  assert.deepEqual(errors, []);
  await context.close();
});

test('2: demo scenarios (look, stale price -> Pass, whole-number line with a push)', { skip }, async () => {
  const { page, context } = await openPage();
  const text = await page.locator('#cards').innerText();
  assert.match(text, /Worth a look/);
  assert.match(text, /Pass/);
  await page.locator('button.expand').evaluateAll((bs) => bs.forEach((b) => b.click()));
  const pushRow = page.locator('.res-push');
  assert.ok(await pushRow.count() >= 1, 'a past game graded Push');
  const details = await page.locator('#cards').innerText();
  assert.match(details, /is a push/i);
  await context.close();
});

test('3: break-even next to every displayed price', { skip }, async () => {
  const { page, context } = await openPage();
  await page.locator('button.expand').evaluateAll((bs) => bs.forEach((b) => b.click()));
  const missing = await page.$$eval('.odds', (els) => els.filter((e) => {
    const n = e.nextElementSibling; return !(n && n.matches('.be') && /\d+\.\d%/.test(n.textContent));
  }).map((e) => e.textContent));
  assert.deepEqual(missing, []);
  assert.ok(await page.locator('.odds').count() >= 5);
  await context.close();
});

test('4: valid import works, invalid import shows specific error and keeps last state', { skip }, async () => {
  const { page, context } = await openPage();
  const mod = JSON.parse(DEMO_TEXT);
  mod.markets[0].player_name = 'Testy McFake';
  mod.extra_unknown = { weather: 'sunny' };
  assert.match(await pasteAndLoad(page, JSON.stringify(mod)), /Snapshot loaded/);
  const before = await page.locator('#cards').innerHTML();
  assert.match(before, /Testy McFake/);
  const cases = [
    ['{ hello', /valid JSON/],
    ['', /Paste a snapshot first/],
    [JSON.stringify(Object.assign({}, mod, { metadata: undefined })), /metadata/],
    [JSON.stringify((() => { const x = JSON.parse(JSON.stringify(mod)); delete x.markets[0].line; return x; })()), /markets\[0\]\.line is missing/],
    [JSON.stringify((() => { const x = JSON.parse(JSON.stringify(mod)); x.markets[0].american_odds = 50; return x; })()), /american_odds/],
    [JSON.stringify((() => { const x = JSON.parse(JSON.stringify(mod)); x.markets[0].american_odds = '-110'; return x; })()), /american_odds/],
  ];
  for (const [txt, re] of cases) {
    const msg = await pasteAndLoad(page, txt);
    assert.match(msg, re, 'input: ' + txt.slice(0, 40));
    assert.match(msg, /unchanged/);
    assert.equal(await page.locator('#cards').innerHTML(), before, 'cards changed after bad import');
  }
  await context.close();
});

test('5: alt book never labeled BetMGM; demo never says live; no projection -> no edge; hit rate not win chance', { skip }, async () => {
  const { page, context } = await openPage();
  await page.locator('button.expand').evaluateAll((bs) => bs.forEach((b) => b.click()));
  const body = await page.locator('body').innerText();
  assert.doesNotMatch(body, /\blive\b/i);
  const books = await page.$$eval('.book', (els) => els.map((e) => e.textContent.trim()));
  const cardsInfo = await page.$$eval('#screen-props article.card', (els) => els.map((c) => ({
    book: c.querySelector('.book').textContent.trim(),
    noProj: !!c.querySelector('.no-proj'),
    edge: /Estimated edge/.test(c.innerText),
    text: c.innerText,
  })));
  for (const c of cardsInfo) {
    if (c.noProj) assert.equal(c.edge, false);
    if (c.book !== 'BetMGM') assert.match(c.text, /No BetMGM price/);
  }
  assert.ok(books.length);
  assert.doesNotMatch(body, /win (probability|chance)\s*:/i);
  // An alternate-book-only snapshot.
  const x = JSON.parse(DEMO_TEXT);
  x.markets.forEach((m) => { m.sportsbook = 'Other book'; });
  await pasteAndLoad(page, JSON.stringify(x));
  const labels = await page.$$eval('.book', (els) => els.map((e) => e.textContent.trim()));
  assert.ok(labels.every((l) => l === 'Other book'), labels.join(','));
  await context.close();
});

for (const width of [360, 390]) {
  test('6: no horizontal scroll and 44px buttons at ' + width + 'px', { skip }, async () => {
    const { page, context } = await openPage({ viewport: { width, height: 800 }, hasTouch: true, isMobile: true });
    await page.locator('button.expand').evaluateAll((bs) => bs.forEach((b) => b.click()));
    await page.click('#btn-paste');
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    assert.ok(sw[0] <= sw[1], 'scrollWidth ' + sw[0] + ' > ' + sw[1]);
    const small = await page.$$eval('#btn-demo, #btn-paste, #btn-import, .expand, .copy, .fab, .tab, .q, #tip-ok', (els) =>
      els.filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed').map((e) => {
        const r = e.getBoundingClientRect(); return { id: e.id || e.className, w: r.width, h: r.height };
      }).filter((r) => r.w < 44 || r.h < 44));
    assert.deepEqual(small, []);
    for (const v of ['help', 'calc']) {
      await page.click('#fab-' + v);
      const sw2 = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      assert.ok(sw2[0] <= sw2[1], v + ' sheet overflows');
      await page.click('#sheet-close');
    }
    await context.close();
  });
}

test('7: keyboard: Tab to main actions, Enter/Space work, Escape closes sheets', { skip }, async () => {
  const { page, context } = await openPage();
  async function tabTo(selector, max = 80) {
    for (let i = 0; i < max; i++) {
      await page.keyboard.press('Tab');
      if (await page.evaluate((s) => document.activeElement && document.activeElement.matches(s), selector)) return true;
    }
    return false;
  }
  assert.ok(await tabTo('#btn-demo'));
  await page.keyboard.press('Enter');
  assert.match(await page.textContent('#import-msg'), /Demo loaded/);
  assert.ok(await tabTo('button.expand'));
  await page.keyboard.press('Space');
  assert.equal(await page.locator('.detail').first().isVisible(), true);
  assert.ok(await tabTo('button.copy', 200));
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => [...document.querySelectorAll('.copied')].some((e) => e.textContent));
  assert.ok(await tabTo('#fab-help', 300));
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#sheet-backdrop').isVisible(), true);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#sheet-backdrop').isHidden(), true);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'fab-help');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  assert.match(await page.locator('#sheet').innerText(), /Odds calculator/);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#sheet-backdrop').isHidden(), true);
  await context.close();
});

test('8: tooltips on focus, ? placement, Ask, calculator, first-time tip', { skip }, async () => {
  const { page, context } = await openPage();
  await page.locator('button.expand').evaluateAll((bs) => bs.forEach((b) => b.click()));
  await page.locator('.term').first().focus();
  assert.equal(await page.locator('#tooltip').isVisible(), true);
  assert.match(await page.textContent('#tooltip'), /Tap for more/);
  const qs = await page.$$eval('#main .q', (els) => els.map((e) => e.getAttribute('data-term')));
  assert.ok(qs.length > 0 && qs.every((k) => k === 'break-even' || k === 'pass'), qs.join(','));
  await page.click('#fab-help');
  await page.fill('#ask-input', 'what is a push');
  await page.press('#ask-input', 'Enter');
  assert.match(await page.textContent('#ask-answer'), /Push/);
  await page.fill('#ask-input', 'zzzz');
  await page.press('#ask-input', 'Enter');
  assert.match(await page.textContent('#ask-answer'), /don't have that word/);
  await page.click('#sheet-close');
  await page.click('#fab-calc');
  for (const [v, re] of [['-110', /52\.4%/], ['–110', /52\.4%/], ['−110', /52\.4%/], ['+120', /45\.5%/], ['-115', /53\.5%/]]) {
    await page.fill('#calc-odds', v);
    assert.match(await page.textContent('#calc-out'), re, v);
  }
  for (const v of ['abc', '', '0', '+50', '-99']) {
    await page.fill('#calc-odds', v);
    assert.match(await page.textContent('#calc-out'), /Odds need to look like/, v);
  }
  await page.click('#sheet-close');
  assert.equal(await page.locator('#first-tip').isVisible(), true);
  await page.click('#tip-ok');
  assert.equal(await page.locator('#first-tip').isHidden(), true);
  await context.close();
});

test('awkward: double-clicks, zero markets, huge odds, line 0, zero stats, HTML in names', { skip }, async () => {
  const { page, context, errors } = await openPage();
  await page.dblclick('#btn-demo');
  await page.locator('button.expand').first().dblclick();
  assert.equal(await page.locator('button.expand').first().getAttribute('aria-expanded'), 'false');
  await page.locator('button.copy').first().dblclick();
  await page.dblclick('#fab-help');
  await page.keyboard.press('Escape');

  const empty = JSON.parse(DEMO_TEXT); empty.markets = []; empty.analysis = [];
  assert.match(await pasteAndLoad(page, JSON.stringify(empty)), /loaded/);
  assert.match(await page.textContent('#cards'), /No candidates/);

  const x = JSON.parse(DEMO_TEXT);
  x.markets[0].american_odds = 100000;
  x.markets[0].line = 0;
  x.markets[0].player_name = '<img src=x onerror="window.__xss=1">';
  x.evidence.forEach((e) => { e.value = 0; });
  assert.match(await pasteAndLoad(page, JSON.stringify(x)), /loaded/);
  await page.locator('button.expand').evaluateAll((bs) => bs.forEach((b) => b.click()));
  const t = await page.locator('#cards').innerText();
  assert.match(t, /\+100000/);
  assert.match(t, /0\.1%/);
  assert.doesNotMatch(t, /NaN|undefined|Infinity/);
  assert.equal(await page.evaluate(() => window.__xss), undefined);
  assert.deepEqual(errors, []);
  await context.close();
});

// ---- T6: Practice tab parlay calculator ----
test('T6: add legs from cards and by hand, push, remove, clear; same-game warning', { skip }, async () => {
  const { page, context, errors } = await openPage();
  // Add Vale (RIV @ LAK) and Banks (RIV @ LAK) from Best Props.
  await page.click('#card-demo-m1 .add-leg');
  assert.match(await page.textContent('#card-demo-m1 .parlay-msg'), /Added\. 1 leg/);
  await page.click('#card-demo-m1 .add-leg');
  assert.match(await page.textContent('#card-demo-m1 .parlay-msg'), /Already in your parlay/);
  await page.click('#card-demo-m3 .add-leg');
  await page.click('.tab[data-tab="calculators"]');
  assert.equal(await page.locator('#screen-practice').isVisible(), true);
  assert.match(await page.textContent('#practice-title'), /Parlay calculator — practice only, no real bets/);
  assert.equal(await page.locator('.leg').count(), 2);
  let out = await page.innerText('#parlay-out');
  assert.match(out, /Every leg must win — one miss and the whole parlay loses/);
  assert.match(out, /Same-game legs/);
  assert.match(out, /don't behave like separate coin flips/);
  // Each leg shows odds with break-even % next to them.
  assert.match(await page.innerText('#legs'), /−115\s+53\.5%/);
  // Manual leg: bad odds, then good.
  await page.fill('#leg-label', 'Example leg');
  await page.fill('#leg-odds', '+50');
  await page.press('#leg-odds', 'Enter');
  assert.match(await page.textContent('#leg-msg'), /Odds need to look like/);
  assert.equal(await page.locator('.leg').count(), 2);
  await page.fill('#leg-odds', '–110');
  await page.fill('#leg-game', 'HBR @ SPR');
  await page.click('#leg-form button[type="submit"]');
  assert.equal(await page.locator('.leg').count(), 3);
  // Push drops a leg; undo; remove; clear.
  await page.locator('.leg-push').nth(2).click();
  assert.match(await page.innerText('#parlay-out'), /1 leg\(s\) pushed and dropped out/);
  await page.locator('.leg-push').nth(2).click();
  await page.locator('.leg-remove').first().click();
  assert.equal(await page.locator('.leg').count(), 2);
  out = await page.innerText('#parlay-out');
  assert.doesNotMatch(out, /Same-game legs/);
  await page.fill('#parlay-stake', '1e308');
  assert.match(await page.innerText('#parlay-out'), /between \$0\.01 and \$1,000,000/);
  await page.fill('#parlay-stake', '100');
  assert.doesNotMatch(await page.innerText('#parlay-out'), /NaN|Infinity|undefined/);
  await page.click('#parlay-clear');
  assert.equal(await page.locator('.leg').count(), 0);
  assert.match(await page.innerText('#legs'), /No legs yet/);
  // Four-leg example.
  await page.click('#example-toggle');
  const ex = await page.innerText('#four-leg-example');
  assert.match(ex, /EXAMPLE/);
  assert.match(ex, /9\.15%/);
  assert.match(ex, /6\.25%/);
  assert.match(ex, /7\.53%/);
  assert.deepEqual(errors, []);
  await context.close();
});

test('T6: a card with no price cannot be added, and says why', { skip }, async () => {
  const { page, context } = await openPage();
  const x = JSON.parse(DEMO_TEXT);
  x.markets.find((m) => m.id === 'demo-m2').american_odds = null;
  await pasteAndLoad(page, JSON.stringify(x));
  assert.equal(await page.locator('#card-demo-m2 .add-leg').count(), 0);
  assert.match(await page.innerText('#card-demo-m2'), /Can't add to a practice parlay: there is no price in this snapshot/);
  await context.close();
});

for (const width of [360, 390]) {
  test('T6: Practice tab at ' + width + 'px: no horizontal scroll, 44px targets', { skip }, async () => {
    const { page, context } = await openPage({ viewport: { width, height: 800 }, hasTouch: true, isMobile: true });
    for (const id of ['demo-m1', 'demo-m3', 'demo-m2']) await page.click('#card-' + id + ' .add-leg');
    await page.click('.tab[data-tab="calculators"]');
    await page.click('#example-toggle');
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    assert.ok(sw[0] <= sw[1], 'scrollWidth ' + sw[0] + ' > ' + sw[1]);
    const small = await page.$$eval('#screen-practice button:not(.term), #screen-practice input, .add-leg', (els) =>
      els.filter((e) => e.offsetParent !== null).map((e) => {
        const r = e.getBoundingClientRect(); return { id: e.id || e.className, w: r.width, h: r.height };
      }).filter((r) => r.w < 44 || r.h < 44));
    assert.deepEqual(small, []);
    await context.close();
  });
}

test('T6: keyboard: add from a card, open Practice, add a leg, remove it, toggle example', { skip }, async () => {
  const { page, context } = await openPage();
  async function tabTo(selector, max = 300) {
    for (let i = 0; i < max; i++) {
      await page.keyboard.press('Tab');
      if (await page.evaluate((s) => document.activeElement && document.activeElement.matches(s), selector)) return true;
    }
    return false;
  }
  assert.ok(await tabTo('.add-leg'));
  await page.keyboard.press('Enter');
  assert.ok(await tabTo('.tab[data-tab="calculators"]'));
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('.leg').count(), 1);
  assert.ok(await tabTo('#leg-label'));
  await page.keyboard.type('Keyboard leg');
  await page.keyboard.press('Tab');
  await page.keyboard.type('+120');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('.leg').count(), 2);
  assert.match(await page.innerText('#parlay-out'), /Combined odds/);
  assert.ok(await tabTo('.leg-remove'));
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('.leg').count(), 1);
  assert.ok(await page.evaluate(() => document.activeElement.matches('.leg-remove, #leg-label')), 'focus kept in the list');
  assert.ok(await tabTo('#example-toggle'));
  await page.keyboard.press('Space');
  assert.equal(await page.locator('#four-leg-example').isVisible(), true);
  await context.close();
});

test('21+ check shows first, "No" keeps the app closed, "Yes" opens it', { skip }, async () => {
  const { page, context, errors } = await openPage({ keepAgeGate: true });
  assert.ok(await page.locator('#age-gate').isVisible());
  await page.click('#age-no');
  assert.match(await page.textContent('#age-msg'), /only for adults 21/);
  assert.ok(await page.locator('#age-gate').isVisible());
  await page.click('#age-yes');
  assert.ok(await page.locator('#age-gate').isHidden());
  assert.match(await page.textContent('.rg-footer'), /1-800-GAMBLER/);
  assert.deepEqual(errors, []);
  await context.close();
});

const FOOTER = 'Not a sportsbook. No bets, no money. For educational and entertainment use only — not betting advice. 21+. Gambling problem? Call 1-800-GAMBLER.';

test('Disclaimer: full text on the 21+ screen above Yes/No, question stays the heading', { skip }, async () => {
  const { page, context, errors } = await openPage({ keepAgeGate: true });
  const gate = page.locator('#age-gate');
  assert.equal(await gate.locator('h1').innerText(), 'Are you 21 or older?');
  const txt = await gate.locator('#disclaimer-text').innerText();
  assert.match(txt, /^For the Streets – Betting Lab is not a sports betting app or sportsbook\./);
  assert.match(txt, /Gambling problem\? Call or text 1-800-GAMBLER\.$/);
  const order = await page.evaluate(() => !!(document.getElementById('disclaimer-text').compareDocumentPosition(document.getElementById('age-yes')) & Node.DOCUMENT_POSITION_FOLLOWING));
  assert.ok(order, 'disclaimer comes before the Yes/No buttons');
  assert.ok(await page.locator('#age-yes').isVisible());
  assert.deepEqual(errors, []);
  await context.close();
});

test('Disclaimer: one footer line on every screen; the Disclaimer button opens the full text and data credits', { skip }, async () => {
  const { page, context, errors } = await openPage({ stayHome: true });
  assert.equal(await page.locator('.rg-footer').count(), 1);
  const screens = [['learn', 'games'], ['learn', 'props'], ['calculators', 'calc'], ['calculators', 'practice'], ['glossary', null], ['progress', 'results'], ['progress', 'backtest']];
  for (const [tab, seg] of screens) {
    await page.click('.tab[data-tab="' + tab + '"]');
    if (seg && await page.locator('.seg[data-tab="' + seg + '"]').count()) await page.click('.seg[data-tab="' + seg + '"]');
    assert.ok(await page.locator('.rg-footer').isVisible(), 'footer visible on ' + tab + '/' + seg);
    assert.equal((await page.locator('.rg-footer p').innerText()).trim(), FOOTER);
  }
  const btn = page.locator('#btn-disclaimer');
  assert.ok((await btn.boundingBox()).height >= 44);
  await btn.click();
  const sheet = page.locator('#sheet');
  assert.ok(await sheet.isVisible());
  assert.equal(await sheet.locator('#sheet-title').innerText(), 'Disclaimer');
  const body = await sheet.innerText();
  assert.match(body, /not a sports betting app or sportsbook/);
  assert.match(body, /aren't affiliated with or endorsed by any sportsbook, team or league/);
  assert.match(body, /Stats, schedules and game lines: nflverse \(CC BY 4\.0\), https:\/\/github\.com\/nflverse\. Player prop prices: EndzoneAPI\. Weather: Open-Meteo\. Live scores on the public site: ESPN\./);
  const links = await sheet.locator('a[href^="https://"]').evaluateAll((as) => as.map((a) => a.href));
  assert.ok(links.includes('https://github.com/nflverse'));
  await page.click('#sheet-close');
  assert.ok(await page.locator('#sheet-backdrop').isHidden());
  assert.deepEqual(errors, []);
  await context.close();
});

test('Games, Results and Backtest tabs show real data (weather blocked offline is handled)', { skip }, async () => {
  const { page, context, errors } = await openPage();
  await page.click('.seg[data-tab="games"]');
  assert.ok(await page.locator('#games-list .game-card').count() > 5);
  await page.waitForTimeout(300);
  await page.click('.tab[data-tab="progress"]');
  assert.match(await page.textContent('#results-list'), /Waiting for the final/);
  await page.click('.seg[data-tab="backtest"]');
  assert.match(await page.textContent('#backtest-list'), /Median Gap/);
  assert.deepEqual(errors, []);
  await context.close();
});

test('Design v3: 4 tabs with icons and labels; segments switch Games/Props and Results/Backtest', { skip }, async () => {
  const { page, context, errors } = await openPage({ stayHome: true, now: FIXTURE_NOW });
  const tabs = await page.$$eval('.tab:not([hidden])', (els) => els.map((e) => ({ t: e.innerText.trim(), svg: !!e.querySelector('svg'), h: e.getBoundingClientRect().height })));
  assert.deepEqual(tabs.map((x) => x.t), ['Learn', 'Calculators', 'Glossary', 'Progress', 'UFC', 'Our Slip']); // UFC added in U1, Our Slip in S1
  assert.ok(tabs.every((x) => x.svg && x.h >= 44));
  assert.ok(await page.locator('#screen-picks').isVisible(), 'opens on Learn > Our Picks when there are picks');
  assert.deepEqual(await page.$$eval('.seg-row[aria-label="Learn"] .seg:not([hidden])', (els) => els.map((e) => e.textContent)).then((x) => x.slice(0, 4)), ['Start here', 'Our Picks', 'Games', 'Props']);
  const active = await page.$eval('.tab[aria-current="page"]', (e) => getComputedStyle(e).color);
  assert.equal(active, 'rgb(242, 242, 242)');
  await page.click('.seg[data-tab="props"]');
  assert.ok(await page.locator('#screen-props').isVisible());
  assert.ok(await page.locator('#screen-games').isHidden());
  await page.click('.tab[data-tab="progress"]');
  assert.ok(await page.locator('#screen-results').isVisible());
  await page.click('.seg[data-tab="backtest"]');
  assert.ok(await page.locator('#screen-backtest').isVisible());
  await page.click('.tab[data-tab="learn"]');
  assert.ok(await page.locator('#screen-props').isVisible(), 'remembers the last sub-tab');
  assert.deepEqual(errors, []);
  await context.close();
});

test('Design v3: sliders show odds, break-even and payout side by side in Inter 800 tabular', { skip }, async () => {
  const { page, context, errors } = await openPage({ stayHome: true });
  await page.click('.tab[data-tab="calculators"]');
  assert.equal(await page.textContent('#ro-odds'), '−110');
  assert.equal(await page.textContent('#ro-be'), '52.4%');
  assert.equal(await page.textContent('#ro-pay'), '$190.91');
  // Move to +120: break-even 45.5%, $100 pays $220.
  await page.$eval('#sl-odds', (el) => { el.value = '44'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  assert.equal(await page.textContent('#ro-odds'), '+120');
  assert.equal(await page.textContent('#ro-be'), '45.5%');
  assert.equal(await page.textContent('#ro-pay'), '$220.00');
  assert.equal(await page.locator('#be-table tr.on').count(), 1);
  const fam = await page.$eval('#ro-be', (e) => getComputedStyle(e).fontFamily);
  assert.match(fam, /Inter/);
  assert.equal(await page.$eval('#ro-be', (e) => getComputedStyle(e).fontWeight), '800');
  const tnum = await page.$eval('#ro-be', (e) => getComputedStyle(e).fontVariantNumeric);
  assert.match(tnum, /tabular-nums/);
  // Keyboard works on the slider.
  await page.focus('#sl-stake'); await page.keyboard.press('ArrowRight');
  assert.equal(await page.textContent('#sl-stake-v'), '$105');
  assert.ok(await page.locator('#screen-practice').isVisible(), 'parlay builder is on the same tab');
  assert.deepEqual(errors, []);
  await context.close();
});

test('Design v3: Glossary lists every word, search filters, tap opens the sheet with the math', { skip }, async () => {
  const { page, context, errors } = await openPage({ stayHome: true });
  await page.click('.tab[data-tab="glossary"]');
  const n = await page.locator('.gloss-item').count();
  assert.ok(n >= 30, 'all words listed: ' + n);
  await page.fill('#gloss-search', 'vig');
  assert.equal(await page.locator('.gloss-item').count(), 1);
  await page.click('.gloss-item');
  assert.ok(await page.locator('#sheet-backdrop').isVisible());
  assert.match(await page.textContent('#sheet-title'), /Juice/);
  assert.match(await page.textContent('#sheet .formula'), /52\.4%/);
  await page.keyboard.press('Escape');
  await page.fill('#gloss-search', 'zzzz');
  assert.ok(await page.locator('#gloss-empty').isVisible());
  assert.deepEqual(errors, []);
  await context.close();
});

test('Brand v1: fonts are bundled and used (Barlow Condensed wordmark, Inter everywhere), lime accent', { skip }, async () => {
  const { page, context } = await openPage({ stayHome: true });
  await page.evaluate(() => document.fonts.ready);
  const f = await page.evaluate(() => ({
    h: getComputedStyle(document.querySelector('.group-head h1')).fontFamily,
    hw: getComputedStyle(document.querySelector('.group-head h1')).fontWeight,
    word: getComputedStyle(document.querySelector('.topbar .brand-name')).fontFamily,
    body: getComputedStyle(document.body).fontFamily,
    barlow: document.fonts.check("800 16px 'Barlow Condensed'"),
    inter: document.fonts.check('800 16px Inter') && document.fonts.check('400 16px Inter') && document.fonts.check('600 16px Inter') && document.fonts.check('700 16px Inter'),
    bg: getComputedStyle(document.body).backgroundColor,
    icon: getComputedStyle(document.querySelector('.topbar .lab-brand-icon')).color,
    favicon: !!document.querySelector('link[rel="icon"][href^="data:image/svg+xml"]'),
  }));
  assert.match(f.h, /Inter/); assert.equal(f.hw, '800'); assert.match(f.word, /Barlow Condensed/); assert.match(f.body, /^Inter|"Inter"/);
  assert.ok(f.barlow && f.inter, JSON.stringify(f));
  assert.equal(f.bg, 'rgb(10, 10, 10)');
  assert.equal(f.icon, 'rgb(163, 255, 18)');
  assert.ok(f.favicon, 'favicon is the inline flask SVG');
  const fontFaces = await page.evaluate(() => [...document.fonts].map((x) => x.family.replace(/["']/g, '') + ' ' + x.weight).sort());
  assert.deepEqual(fontFaces, ['Barlow Condensed 800', 'Inter 400', 'Inter 600', 'Inter 700', 'Inter 800']);
  await context.close();
});

test('Brand v1: Start here shows "Understand the odds", three cards, and Try the calculator opens Calculators at +150', { skip }, async () => {
  for (const width of [390, 1280]) {
    const { page, context, errors } = await openPage({ stayHome: true, viewport: { width, height: 900 } });
    await page.click('.seg[data-tab="start"]');
    assert.equal(await page.textContent('.hero-title'), 'Understand the odds');
    assert.equal(await page.textContent('.hero-sub'), 'Learn how odds, probability, and risk work.');
    assert.deepEqual(await page.$$eval('.hero-card h4', (els) => els.map((e) => e.textContent)), ['Read the odds', 'Find implied probability', 'Understand risk']);
    const tops = await page.$$eval('.hero-card', (els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    if (width >= 900) assert.equal(new Set(tops).size, 1, 'three columns on desktop'); else assert.equal(new Set(tops).size, 3, 'stacked on phones');
    assert.match(await page.innerText('.calc-ex'), /\+150[\s\S]*40%[\s\S]*implied probability[\s\S]*At \+150, you'd need to win 40% of the time to break even\./);
    assert.equal(await page.$eval('.calc-ex-pct b', (e) => getComputedStyle(e).color), 'rgb(163, 255, 18)');
    assert.equal(await page.locator('.lesson-row[data-lesson-open="american-odds"]').count(), 1, 'lesson list still below');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no sideways scroll');
    // The header brand fits beside ? and % with no clipping.
    const fit = await page.evaluate(() => {
      const b = document.querySelector('.topbar .brand-link').getBoundingClientRect(), q = document.querySelector('#fab-help').getBoundingClientRect();
      const n = document.querySelector('.topbar .brand-name');
      return { gap: q.left - b.right, clip: n.scrollWidth > n.clientWidth };
    });
    assert.ok(fit.gap >= 0 && !fit.clip, JSON.stringify(fit));
    await page.click('.calc-ex .btn-primary');
    assert.ok(await page.locator('#screen-calc').isVisible(), 'Calculators opened');
    assert.equal(await page.getAttribute('.tab[data-tab="calculators"]', 'aria-current'), 'page');
    assert.equal(await page.textContent('#ro-odds'), '+150');
    assert.equal(await page.textContent('#ro-be'), '40.0%');
    // The brand goes back to Learn; the "Read the odds" card opens lesson 1.
    await page.click('.topbar .brand-link');
    assert.ok(await page.locator('#screen-start').isVisible());
    await page.click('.hero-card [data-lesson-link="american-odds"]');
    assert.ok(await page.locator('#lesson-title').isVisible());
    assert.deepEqual(errors, []);
    await context.close();
  }
});

test('Design v3: tapping an underlined word on a phone opens the bottom sheet', { skip }, async () => {
  const { page, context } = await openPage({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });
  await page.locator('#screen-props .term').first().tap();
  assert.ok(await page.locator('#sheet-backdrop').isVisible());
  await context.close();
});

test('Games: our picks are outlined with a why box and an honest test record', { skip }, async () => {
  const { page, context, errors } = await openPage({ stayHome: true });
  const picks = await page.locator('#screen-games .bet-row.pick').count();
  assert.ok(picks >= 10, 'picks outlined: ' + picks);
  assert.ok(await page.locator('#screen-games .pick-badge').count() === picks);
  assert.match(await page.textContent('#screen-games .lean'), /Why|Pass/);
  assert.match(await page.textContent('#screen-games'), /In testing this rule went/);
  assert.match(await page.textContent('#screen-games .honest'), /not/);
  const border = await page.$eval('#screen-games .bet-row.pick', (e) => getComputedStyle(e).borderTopColor);
  assert.equal(border, 'rgb(163, 255, 18)');
  assert.deepEqual(errors, []);
  await context.close();
});

test('Lab tab is hidden until opened with #lab, then shows the goal and seasons', { skip }, async () => {
  const { page, context, errors } = await openPage({ stayHome: true, now: FIXTURE_NOW });
  assert.ok(await page.locator('#tab-lab').isHidden());
  await page.evaluate(() => { window.location.hash = 'lab'; });
  await page.waitForTimeout(100);
  assert.ok(await page.locator('#tab-lab').isVisible());
  await page.click('#tab-lab');
  assert.match(await page.textContent('#lab-body'), /55%\+ over 200\+/);
  assert.equal(await page.locator('#lab-body .lab-table').count(), 2);
  await page.click('#lab-hide');
  assert.ok(await page.locator('#tab-lab').isHidden());
  assert.ok(await page.locator('#screen-picks').isVisible());
  assert.deepEqual(errors, []);
  await context.close();
});

// T24 (Tester 2026-12-03): keep this test last. It fails if any test above made the page contact a host not on the list.
test('outside hosts: the page only ever tries the allowed hosts (all requests are blocked anyway)', { skip }, () => {
  const hosts = [...new Set(allBlocked.map((u) => new URL(u).host))];
  assert.ok(hosts.every((h) => ALLOWED_HOSTS.includes(h)), 'unexpected hosts: ' + hosts.join(', '));
});
