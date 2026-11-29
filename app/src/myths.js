// Learn > Start here > Mythbusters (spec E4, docs/specs/improvements-12.md #11): seven common betting myths, as plain data.
// Each card: a statement, True / False buttons, then the verdict ('False' or 'Not quite') and 2–3 short bullets
// (Nebula 2026-11-28: bullet points, not paragraphs). Same marks as lessons.js: [[key|words]] = an underlined glossary word.
// Numbers are either plain price math, a labeled made-up example ("Say…"), or our own backtest results copied
// exactly from DECISIONS.md (dates noted below). No other statistics. Education only: no myth tells anyone what to bet.
//
// Math used below (same formulas as app/src/odds.js):
//   −200: break-even 200 ÷ 300 = 66.7%.  −110: break-even 110 ÷ 210 = 52.4%.
//   6–4 at −200 on $100 to win: +6 × $100 − 4 × $200 = +$600 − $800 = −$200.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.BL = root.BL || {}; root.BL.myths = factory(); }
})(this, function () {
  'use strict';

  var MYTHS = [
    {
      id: 'favorites-safer',
      statement: 'Favorites are safer bets.',
      verdict: 'Not quite',
      bullets: [
        'A favorite wins more often, but you pay for that. Say Team A is −200: you risk $200 to win $100, so it must win 66.7% just to [[break-even|break even]].',
        'If Team A really wins 60% of the time, it wins most games and still loses you money.',
        // DECISIONS.md 2026-11-28 model search: "moneylines are fairly priced (all buckets lose after vig)".
        'Our own test: [[moneyline|moneylines]] were fairly priced. Every price range, favorites included, lost after the [[juice|vig]].'
      ]
    },
    {
      id: 'hot-streaks',
      statement: 'Hot streaks mean a team or player will keep winning.',
      verdict: 'Not quite',
      bullets: [
        'Form can matter a little, but sportsbooks see the streak too. The [[line|line]] moves to price it in.',
        // DECISIONS.md 2026-11-27 backtest v3: "receivers whose targets just jumped went Over only 5/13 (books adjust fast)".
        'Our own small test: receivers whose targets had just jumped went Over only 5 of 13 times. Books adjust fast.',
        'Short streaks also happen by pure luck. That\'s [[variance|variance]].'
      ]
    },
    {
      id: 'public-loses',
      statement: 'The public always loses.',
      verdict: 'False',
      bullets: [
        'Popular sides win plenty of games. The sportsbook doesn\'t need them to lose: it earns the [[juice|vig]] on every bet.',
        'Say both sides are −110. Anyone, public or not, must win 52.4% to [[break-even|break even]].',
        'Betting against the crowd costs the same vig, so it isn\'t free money either.'
      ]
    },
    {
      id: 'due-to-win',
      statement: 'A team that has lost a lot is "due" to win.',
      verdict: 'False',
      bullets: [
        'Past losses don\'t change the next game. Say a coin lands tails 5 times in a row: the next flip is still 50/50.',
        'A team that loses a lot may simply be bad, and its price already says so.',
        'What matters is the chance it wins vs the [[break-even|break-even]] % of the price.'
      ]
    },
    {
      id: 'trend-proves-value',
      statement: 'A trend that has hit lately proves there\'s value.',
      verdict: 'False',
      bullets: [
        'A few games is a tiny sample. Trends show up by luck all the time.',
        // DECISIONS.md 2026-11-27 first backtest: "3 of 5" rule: 18 bets, 9–9, 50% vs ~53.5% break-even, −$113 at $100/bet.
        'Our own [[backtest|backtest]]: the "hit in 3 of the last 5" rule went 9–9 (50%) in 18 bets. It needed about 53.5%, so it lost $113 at $100 a bet.',
        'Value means your [[hit-rate|hit rate]] beats the break-even %, over many bets, not just 5.'
      ]
    },
    {
      id: 'winning-record',
      statement: 'A winning record means you\'re making money.',
      verdict: 'Not quite',
      bullets: [
        'It depends on the price. At −110 you must win 52.4% just to [[break-even|break even]].',
        // DECISIONS.md 2026-11-27 Median Gap v2: 99 bets, 50–49 (50.5%) vs 53.5% needed, −$552 at $100/bet.
        'Our own test went 50–49, a winning record. It needed 53.5%, so it lost $552 at $100 a bet.',
        'Say you bet favorites at −200 and go 6–4: +$600 − $800 = −$200.'
      ]
    },
    {
      id: 'sharps-always-right',
      statement: 'Sharp bettors are always right.',
      verdict: 'False',
      bullets: [
        '"Sharps" are pros who win over time, but they lose lots of single bets. Say a pro wins 55% at −110: that\'s still 45 losses in 100 bets.',
        'Their bets move the line ([[steam|steam]]). By the time you see it, the better price is usually gone.',
        'Beating the [[clv|closing line]] is a good sign over many bets, not a promise for one game.'
      ]
    }
  ];

  return { MYTHS: MYTHS, VERDICTS: ['False', 'Not quite'] };
});
