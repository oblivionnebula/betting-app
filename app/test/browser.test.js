// Browser checks for the built single file (app/index.html opened from disk, file://),
// with every network request blocked. Skips if Playwright isn't available. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

const FILE_URL = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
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
    return route.abort();
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(FILE_URL);
  // Answer the 21+ check so the older tests can reach the app.
  if (!(opts && opts.keepAgeGate) && await page.locator('#age-gate').isVisible()) await page.click('#age-yes');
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
  await page.click('.tab[data-tab="practice"]');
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
    await page.click('.tab[data-tab="practice"]');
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
  assert.ok(await tabTo('.tab[data-tab="practice"]'));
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

test('Games, Results and Backtest tabs show real data (weather blocked offline is handled)', { skip }, async () => {
  const { page, context, errors } = await openPage();
  await page.click('[data-tab="games"]');
  assert.ok(await page.locator('#games-list .game-card').count() > 5);
  await page.waitForTimeout(300);
  await page.click('[data-tab="results"]');
  assert.match(await page.textContent('#results-list'), /Waiting for the final/);
  await page.click('[data-tab="backtest"]');
  assert.match(await page.textContent('#backtest-list'), /Median Gap/);
  assert.deepEqual(errors, []);
  await context.close();
});
