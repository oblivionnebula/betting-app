// Browser checks for the practice slip and practice tickets in the built file (file://, every network request blocked).
// Skips if Playwright isn't available. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const parlay = require('../src/parlay.js');
const plain = require('../src/plain.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

const { FILE_URL } = require('./fixture-app.js'); // frozen data, see fixture-app.js
const { startServer } = require('./serve.js'); // the reload test only: file:// reloads lose saves in headless Chromium (T18)
const ALLOWED_HOSTS = ['api.open-meteo.com', 'site.api.espn.com']; // weather + public scoreboard, as before
const XSS = '<img src=x onerror="window.__xss=1">';

let browser, server;
test.before(async () => { if (playwright) browser = await playwright.chromium.launch(); server = await startServer(); });
test.after(async () => { if (browser) await browser.close(); if (server) await server.close(); });

// served = true: load from the local test server (the reload test); only that exact origin is let through.
async function openPage(context, served) {
  context = context || await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const blocked = [];
  const own = served ? (u) => server.isOwn(u) : (u) => u.startsWith('file:');
  await context.route('**/*', (route) => {
    const u = route.request().url();
    if (own(u)) return route.continue();
    blocked.push(u);
    return route.abort();
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(served ? server.urlFor(FILE_URL) : FILE_URL);
  if (await page.locator('#age-gate').isVisible()) await page.click('#age-yes');
  await page.click('.seg[data-tab="games"]'); // Learn opens on Our Picks now; these checks are on the Games cards
  return { page, context, errors, blocked };
}
const card = (page) => page.locator('.game-card[data-game="2026_12_DEN_PIT"]');

test('slip (served on 127.0.0.1): add 2 lines from a game card -> slip -> parlay odds -> ticket with watermark -> save -> Tickets (390px)', { skip }, async () => {
  const { page, context, errors, blocked } = await openPage(null, true);
  assert.equal(await page.locator('#slip-pill').isHidden(), true, 'no pill before any leg');
  // Every line on the card has a 44px "+" with a clear label.
  const adds = await card(page).locator('.slip-add').evaluateAll((bs) => bs.map((b) => {
    const r = b.getBoundingClientRect(); return { label: b.getAttribute('aria-label'), w: r.width, h: r.height };
  }));
  assert.deepEqual(adds.map((a) => a.label), ['Add DEN ML to slip', 'Our practice pick. Add PIT ML to slip', 'Add DEN −4.5 to slip', 'Add PIT +4.5 to slip',
    'Our practice pick. Add Over 37.5 to slip', 'Add Under 37.5 to slip']);
  assert.ok(adds.every((a) => a.w >= 44 && a.h >= 44), JSON.stringify(adds));

  await card(page).getByLabel('Add PIT +4.5 to slip').click();
  await card(page).getByLabel('Add Over 37.5 to slip').click();
  assert.equal((await page.textContent('#slip-pill')).replace(/\s+/g, ' ').trim(), 'Slip · 2');
  // Duplicate and opposite side: friendly messages, nothing added.
  await card(page).getByLabel('Add PIT +4.5 to slip').click();
  assert.match(await page.textContent('#slip-toast'), /Already in your parlay slip/);
  await card(page).getByLabel('Add DEN −4.5 to slip').click();
  assert.equal(await page.textContent('#slip-toast'), 'Those two can\'t both win.');
  assert.match(await page.textContent('#slip-pill'), /Slip · 2/);

  // The pill sits above the tab bar and doesn't overlap it.
  const box = await page.locator('#slip-pill').boundingBox(), bar = await page.locator('.tabbar').boundingBox();
  assert.ok(box.y + box.height <= bar.y && box.height >= 44, JSON.stringify([box, bar]));

  await page.click('#slip-pill');
  const sheet = page.locator('#sheet');
  assert.match(await sheet.innerText(), /Your practice slip/);
  assert.equal(await sheet.locator('.slip-legs .leg').count(), 2);
  await page.click('.mode-btn[data-mode="parlay"]');
  const expected = parlay.calculateParlay([{ odds: -102 }, { odds: -101 }], '100');
  // Simple view: "Bet $100 → could win $X" + a chance word; combined odds and % only after "Show me more".
  const plainOut = await page.innerText('#slip-out');
  assert.ok(plainOut.includes('Bet $100 → could win ' + plain.money(expected.profit)), plainOut);
  assert.ok(plainOut.includes('Chance: ' + plain.chanceWord(expected.breakEven)), plainOut);
  assert.doesNotMatch(plainOut, /%|Combined odds/);
  assert.doesNotMatch(await sheet.locator('.slip-legs').innerText(), /%|[−+]\d{3}/);
  await page.click('#slip-out .more-btn');
  const out = await page.innerText('#slip-out');
  assert.ok(out.includes(parlay.formatAmerican(expected.american)), out);
  assert.ok(out.includes((expected.breakEven * 100).toFixed(2) + '%'), out);
  assert.ok(out.includes(parlay.formatMoney(expected.total)) && out.includes(parlay.formatMoney(expected.profit)), out);
  assert.match(out, /Same-game legs/);
  assert.match(await sheet.innerText(), /Every extra leg stacks the house edge — parlays usually cost more over time\./);
  // Singles: per-leg profit + total.
  await page.click('.mode-btn[data-mode="singles"]');
  assert.match(await page.innerText('#slip-out'), /\$98\.04[\s\S]*\$99\.01[\s\S]*Total\s+stake\s*\$200\.00/);
  await page.fill('#slip-stake', '5000');
  assert.match(await page.innerText('#slip-out'), /between \$1 and \$1,000/);
  await page.fill('#slip-stake', '100');
  await page.click('.mode-btn[data-mode="parlay"]');

  await page.click('#slip-make');
  const ticket = page.locator('#sheet .ticket');
  const tt = await ticket.innerText();
  assert.match(tt, /FOR THE STREETS · BETTING LAB/);
  assert.match(tt, /PRACTICE TICKET/);
  assert.match(tt, /PRACTICE — NOT A REAL BET/);
  assert.match(tt, /No\. FTS-\d{4}-\d{2}-\d{2}-\d{4}/);
  assert.match(tt, /Parlay · 2 legs/);
  assert.match(tt, /Needs to win\s*25\.37%/);
  assert.match(tt, /Not a sportsbook\. No bets, no money\. 21\+ · 1-800-GAMBLER/);
  assert.doesNotMatch(tt, /BetMGM|DraftKings|FanDuel/i);
  const no = (tt.match(/FTS-\d{4}-\d{2}-\d{2}-\d{4}/) || [])[0];
  // No horizontal scroll with the ticket open.
  const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  assert.ok(sw[0] <= sw[1], 'scrollWidth ' + sw[0]);
  const small = await page.$$eval('#sheet button:not(.term)', (els) => els.filter((e) => e.offsetParent !== null).map((e) => {
    const r = e.getBoundingClientRect(); return { t: e.textContent, w: r.width, h: r.height };
  }).filter((r) => r.w < 44 || r.h < 44));
  assert.deepEqual(small, []);

  // Save image: a PNG download, plus the picture in the sheet.
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#tk-image')]);
  assert.equal(download.suggestedFilename(), no + '.png');
  assert.match(await page.locator('.tk-img').getAttribute('src'), /^data:image\/png;base64,/);
  assert.match(await page.textContent('#tk-image-box'), /Press and hold to save/);

  await page.click('#tk-save');
  assert.match(await page.textContent('#tk-msg'), /Saved/);
  assert.equal(await page.locator('#tk-save').isDisabled(), true);
  await page.click('#sheet-close');
  await page.click('.tab[data-tab="progress"]');
  await page.click('.seg[data-tab="tickets"]');
  const list = await page.innerText('#tickets-body');
  assert.ok(list.includes(no), list);
  assert.match(list, /Pending/);
  assert.match(list, /pretend money/i);
  assert.match(list, /Tickets\s*1/);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('fts.tickets.v1')));
  assert.equal(saved.length, 1); assert.equal(saved[0].no, no);

  // A final score from the live feed grades it (PIT +4.5 and Over 37.5 both win).
  await page.evaluate(() => window.BL.live.noteFinals(document, { '2026_12_DEN_PIT': { status: 'final', away_score: 24, home_score: 21 } }));
  const graded = await page.innerText('#tickets-body');
  assert.match(graded, /Won/);
  assert.match(graded, /Record \(won–lost–push\)\s*1–0–0/);
  assert.ok(graded.includes(parlay.formatMoney(expected.total)), graded);

  // Kept after a reload; delete asks first.
  await page.reload();
  if (await page.locator('#age-gate').isVisible()) await page.click('#age-yes');
  await page.click('.tab[data-tab="progress"]');
  await page.click('.seg[data-tab="tickets"]');
  assert.ok((await page.innerText('#tickets-body')).includes(no));
  await page.click('.tk-del');
  await page.click('.tk-del-no');
  assert.ok((await page.innerText('#tickets-body')).includes(no));
  await page.click('.tk-del');
  await page.click('.tk-del-yes');
  assert.ok(!(await page.innerText('#tickets-body')).includes(no));
  assert.match(await page.innerText('#tickets-body'), /No tickets yet/);

  assert.deepEqual(errors, []);
  const hosts = [...new Set(blocked.map((u) => new URL(u).host))];
  assert.ok(hosts.every((h) => ALLOWED_HOSTS.includes(h)), 'unexpected hosts: ' + hosts.join(', '));
  await context.close();
});

test('slip: a typed-in label with HTML stays text everywhere (slip, ticket, picture, text, Tickets); props graded by hand', { skip }, async () => {
  const { page, context, errors } = await openPage();
  await card(page).getByLabel('Add PIT ML to slip').click();
  // The parlay calculator uses the same slip.
  await page.click('.tab[data-tab="calculators"]');
  assert.equal(await page.locator('#legs .leg').count(), 1);
  await page.fill('#leg-label', XSS);
  await page.fill('#leg-odds', '-110');
  await page.click('#leg-form button[type="submit"]');
  assert.match(await page.textContent('#slip-pill'), /Slip · 2/);
  await page.click('#slip-pill');
  await page.click('.mode-btn[data-mode="parlay"]');
  assert.ok((await page.innerText('#sheet')).includes(XSS));
  await page.click('#slip-make');
  assert.ok((await page.innerText('#sheet .ticket')).includes(XSS));
  await page.click('#tk-image');
  await page.waitForSelector('.tk-img');
  await page.click('#tk-save');
  await page.click('#sheet-close');
  // Remove from the calculator: the slip pill follows.
  await page.locator('.leg-remove').first().click();
  assert.match(await page.textContent('#slip-pill'), /Slip · 1/);
  await page.click('.tab[data-tab="progress"]');
  await page.click('.seg[data-tab="tickets"]');
  assert.ok((await page.innerText('#tickets-body')).includes(XSS));
  assert.equal(await page.locator('#tickets-body img').count(), 0);
  assert.equal(await page.evaluate(() => window.__xss), undefined);
  // The typed leg is graded by hand: Won / Lost / Push.
  const grade = page.locator('.tk-grade[data-result="lost"]');
  assert.equal(await grade.count(), 1);
  await grade.click();
  assert.equal(await page.locator('.tk-grade[data-result="lost"]').getAttribute('aria-pressed'), 'true');
  assert.match(await page.locator('.my-ticket .card-top').innerText(), /Lost/);
  assert.match(await page.innerText('.tally'), /0–1–0/);
  assert.deepEqual(errors, []);
  await context.close();
});

test('slip: copy as text and the downloads-blocked fallback inside a frame (picture in the sheet)', { skip }, async () => {
  // Like the Claude link: the app runs inside a frame, where downloads are blocked.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fts-frame-'));
  const wrapper = path.join(dir, 'frame.html');
  fs.writeFileSync(wrapper, '<!doctype html><iframe src="' + FILE_URL + '" style="width:390px;height:800px;border:0"></iframe>');
  const context = await browser.newContext({ viewport: { width: 400, height: 820 } });
  await context.route('**/*', (route) => (route.request().url().startsWith('file:') ? route.continue() : route.abort()));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(pathToFileURL(wrapper).href);
  const f = page.frameLocator('iframe');
  await f.locator('#age-yes').click();
  await f.locator('.seg[data-tab="games"]').click();
  await f.locator('.game-card[data-game="2026_12_DEN_PIT"]').getByLabel('Add DEN ML to slip').click();
  await f.locator('#slip-pill').click();
  await f.locator('#slip-make').click();
  assert.match(await f.locator('#sheet .ticket').innerText(), /Single bets · 1 bet/);
  let downloaded = false;
  page.on('download', () => { downloaded = true; });
  await f.locator('#tk-image').click();
  await f.locator('.tk-img').waitFor();
  assert.match(await f.locator('#tk-image-box').textContent(), /Downloads are blocked here\. Press and hold to save/);
  assert.equal(downloaded, false);
  await f.locator('#tk-copy').click();
  await page.waitForTimeout(200);
  assert.match(await f.locator('#tk-msg').textContent(), /Copied|copy it/);
  assert.deepEqual(errors, []);
  await context.close();
  fs.rmSync(dir, { recursive: true, force: true });
});
