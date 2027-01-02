// T41: practice journal notes on screen (spec docs/specs/t40-practice-journal-notes.md, acceptance checks 1–6).
// Two optional note boxes on the practice slip, "What I wrote" on the ticket and on My Practice Bets cards.
// Built file from frozen data; every outside request blocked. Skips if Playwright isn't available. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../src/slip.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

const { FILE_URL } = require('./fixture-app.js');
const { startServer } = require('./serve.js'); // reloads keep localStorage when served (T18)

const WHY = 'Why I like it at this price', RISK = 'What could go wrong';
let browser, server;
test.before(async () => { if (playwright) browser = await playwright.chromium.launch(); server = await startServer(); });
test.after(async () => { if (browser) await browser.close(); if (server) await server.close(); });

// opts: width, served, init (a script run before the page's own code).
async function open(opts) {
  opts = opts || {};
  const width = opts.width || 390, mobile = width < 600;
  const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: mobile, isMobile: mobile });
  const own = opts.served ? (u) => server.isOwn(u) : (u) => u.startsWith('file:');
  await context.route('**/*', (route) => (own(route.request().url()) ? route.continue() : route.abort()));
  // Copy as text: keep what the app copies so the test can read it.
  await context.addInitScript(() => {
    window.__copied = null;
    try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t) => { window.__copied = t; return Promise.resolve(); } } }); } catch (e) { /* ignore */ }
    try { Object.defineProperty(window, 'isSecureContext', { value: true }); } catch (e) { /* ignore */ }
  });
  if (opts.init) await context.addInitScript(opts.init.fn, opts.init.arg);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(opts.served ? server.urlFor(FILE_URL) : FILE_URL);
  if (await page.locator('#age-gate').isVisible()) await page.click('#age-yes');
  return { page, context, errors };
}
async function addLegAndOpenSlip(page) {
  await page.click('.seg[data-tab="games"]');
  await page.locator('.game-card[data-game="2026_12_DEN_PIT"]').getByLabel('Add PIT +4.5 to slip').click();
  await page.click('#slip-pill');
}
async function openTickets(page) {
  await page.click('.tab[data-tab="progress"]');
  await page.click('.seg[data-tab="tickets"]');
}
async function noSideScroll(page, where) {
  const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  assert.ok(sw[0] <= sw[1], where + ': scrollWidth ' + sw[0] + ' > ' + sw[1]);
}
const oneLine = (s) => s.replace(/\s+/g, ' ').trim();

for (const width of [320, 390, 1280]) {
  test('T41 checks 1, 5, 6 at ' + width + 'px: one note -> ticket + My Practice Bets, reload keeps it, copy as text, no sideways scroll', { skip }, async () => {
    const { page, context, errors } = await open({ width, served: true });
    await addLegAndOpenSlip(page);
    // Boxes sit below the stake and above Make my ticket, with visible labels tied by for/id and a 0/200 counter.
    const order = await page.evaluate(() => ['#slip-stake', '#slip-note-why', '#slip-note-risk', '#slip-make'].map((s) => document.querySelector(s).getBoundingClientRect().top));
    assert.ok(order[0] < order[1] && order[1] < order[2] && order[2] < order[3], JSON.stringify(order));
    for (const [id, label] of [['slip-note-why', WHY], ['slip-note-risk', RISK]]) {
      assert.equal(oneLine(await page.locator('label[for="' + id + '"]').innerText()), label);
      assert.equal(await page.getByLabel(label, { exact: true }).getAttribute('id'), id);
      assert.equal(await page.locator('#' + id).getAttribute('maxlength'), '200');
      assert.equal(await page.locator('#' + id).getAttribute('aria-describedby'), 'slip-notes-hint ' + id + '-count');
      assert.equal(await page.textContent('#' + id + '-count'), '0/200');
      const box = await page.locator('#' + id).boundingBox();
      assert.ok(box.height >= 44, id + ' height ' + box.height);
    }
    await noSideScroll(page, 'slip');

    await page.fill('#slip-note-why', 'Their QB is back');
    assert.equal(await page.textContent('#slip-note-why-count'), '16/200');
    // The slip re-draws (e.g. bet type buttons) without losing what was typed.
    await page.click('.mode-btn[data-mode="singles"]');
    assert.equal(await page.inputValue('#slip-note-why'), 'Their QB is back');
    assert.equal(await page.textContent('#slip-note-why-count'), '16/200');

    await page.click('#slip-make');
    const ticket = page.locator('#sheet .ticket');
    const tt = oneLine(await ticket.innerText());
    assert.ok(tt.includes('What I wrote ' + WHY + ': Their QB is back'), tt);
    assert.ok(!tt.includes(RISK), 'no empty "What could go wrong" line: ' + tt);
    // The block sits under the legs, before stake/payout.
    assert.ok(tt.indexOf('PIT +4.5') < tt.indexOf('What I wrote') && tt.indexOf('What I wrote') < tt.indexOf('Stake'), tt);
    await noSideScroll(page, 'ticket');

    // Check 6: Copy as text has the notes under the legs.
    await page.click('#tk-copy');
    await page.waitForFunction(() => window.__copied !== null);
    const copied = await page.evaluate(() => window.__copied);
    assert.ok(copied.includes('\nWhat I wrote:\n' + WHY + ': Their QB is back\n'), copied);
    assert.ok(copied.indexOf('PIT +4.5') < copied.indexOf('What I wrote:') && copied.indexOf('What I wrote:') < copied.indexOf('Stake:'), copied);
    assert.ok(!copied.includes(RISK), copied);

    await page.click('#tk-save');
    // Boxes are empty again after the ticket is made.
    await page.click('#sheet-back');
    assert.equal(await page.inputValue('#slip-note-why'), '');
    assert.equal(await page.textContent('#slip-note-why-count'), '0/200');
    await page.click('#sheet-close');

    await openTickets(page);
    const cardText = oneLine(await page.locator('.my-ticket').innerText());
    assert.ok(cardText.includes('What I wrote ' + WHY + ': Their QB is back'), cardText);
    assert.ok(!cardText.includes(RISK), cardText);
    // Not editable later: no text box or edit button on the card.
    assert.equal(await page.locator('.my-ticket textarea, .my-ticket input, .my-ticket [contenteditable]').count(), 0);
    await noSideScroll(page, 'tickets');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('fts.tickets.v1')));
    assert.deepEqual(saved[0].note, { why: 'Their QB is back', risk: null });

    // Check 5: same notes after a reload.
    await page.reload();
    if (await page.locator('#age-gate').isVisible()) await page.click('#age-yes');
    await openTickets(page);
    assert.ok(oneLine(await page.locator('.my-ticket').innerText()).includes(WHY + ': Their QB is back'));
    assert.deepEqual(errors, []);
    await context.close();
  });
}

test('T41 check 2: both boxes empty -> no "What I wrote" block anywhere, no note saved (320px)', { skip }, async () => {
  const { page, context, errors } = await open({ width: 320 });
  await addLegAndOpenSlip(page);
  await page.fill('#slip-note-why', '   '); // blank counts as no note
  await page.click('#slip-make');
  assert.equal(await page.locator('#sheet .tk-notes').count(), 0);
  assert.doesNotMatch(await page.innerText('#sheet .ticket'), /What I wrote/);
  await page.click('#tk-copy');
  await page.waitForFunction(() => window.__copied !== null);
  assert.doesNotMatch(await page.evaluate(() => window.__copied), /What I wrote/);
  await page.click('#tk-save');
  await page.click('#sheet-close');
  await openTickets(page);
  assert.equal(await page.locator('.my-ticket .tk-notes').count(), 0);
  assert.doesNotMatch(await page.innerText('#tickets-body'), /What I wrote/);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('fts.tickets.v1')));
  assert.equal('note' in saved[0], false);
  assert.deepEqual(errors, []);
  await context.close();
});

test('T41 check 3: the box stops at 200 (typing, pasting, emoji counted like cleanNote) and the counter agrees', { skip }, async () => {
  const { page, context, errors } = await open({ width: 390 });
  await addLegAndOpenSlip(page);
  const box = page.locator('#slip-note-risk');
  await box.fill('a'.repeat(199));
  await box.press('End');
  await page.keyboard.type('bc'); // the 201st character doesn't go in
  assert.equal(await box.inputValue(), 'a'.repeat(199) + 'b');
  assert.equal(await page.textContent('#slip-note-risk-count'), '200/200');
  // A long paste is cut at 200.
  await box.fill('x'.repeat(250));
  assert.equal((await box.inputValue()).length, 200);
  assert.equal(await page.textContent('#slip-note-risk-count'), '200/200');
  // Emoji count as 2 (same as cleanNote); one that doesn't fit isn't cut in half.
  await box.fill('a'.repeat(199) + '🏈');
  assert.equal(await box.inputValue(), 'a'.repeat(199));
  assert.equal(await page.textContent('#slip-note-risk-count'), '199/200');
  await box.fill('🏈🏈');
  assert.equal(await page.textContent('#slip-note-risk-count'), '4/200');
  // A line break becomes a space (a note is one line).
  await box.fill('Line one\nline two');
  assert.equal(await box.inputValue(), 'Line one line two');
  await box.fill('Line one  \n\r\n \t line two');
  assert.equal(await box.inputValue(), 'Line one line two');
  // Pressing Enter mid-note: the break becomes a space and the cursor stays where it was.
  await box.fill('abcdef');
  await box.evaluate((e) => e.setSelectionRange(3, 3));
  await page.keyboard.press('Enter');
  await page.keyboard.type('X');
  assert.equal(await box.inputValue(), 'abc Xdef');
  // Whatever the box allows, cleanNote keeps (nothing dropped whole).
  await box.fill('🏈'.repeat(150));
  const v = await box.inputValue();
  assert.equal(v.length, 200);
  assert.deepEqual(S.cleanNote({ risk: v }), { why: null, risk: v });
  await page.click('#slip-make');
  assert.ok((await page.innerText('#sheet .ticket')).includes(RISK + ': ' + v));
  assert.deepEqual(errors, []);
  await context.close();
});

test('T41: Clear, or removing the last leg, empties the notes; a new slip starts blank', { skip }, async () => {
  const { page, context, errors } = await open({ width: 390 });
  await addLegAndOpenSlip(page);
  assert.equal(await page.textContent('#slip-notes-hint'), 'Optional. Saved on the ticket so you can look back after the game. You can\'t change it later.');
  await page.fill('#slip-note-why', 'PIT reason');
  await page.click('#slip-clear');
  await page.click('#sheet-close');
  await page.locator('.game-card[data-game="2026_12_DEN_PIT"]').getByLabel('Add DEN ML to slip').click();
  await page.click('#slip-pill');
  assert.equal(await page.inputValue('#slip-note-why'), '');
  await page.fill('#slip-note-risk', 'DEN reason');
  await page.click('.slip-remove');
  await page.click('#sheet-close');
  await page.locator('.game-card[data-game="2026_12_DEN_PIT"]').getByLabel('Add PIT +4.5 to slip').click();
  await page.click('#slip-pill');
  assert.equal(await page.inputValue('#slip-note-risk'), '');
  assert.equal(await page.textContent('#slip-note-risk-count'), '0/200');
  assert.deepEqual(errors, []);
  await context.close();
});

test('T41 check 4: HTML typed in a note shows as plain text on the ticket and the card', { skip }, async () => {
  const { page, context, errors } = await open({ width: 390 });
  await addLegAndOpenSlip(page);
  await page.fill('#slip-note-why', '<b>hi</b>');
  await page.fill('#slip-note-risk', '<img src=x onerror="window.__xss=1">');
  await page.click('#slip-make');
  const tt = await page.innerText('#sheet .tk-notes');
  assert.ok(tt.includes(WHY + ': <b>hi</b>'), tt);
  assert.ok(tt.includes(RISK + ': <img src=x onerror="window.__xss=1">'), tt);
  assert.equal(await page.locator('#sheet .tk-notes b, #sheet .tk-notes img').count(), 0);
  await page.click('#tk-save');
  await page.click('#sheet-close');
  await openTickets(page);
  assert.ok((await page.innerText('.my-ticket .tk-notes')).includes(WHY + ': <b>hi</b>'));
  assert.equal(await page.locator('.my-ticket .tk-notes b, .my-ticket .tk-notes img').count(), 0);
  assert.equal(await page.evaluate(() => window.__xss), undefined);
  assert.deepEqual(errors, []);
  await context.close();
});

test('T41 check 5: storage blocked -> ticket with notes still made and shown; old saved tickets still show', { skip }, async () => {
  // Blocked storage.
  const blockFn = () => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); };
  let r = await open({ width: 390, init: { fn: blockFn } });
  await addLegAndOpenSlip(r.page);
  await r.page.fill('#slip-note-why', 'Their QB is back');
  await r.page.click('#slip-make');
  assert.ok((await r.page.innerText('#sheet .ticket')).includes(WHY + ': Their QB is back'));
  await r.page.click('#tk-save');
  await r.page.click('#sheet-close');
  await openTickets(r.page);
  assert.ok((await r.page.innerText('.my-ticket')).includes(WHY + ': Their QB is back'));
  assert.match(await r.page.innerText('#tickets-body'), /won't let the app save/);
  assert.deepEqual(r.errors, []);
  await r.context.close();

  // A ticket saved before notes existed (no note field) next to a broken note: both show, no "What I wrote".
  const old = S.makeTicket([S.lineLeg({ id: '2026_12_DEN_PIT', away: 'DEN', home: 'PIT', kickoff: '2026-11-27T20:00:00Z', spread: -4.5,
    awaySpreadOdds: -118, homeSpreadOdds: -102 }, 'spread', 'HOME')], 'singles', '10', new Date(2026, 10, 20, 10), () => 0.1).ticket;
  const bad = Object.assign({}, old, { no: 'FTS-2026-11-20-0002', note: { why: 'x'.repeat(201) } });
  const seed = (raw) => { localStorage.setItem('fts.tickets.v1', raw); };
  r = await open({ width: 390, init: { fn: seed, arg: JSON.stringify([old, bad]) } });
  await openTickets(r.page);
  assert.equal(await r.page.locator('.my-ticket').count(), 2);
  assert.equal(await r.page.locator('.my-ticket .tk-notes').count(), 0);
  assert.ok((await r.page.innerText('#tickets-body')).includes(old.no));
  assert.deepEqual(r.errors, []);
  await r.context.close();
});

test('T41 check 6: keyboard only (1280px): tab to the boxes, type, make and save the ticket', { skip }, async () => {
  const { page, context, errors } = await open({ width: 1280 });
  await page.click('.seg[data-tab="games"]');
  await page.locator('.game-card[data-game="2026_12_DEN_PIT"]').getByLabel('Add PIT +4.5 to slip').focus();
  await page.keyboard.press('Enter');
  await page.focus('#slip-pill');
  await page.keyboard.press('Enter');
  const active = () => page.evaluate(() => document.activeElement && document.activeElement.id);
  let n = 0;
  while ((await active()) !== 'slip-note-why' && n++ < 60) await page.keyboard.press('Tab');
  assert.equal(await active(), 'slip-note-why');
  await page.keyboard.type('Their QB is back');
  await page.keyboard.press('Tab');
  assert.equal(await active(), 'slip-note-risk', 'the counter is not a tab stop');
  await page.keyboard.type('Wind over 20 mph');
  await page.keyboard.press('Tab');
  assert.equal(await active(), 'slip-make');
  // Visible focus ring on the box.
  await page.keyboard.press('Shift+Tab');
  const ring = await page.$eval('#slip-note-risk', (e) => getComputedStyle(e).boxShadow);
  assert.notEqual(ring, 'none');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  const tt = oneLine(await page.innerText('#sheet .ticket'));
  assert.ok(tt.includes('What I wrote ' + WHY + ': Their QB is back ' + RISK + ': Wind over 20 mph'), tt);
  n = 0;
  while ((await active()) !== 'tk-save' && n++ < 30) await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  assert.match(await page.textContent('#tk-msg'), /Saved/);
  await page.keyboard.press('Escape');
  await openTickets(page);
  assert.ok(oneLine(await page.innerText('.my-ticket')).includes(RISK + ': Wind over 20 mph'));
  assert.deepEqual(errors, []);
  await context.close();
});
