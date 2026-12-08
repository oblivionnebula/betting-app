// Learn > Our Picks (app/src/picks.js) and News v2 cards (app/src/news.js). Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const picks = require('../src/picks.js');
const P = require('../src/plain.js');
const { QB_NAMES } = require('./qb-names.js');
const news = require('../src/news.js');
const data = require('../samples/app-data.json');

const T = (iso) => Date.parse(iso);
function game(id, kickoff, leans, extra) {
  return Object.assign({ id, week: Number(id.split('_')[1]), kickoff, away: id.split('_')[2], home: id.split('_')[3], awayName: 'Denver Broncos', homeName: 'Pittsburgh Steelers',
    spread: -4.5, awaySpreadOdds: -110, homeSpreadOdds: -110, total: 37.5, overOdds: -110, underOdds: -110, awayML: -205, homeML: 170, leans }, extra || {});
}
const L = (o) => Object.assign({ spread: { side: null, score: null }, total: { side: null, score: null }, ml: { side: null, score: null } }, o);

test('ranking: same picks as the Games cards, this week only, highest Evidence score first, top 5', () => {
  const games = [
    game('2026_12_DEN_PIT', '2026-11-27T20:00:00Z', L({ total: { side: 'OVER', score: 76 }, ml: { side: 'HOME', score: 73 } })),
    game('2026_12_NE_LAC', '2026-11-29T21:05:00Z', L({ spread: { side: 'AWAY', score: 69 }, total: { side: 'OVER', score: 85 }, ml: { side: 'AWAY', score: 83 } })),
    game('2026_12_A_B', '2026-11-29T18:00:00Z', L({ spread: { side: 'HOME', score: 76 } })),
    game('2026_12_C_D', '2026-11-29T18:00:00Z', L({})), // all Pass: no pick
    game('2026_13_KC_LA', '2026-12-04T01:15:00Z', L({ ml: { side: 'HOME', score: 99 } })), // next week: not shown yet
  ];
  const now = T('2026-11-27T12:00:00Z');
  const top = picks.topPicks(games, now, () => null);
  assert.deepEqual(top.map((p) => p.g.id + ':' + p.market + ':' + p.score),
    ['2026_12_NE_LAC:total:85', '2026_12_NE_LAC:ml:83', '2026_12_DEN_PIT:total:76', '2026_12_A_B:spread:76', '2026_12_DEN_PIT:ml:73'],
    'score desc; tie at 76 goes to the earlier kickoff');
  assert.equal(picks.topPicks(games, now, () => null, 3).length, 3);
  assert.deepEqual(top.map((p) => p.grade), ['B', 'B', 'B', 'B', 'B']);
  // Once every week-12 game is over, this week becomes week 13.
  assert.equal(picks.currentWeek(games, T('2026-11-30T12:00:00Z'), () => null), 13);
  assert.equal(picks.topPicks(games, T('2026-11-30T12:00:00Z'), () => null)[0].g.id, '2026_13_KC_LA');
  // A final score also ends a game early.
  assert.equal(picks.currentWeek(games.slice(0, 1), now, () => ({ away: 1, home: 2 })), 12, 'all over -> latest week');
  assert.deepEqual(picks.topPicks([], now, () => null), []);
});

test('ranking on the real sample data uses the same picks the Games cards outline', () => {
  const top = picks.topPicks(data.upcoming, T('2026-11-27T12:00:00Z'), () => null);
  assert.ok(top.length >= 3 && top.length <= 5);
  top.forEach((p, i) => {
    assert.equal(p.g.leans[p.market].side, p.side);
    if (i) assert.ok(top[i - 1].score >= p.score);
  });
});

test('plain-English pick, market view from the price, result from the final score, test record', () => {
  const g = game('2026_12_DEN_PIT', '2026-11-27T20:00:00Z', L({}));
  assert.equal(picks.pickText({ g, market: 'ml', side: 'HOME' }), 'Steelers to win');
  assert.equal(picks.pickText({ g, market: 'spread', side: 'AWAY' }), 'Broncos −4.5');
  assert.equal(picks.pickText({ g, market: 'spread', side: 'HOME' }), 'Steelers +4.5');
  assert.equal(picks.pickText({ g, market: 'total', side: 'OVER' }), 'Over 37.5 total points');
  assert.equal(picks.nickname('San Francisco 49ers'), '49ers');
  assert.equal(picks.marketText(-110), 'The betting market gives this about 52% (from the −110 price).');
  assert.equal(picks.marketText(170), 'The betting market gives this about 37% (from the +170 price).');
  assert.doesNotMatch(picks.marketText(-110), /chance to win/i);
  const over = { g, market: 'total', slipMarket: 'total', side: 'OVER' }, ml = { g, market: 'ml', slipMarket: 'moneyline', side: 'HOME' };
  const spread = { g, market: 'spread', slipMarket: 'spread', side: 'AWAY' };
  assert.equal(picks.resultOf(over, { away: 17, home: 21 }), 'won');
  assert.equal(picks.resultOf(ml, { away: 24, home: 21 }), 'lost');
  assert.equal(picks.resultOf(spread, { away: 21, home: 17 }), 'lost');
  assert.equal(picks.resultOf(spread, { away: 24, home: 17 }), 'won');
  assert.equal(picks.resultOf(over, null), null);
  assert.equal(picks.testedText('total', data.backtests), 'In testing, this kind of pick went 103–138 (42.7%). It needs 52.4% to break even.');
  assert.equal(picks.testedText('ml', data.backtests), 'In testing, this kind of pick went 239–269 (47.0%).');
  assert.equal(picks.testedText('total', []), '');
});

test('kickoff times: Pacific time with date and zone (PST in winter, PDT in summer)', () => {
  const render = require('../src/render.js');
  assert.equal(render.kickoffText('2026-11-29T21:25:00Z'), 'Sun, Nov 29 · 1:25 PM PST');
  assert.equal(render.kickoffText('2026-11-27T20:00:00Z'), 'Fri, Nov 27 · 12:00 PM PST');
  assert.equal(render.kickoffText('2026-07-04T20:00:00Z'), 'Sat, Jul 4 · 1:00 PM PDT');
  assert.equal(render.kickoffText('2026-12-04T01:15:00Z'), 'Thu, Dec 3 · 5:15 PM PST', 'Pacific date, not UTC date');
  assert.equal(render.kickoffText('not a date'), '');
  assert.equal(render.kickoffDay('2026-12-04T01:15:00Z'), 'Thursday, December 3');
});

test('one pick per card: sportsbook way', () => {
  const g = game('2026_12_DEN_PIT', '2026-11-27T20:00:00Z', L({}));
  assert.equal(picks.bookText({ g, market: 'total', side: 'OVER' }), 'Over 37.5');
  assert.equal(picks.bookText({ g, market: 'total', side: 'UNDER' }), 'Under 37.5');
  assert.equal(picks.bookText({ g, market: 'spread', side: 'HOME' }), 'PIT +4.5');
  assert.equal(picks.bookText({ g, market: 'spread', side: 'AWAY' }), 'DEN −4.5');
  assert.equal(picks.bookText({ g, market: 'ml', side: 'HOME' }), 'PIT moneyline +170');
});

test('chanceOf: the pick side\'s no-vig chance from both prices on the game', () => {
  const g = game('2026_12_DEN_PIT', '2026-11-27T20:00:00Z', L({}));
  const be = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100));
  const den = picks.chanceOf({ g, market: 'ml', slipMarket: 'moneyline', side: 'AWAY' });
  assert.equal(den.approx, false);
  assert.ok(Math.abs(den.p - be(-205) / (be(-205) + be(170))) < 1e-12);
  assert.equal(picks.chanceOf({ g, market: 'total', slipMarket: 'total', side: 'UNDER' }).p, 0.5);
  const oneSided = picks.chanceOf({ g: Object.assign({}, g, { homeML: null }), market: 'ml', slipMarket: 'moneyline', side: 'AWAY' });
  assert.equal(oneSided.approx, true);
  assert.equal(picks.chanceOf({ g: Object.assign({}, g, { awayML: null }), market: 'ml', slipMarket: 'moneyline', side: 'AWAY' }), null);
});

test('news: v2 fields cleaned, v2/v1 card choice, big first, filter by game teams', () => {
  const v2 = news.clean({ headline: 'Steelers start backup QB', who: ' Mason Rudolph ', what: ['Starter hurt his ankle.', '', 5, ' Backup starts. '], slip_impact: ['Steelers score less.'],
    importance: 'BIG', category: 'qb', teams: [{ code: 'PIT', effect: 'starts backup QB' }] }, 'a');
  assert.equal(v2.who, 'Mason Rudolph');
  assert.deepEqual(v2.what, ['Starter hurt his ankle.', 'Backup starts.']);
  assert.equal(v2.importance, 'big');
  assert.equal(news.isV2(v2), true);
  const v1 = news.clean({ headline: 'Old style', summary: 'A paragraph.', importance: 'huge', teams: [{ code: 'KC' }] }, 'b');
  assert.equal(v1.importance, '');
  assert.equal(news.isV2(v1), false);
  assert.ok(news.clean({ who: 'Someone' }), 'a story with only v2 fields is kept');
  const med = news.clean({ headline: 'Medium', importance: 'medium', rank: 1, teams: [{ code: 'DEN' }] }, 'c');
  assert.deepEqual(news.sortStories([v1, med, v2]).map((s) => s.id), ['a', 'c', 'b'], 'big first, then rank');
  assert.deepEqual(news.forGame([v1, med, v2], 'DEN', 'PIT').map((s) => s.id), ['a', 'c']);
  assert.deepEqual(news.forGame([v1, med, v2], 'NO', 'CIN'), []);
  assert.equal(news.MAX_SHOWN, 8);
});

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const { FILE_URL } = require('./fixture-app.js'); // frozen data, see fixture-app.js

test('browser 390px: Our Picks cards look like Games cards (one question row, OUR PICK tile, + adds to slip); details only in Show me more; News v2 card is bullets', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await context.clock.setFixedTime(new Date('2026-11-27T12:00:00Z')); // T28: the fixture's day (Fri Nov 27), before DEN @ PIT kicks off
    await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await context.addInitScript(() => {
      localStorage.setItem('bl-age-ok', 'yes');
      window.__xss = 0;
      const t = (min) => new Date(Date.now() - min * 60000).toISOString();
      const db = { collection: (name) => ({ onSnapshot: (next) => {
        setTimeout(() => {
          // A v2 story about the first pick's away team (read from the page, so this works whichever week it is), plus an old-style story for a team with no pick.
          const box = document.querySelector('.pick-news-list');
          const code = box ? box.getAttribute('data-away') : 'PIT';
          const docs = name !== 'news' ? [] : [
            { id: 'v2', exists: true, data: () => ({ headline: 'Big QB news <img src=x onerror="window.__xss=1">', who: 'Their starting QB', what: ['He hurt his ankle.', 'The backup starts.'],
              slip_impact: ['This team may score less.', 'Unders get more interesting.'], importance: 'big', category: 'qb', rank: 2, summary: 'SHOULD NOT SHOW',
              published_at: t(60), updated_at: t(5), source: 'Sample Wire', source_url: 'https://example.org/qb', teams: [{ code, effect: 'starts backup QB' }] }) },
            { id: 'v1', exists: true, data: () => ({ headline: 'Old-style story', summary: 'A plain paragraph.', category: 'injury', rank: 1, published_at: t(30), teams: [{ code: 'ZZ' }] }) },
          ];
          next({ docs });
        }, 50);
        return () => {};
      } }) };
      window.claude = { use: () => new Promise((res) => setTimeout(() => res(db), 100)) };
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(FILE_URL);

    assert.ok(await page.locator('#screen-picks').isVisible(), 'Learn opens on Our Picks');
    assert.equal(await page.locator('.seg[data-tab="picks"]').getAttribute('aria-current'), 'page');
    const body = page.locator('#picks-body');
    assert.equal((await body.locator('.learn').first().innerText()).trim(), '\u{1F9E0} Practice picks. Not proven yet — learn with them, don\'t bet with them.');
    assert.equal(await body.locator('.picks-honest').count(), 1, 'honest box once, at the top');
    const n = await page.locator('.pick-card').count();
    assert.ok(n >= 1 && n <= 5, 'shows 1–5 picks: ' + n);
    const Q = { ml: /^Who wins\?/, spread: /^(Win by \d+\+\?|Who wins\?)/, total: /^Total points: more or less than \d+(\.\d)?\?/ };
    for (let i = 0; i < n; i++) {
      const card = page.locator('.pick-card').nth(i);
      // Same header as the Games card: team-colour edge + badges, nicknames and kickoff.
      assert.equal(await card.locator(':scope > .team-edge').count(), 1);
      const title = card.locator(':scope > h2.game-title');
      assert.equal(await title.count(), 1);
      assert.match(await title.innerText(), /@[\s\S]*· \w{3}, \w{3} \d{1,2} · \d{1,2}:\d{2} [AP]M P[SD]T/);
      assert.equal(await title.locator('.tbadge').count() >= 2, true);
      // Exactly one question row, for this pick's market, with two tiles; the picked side is the OUR PICK tile.
      const market = await card.getAttribute('data-pick-market');
      const rows = card.locator(':scope > .plain-row');
      assert.equal(await rows.count(), 1, 'one question row');
      assert.match((await rows.locator('.q-label').innerText()).trim(), Q[market]);
      assert.equal(await rows.locator('.q-sides > .side-add').count(), 2, 'two tiles');
      assert.equal(await rows.locator('.slip-add.side-add.is-pick').count(), 1, 'one OUR PICK tile');
      assert.equal(await rows.locator('.slip-add.side-add.is-pick .pick-tag').innerText(), 'OUR PICK');
      assert.equal(await rows.locator('.side-plus').count(), 2, '+ on both tiles');
      // Short grade line under the row, tappable term.
      const grade = card.locator(':scope > .pick-grade');
      assert.equal(await grade.count(), 1);
      assert.match((await grade.innerText()).trim(), /^Grade [BC]$/);
      assert.equal(await grade.locator('.term[data-term="model-lean"]').count(), 1);
      // Nothing wordy on the card itself: it all sits inside Show me more.
      const outside = await card.evaluate((e) => Array.from(e.children).filter((c) => !c.matches('.more, .more-btn, [id^="more-"]') && !c.querySelector('.more')).map((c) => c.innerText).join('\n'));
      assert.doesNotMatch(outside, /Our practice pick|Chance it hits|Edge: not proven|In testing|What the market thinks|News|We (expect|think)|model lean/i);
      for (const sel of ['.pick-chance', '.pick-edge', '.pick-reason', '.tested', '.pick-news', '.learn']) {
        const all = await card.locator(sel).count();
        if (all) assert.equal(await card.locator('.more ' + sel).count(), all, sel + ' only inside Show me more');
      }
    }

    const first = page.locator('.pick-card').first();
    assert.doesNotMatch(P.withoutNames(await first.innerText(), QB_NAMES, /lock/i), /lock|bet this|guarantee/i); // W2l: real QB names ok
    // Picked side matches the model's lean in the data.
    const pickSide = await first.locator('.side-add.is-pick').getAttribute('data-slip-side');
    assert.match(await first.locator('.side-add.is-pick').getAttribute('aria-label'), /^Our practice pick\. Add .+ to slip$/);
    assert.ok(['HOME', 'AWAY', 'OVER', 'UNDER'].includes(pickSide));

    await first.locator('.more-btn').click();
    const more = first.locator('.more');
    const moreText = await more.innerText();
    assert.match(moreText, /^Sportsbook way: (Over|Under) \d|^Sportsbook way: [A-Z]{2,3} /);
    assert.match(moreText, /Chance it hits: (High|Medium|Low) — about \d+ in \d+/);
    // The Edge line and its note are hidden (Nebula, 2026-11-29).
    assert.doesNotMatch(moreText, /Edge|A likely winner can still be a bad price/);
    assert.equal(await body.locator('.pick-edge, .pick-conf-note').count(), 0);
    assert.equal(await more.locator('.pick-reason').count(), 1);
    assert.ok((await more.locator('.pick-reason').innerText()).split(/\s+/).length <= 12);
    assert.match(moreText, /The betting market gives this about \d+% \(from the [−+]\d+ price\)\./);
    assert.match(moreText, /Chance it hits: \d+\.\d%, from the market's price with the sportsbook's cut taken out/);
    assert.match(moreText, /News for this game/);
    assert.doesNotMatch(moreText, /Our (practice )?pick|Grade [A-F]|P[SD]T/);
    assert.doesNotMatch(await body.innerText(), /chance to win/i);

    // News arrives: the first pick shows the v2 story in compact form inside Show me more; the ZZ story shows on no pick.
    await first.locator('.more .news-compact').waitFor();
    assert.match(await first.locator('.news-compact').innerText(), /Big QB news <img[\s\S]*This team may score less\./);
    assert.equal(await body.locator('.pick-news-line').count(), 0, 'no news lines on the card itself');
    assert.equal(await body.locator('img').count(), 0);
    assert.doesNotMatch(await body.innerText(), /Old-style story/);
    if (n > 1) assert.ok(await body.locator('.pick-nonews, .news-compact').count() >= n);

    // 44px tap targets on every tile and the Show me more button.
    for (const b of await body.locator('.side-add, .more-btn').all()) {
      if (!(await b.isVisible())) continue;
      const box = await b.boundingBox();
      assert.ok(box.height >= 44, 'tap target height ' + box.height);
    }

    // + on the OUR PICK tile uses the same practice slip, and turns solid lime like on Games.
    const add = first.locator('.slip-add.side-add.is-pick');
    const outline = await add.evaluate((e) => getComputedStyle(e).backgroundColor);
    await add.click();
    assert.match(await page.textContent('#slip-pill'), /Slip · 1/);
    assert.match(await add.getAttribute('class'), /is-in/);
    assert.equal(await add.evaluate((e) => getComputedStyle(e).backgroundColor), 'rgb(163, 255, 18)');
    assert.notEqual(outline, 'rgb(163, 255, 18)', 'outline only before it is in the slip');
    await page.click('#slip-pill');
    assert.equal(await page.locator('#sheet .slip-legs .leg').count(), 1);
    await page.click('#sheet-close');
    // The other tile is a + for the same game and market, other side (the slip's own rules decide, same as Games).
    const other = first.locator('.slip-add.side-add:not(.is-pick)');
    assert.equal(await other.getAttribute('data-slip-game'), await add.getAttribute('data-slip-game'));
    assert.equal(await other.getAttribute('data-slip-market'), await add.getAttribute('data-slip-market'));
    assert.notEqual(await other.getAttribute('data-slip-side'), pickSide);
    assert.doesNotMatch(await other.getAttribute('class'), /is-in/);

    // News tab: the v2 card is bullets with a "What it means for your slip" learning box; no summary paragraph. Old stories keep the old card.
    await page.click('.seg[data-tab="news"]');
    const v2 = page.locator('.news-card.news-v2');
    assert.equal(await v2.count(), 1);
    // Collapsed: headline + one "So what?" line (+ team codes) only.
    const collapsed = await v2.innerText();
    assert.match(collapsed, /Big QB news/);
    assert.match(collapsed, /So what\? This team may score less\./);
    assert.doesNotMatch(collapsed, /Who|What happened|Unders get more interesting|Sample Wire|BIG/);
    await v2.locator('.more-btn').click();
    const v2text = await v2.innerText();
    assert.match(v2text, /BIG/);
    assert.match(v2text, /Who\s*Their starting QB/);
    assert.match(v2text, /What happened/);
    assert.equal(await v2.locator('.news-bullets li').count(), 4);
    assert.match(await v2.locator('.learn').innerText(), /What it means for your slip[\s\S]*Unders get more interesting\./);
    assert.match(v2text, /· starts backup QB/);
    assert.match(v2text, /Sample Wire · 1 hr ago/);
    assert.equal(await v2.locator('.news-sum').count(), 0);
    assert.doesNotMatch(v2text, /SHOULD NOT SHOW/);
    assert.equal(await page.locator('.news-card').first().getAttribute('class'), 'card news-card news-v2', 'big story first even with a lower rank');
    assert.equal(await page.locator('.news-card:not(.news-v2) .news-sum').count(), 1);

    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390));
    assert.equal(await page.evaluate(() => window.__xss), 0);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
