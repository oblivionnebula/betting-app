// Learn > Start here > Betting 101: the lessons, as plain data (docs/specs/improvements-12.md, E1).
// Nebula's decision (2026-11-28): nine short lessons, NO quizzes. Each lesson = a short plain-words
// explanation (explain[]), one example with made-up prices on $100 bets (example), and a one-line rule.
// Readable in about 2 minutes. `video` = the lesson's 1-minute video (Nebula approved 2026-11-28), shown after the rule;
// files live in app/videos/ next to index.html (relative paths only, never base64). null = no video yet.
// After the nine, an "Expected value" lesson (spec E3) in the same format, plus `tool: 'ev'` = the EV calculator.
// No HTML in here. Two small marks are turned into the app's look by lesson-view.js:
//   [[key|words]] -> an underlined glossary word (key = a glossary.js entry), [[key]] uses the entry's own name.
//   Odds, $ amounts and % are shown in the number font automatically.
// Every price is made up (Team A / Team B, Book A / B / C). Education only: no lesson tells anyone what to bet.
// Video scripts for these lessons: docs/video-scripts/betting101.md.
//
// Math used below (checked by hand; same formulas as app/src/odds.js):
//   Profit on $100, minus odds:  100 × 100 ÷ |odds|      Profit on $100, plus odds: odds
//   Break-even, minus odds:      |odds| ÷ (|odds| + 100)  Break-even, plus odds:     100 ÷ (odds + 100)
//   Decimal odds (for parlays):  minus: 1 + 100 ÷ |odds|  plus: 1 + odds ÷ 100
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.BL = root.BL || {}; root.BL.lessons = factory(); }
})(this, function () {
  'use strict';

  var LESSONS = [
    // 1 ---------------------------------------------------------------------------------------
    // −110: profit 100 × 100 ÷ 110 = 90.91 on $100; risk 110 to win 100; BE 110 ÷ 210 = 52.38% → 52.4%
    // +120: BE 100 ÷ 220 = 45.45% → 45.5%
    // −200: BE 200 ÷ 300 = 66.67% → 66.7%
    // +250: BE 100 ÷ 350 = 28.57% → 28.6%
    {
      id: 'american-odds',
      title: 'Reading American odds',
      minutes: 2,
      explain: [
        'American [[odds|odds]] are the price of a bet. They tell you how much you risk and how much you can win.',
        '[[minus-odds|Minus odds]], like −110, show how much you risk to win $100. −110 means risk $110 to win $100.',
        '[[plus-odds|Plus odds]], like +120, show what a $100 bet wins. +120 means risk $100 to win $120.',
        'If the bet wins, you get your [[stake|stake]] back plus the profit. If it loses, the stake is gone.',
        'Every price has a [[break-even|break-even]] %: how often bets like it must win just to come out even.'
      ],
      example: {
        title: 'Four made-up prices, all on a $100 basis',
        lines: [
          '−110: risk $110 to win $100. Break-even 52.4%.',
          '+120: risk $100 to win $120. Break-even 45.5%.',
          '−200: risk $200 to win $100. Break-even 66.7%.',
          '+250: risk $100 to win $250. Break-even 28.6%.'
        ]
      },
      rule: 'Minus = what you risk to win $100. Plus = what $100 wins.',
      video: { src: 'videos/lesson-1.mp4', poster: 'videos/lesson-1.jpg', seconds: 54.0 }
    },

    // 2 ---------------------------------------------------------------------------------------
    // Team A −180: profit 100 × 100 ÷ 180 = 55.56; BE 180 ÷ 280 = 64.29% → 64.3%
    // Team B +155: profit 155;                    BE 100 ÷ 255 = 39.22% → 39.2%
    // 64.29% + 39.22% = 103.51% → the extra 3.5% is the book's cut (lesson 6)
    {
      id: 'moneyline',
      title: 'Moneyline, favorites and underdogs',
      minutes: 2,
      explain: [
        'A [[moneyline|moneyline]] bet is the simplest bet there is: pick who wins the game. The score doesn\'t matter.',
        'The team with [[minus-odds|minus odds]] is the favorite: the market thinks it wins more often, so it pays less.',
        'The team with [[plus-odds|plus odds]] is the underdog: it wins less often, so it pays more.',
        'Favorite doesn\'t mean safe, and it doesn\'t mean a better bet. A favorite can lose, and its price already charges you for being likely to win.'
      ],
      example: {
        title: 'Team A −180 vs Team B +155 (made-up prices)',
        lines: [
          '$100 on Team A (favorite) at −180: wins $55.56. Break-even 64.3%.',
          '$100 on Team B (underdog) at +155: wins $155. Break-even 39.2%.',
          'Team A has to win almost 2 games in 3 just for that bet to break even.',
          'Add the two break-evens: 64.3% + 39.2% = 103.5%, not 100%. That extra is the book\'s cut (lesson 6).'
        ]
      },
      rule: 'Favorite = more likely to win, not a better bet.',
      video: { src: 'videos/lesson-2.mp4', poster: 'videos/lesson-2.jpg', seconds: 54.2 }
    },

    // 3 ---------------------------------------------------------------------------------------
    // Final score Team A 24, Team B 21 → Team A wins by 3; combined points 24 + 21 = 45
    // Team B +3.5: 21 + 3.5 = 24.5 > 24 → wins.  Team A −3.5: 24 − 3.5 = 20.5 < 21 → loses.
    // Over 44.5: 45 > 44.5 → wins.  Under 44.5 → loses.  Total of exactly 45 → push (stake back).
    // $100 at −110 → profit 100 × 100 ÷ 110 = 90.91
    {
      id: 'spreads-totals',
      title: 'Spreads and totals',
      minutes: 2,
      explain: [
        'A [[spread|spread]] is a head start in points. The underdog gets points added; the favorite has points taken away.',
        'Team B +3.5 means: add 3.5 to Team B\'s score. Team B can lose by 3 and the bet still wins.',
        'A [[total|total]] (also called [[over-under|over/under]]) is about both teams\' points added together, compared with a [[line|line]] like 44.5.',
        'Lines ending in .5 can\'t tie. On a whole-number line, landing exactly on it is a [[push|push]]: you get your stake back.'
      ],
      example: {
        title: 'Final score: Team A 24, Team B 21 (made-up game, every price −110)',
        lines: [
          'Team B +3.5: 21 + 3.5 = 24.5, more than 24. Wins: $100 bet profits $90.91.',
          'Team A −3.5: 24 − 3.5 = 20.5, less than 21. Loses: −$100.',
          'Over 44.5: 24 + 21 = 45 points, more than 44.5. Wins: $100 bet profits $90.91.',
          'Over 45 (whole number): exactly 45. Push: your $100 comes back.'
        ]
      },
      rule: 'Spread = who wins after the head start. Total = both scores added up.',
      video: { src: 'videos/lesson-3.mp4', poster: 'videos/lesson-3.jpg', seconds: 57.5 }
    },

    // 4 ---------------------------------------------------------------------------------------
    // Over 62.5 at −115: profit 100 × 100 ÷ 115 = 86.96; BE 115 ÷ 215 = 53.49% → 53.5%
    // Under 62.5 at −105: profit 100 × 100 ÷ 105 = 95.24; BE 105 ÷ 205 = 51.22% → 51.2%
    // Anytime touchdown +180: profit 180; BE 100 ÷ 280 = 35.71% → 35.7%
    // Hit rate 4 of 5 = 80%
    {
      id: 'props',
      title: 'Props',
      minutes: 2,
      explain: [
        'A [[prop|prop]] is a bet on one detail inside a game instead of the final score.',
        'Player props are the most common: a player\'s [[receiving-yards|receiving yards]], [[receptions|catches]], or whether they score a touchdown.',
        'Most props have a line and you pick Over or Under. Some are yes-or-no, like [[anytime-td|anytime touchdown]].',
        'A [[hit-rate|hit rate]] like "4 of the last 5" sounds strong, but 5 games is a tiny sample. One injury or a new role can change everything.'
      ],
      example: {
        title: 'One made-up receiver, three made-up props',
        lines: [
          'Receiving yards Over 62.5 at −115: $100 wins $86.96. Break-even 53.5%.',
          'Receiving yards Under 62.5 at −105: $100 wins $95.24. Break-even 51.2%.',
          'Anytime touchdown, Yes at +180: $100 wins $180. Break-even 35.7%.',
          'He went over 62.5 in 4 of his last 5 games (80%). Promising, but 5 games proves very little.'
        ]
      },
      rule: 'A prop is a bet on one detail; a short streak is not proof.',
      video: { src: 'videos/lesson-4.mp4', poster: 'videos/lesson-4.jpg', seconds: 54.7 }
    },

    // 5 ---------------------------------------------------------------------------------------
    // −110 as decimal = 1 + 100 ÷ 110 = 1.90909
    // 2 legs: 1.90909² = 3.64463 → $100 profits $264.46 (+264); break-even 1 ÷ 3.64463 = 27.44% → 27.4%
    // 4 legs: 1.90909⁴ = 13.28331 → $100 profits $1,228.33 (+1228); break-even 1 ÷ 13.28331 = 7.53% → 7.5%
    // If every leg is truly 50/50 (made-up assumption): chance all win = 0.5ⁿ
    //   1 leg:  0.5 × 90.91 − 0.5 × 100       = 45.45 − 50.00 = −4.55 per $100
    //   2 legs: 0.25 × 264.46 − 0.75 × 100    = 66.12 − 75.00 = −8.88 per $100
    //   4 legs: 0.0625 × 1228.33 − 0.9375 × 100 = 76.77 − 93.75 = −16.98 per $100
    {
      id: 'parlays',
      title: 'Parlays',
      minutes: 2,
      explain: [
        'A [[parlay|parlay]] joins several bets, called [[leg|legs]], into one ticket. Every leg must win, or the whole ticket loses.',
        'The payout is big because winning every leg is hard. Each leg you add makes it harder still.',
        'The book\'s cut ([[juice|the vig]]) is inside every leg, and a parlay stacks those cuts on top of each other. More legs = a bigger edge for the book.',
        'Legs from the same game can be connected ([[correlation|correlation]]), so the simple math doesn\'t always apply.'
      ],
      example: {
        title: 'Made-up legs at −110, $100 on each ticket. Say every leg is a true 50/50 coin flip.',
        lines: [
          '1 leg: wins $90.91. Chance it wins: 50%. Average result: −$4.55 per $100.',
          '2 legs: wins $264.46. Chance both win: 25%. Average: −$8.88 per $100.',
          '4 legs: wins $1,228.33. Chance all win: 6.25%. Average: −$16.98 per $100.',
          'The payout grows, but the book\'s edge grows faster: about 4.5% → 8.9% → 17%.'
        ]
      },
      rule: 'Every leg must win, and every leg adds to the book\'s edge.',
      video: { src: 'videos/lesson-5.mp4', poster: 'videos/lesson-5.jpg', seconds: 59.8 }
    },

    // 6 ---------------------------------------------------------------------------------------
    // −110 / −110: 110 ÷ 210 = 52.38% each; 52.38 + 52.38 = 104.76% → 4.8% over 100%
    // Fair (no-vig) chances: 52.38 ÷ 104.76 = 50% each
    // −180 / +155: 64.29% + 39.22% = 103.51% → 3.5% over; fair 64.29 ÷ 103.51 = 62.1%, 39.22 ÷ 103.51 = 37.9%
    // 100 bets at −110, $100 each, win 50: 50 × 90.91 = $4,545.45 won; 50 × 100 = $5,000 lost → down $454.55
    {
      id: 'implied-vig',
      title: 'Implied probability and the vig',
      minutes: 2,
      explain: [
        'Implied probability is the [[break-even|break-even]] % hidden inside a price: how often the bet must win to come out even.',
        'Minus odds: |odds| ÷ (|odds| + 100). Plus odds: 100 ÷ (odds + 100).',
        'Add up both sides of a bet and you get more than 100%. That extra is the [[juice|vig]]: the sportsbook\'s cut, built into the prices.',
        'The vig is why winning half your bets still loses money.'
      ],
      example: {
        title: 'A made-up coin-flip game at −110 on both sides',
        lines: [
          'Each side: 110 ÷ (110 + 100) = 52.4%. Together: 104.8%, so about 4.8% is the book\'s cut.',
          'Win exactly 50 of 100 bets at $100 each: +$4,545.45 − $5,000 = down $454.55.',
          'Lesson 2\'s prices (−180 / +155): 64.3% + 39.2% = 103.5%. Take out the cut and it\'s about 62.1% / 37.9%.'
        ]
      },
      rule: 'Both sides add up to more than 100%. The extra is the vig, and you pay it.',
      video: { src: 'videos/lesson-6.mp4', poster: 'videos/lesson-6.jpg', seconds: 58.3 }
    },

    // 7 ---------------------------------------------------------------------------------------
    // $5,000 × 2% = $100 per unit (glossary: 1 unit is often 1–2% of bankroll)
    // Flat: 4 losses in a row × $100 = −$400 = 4 units = 8% of $5,000
    // Chasing (double after each loss): 100 + 200 + 400 + 800 = −$1,500 = 30% of $5,000; next bet would be $1,600
    {
      id: 'bankroll',
      title: 'Bankroll basics',
      minutes: 2,
      explain: [
        'Your [[bankroll|bankroll]] is money set aside for betting that you can truly afford to lose. Rent and bills are never part of it.',
        'A [[unit|unit]] is your standard bet size, a small slice of the bankroll, often 1–2%. Bet the same flat amount every time.',
        'Losing streaks are normal, even for good bettors. Never chase losses by betting bigger to win it back.',
        'Set a limit before you start. If betting stops being fun, stop and talk to someone: 1-800-GAMBLER is free and confidential.'
      ],
      example: {
        title: 'Made-up $5,000 bankroll, 1 unit = 2% = $100',
        lines: [
          'Flat bettor, 4 losses in a row: 4 × $100 = down $400 (4 units, 8% of the bankroll).',
          'Chaser who doubles after every loss: $100 + $200 + $400 + $800 = down $1,500 (30%).',
          'Same bad luck, almost 4× the damage, and the next "make it back" bet would be $1,600.',
          'Your unit can be much smaller than $100. $100 just keeps the math easy.'
        ]
      },
      rule: 'Bet a flat, small amount you can afford to lose, and never chase.',
      video: { src: 'videos/lesson-7.mp4', poster: 'videos/lesson-7.jpg', seconds: 57.6 }
    },

    // 8 ---------------------------------------------------------------------------------------
    // −115: profit 86.96, BE 53.49% → 53.5% | −110: profit 90.91, BE 52.38% → 52.4% | −105: profit 95.24, BE 51.22% → 51.2%
    // 100 bets, $100 each, win 52 / lose 48 (made-up):
    //   at −115: 52 × 86.96 = 4,521.74 − 4,800 = −$278.26
    //   at −105: 52 × 95.24 = 4,952.38 − 4,800 = +$152.38
    {
      id: 'line-shopping',
      title: 'Line shopping',
      minutes: 2,
      explain: [
        'Different [[sportsbook|sportsbooks]] often offer the same bet at slightly different prices or [[line|lines]].',
        'Line shopping means checking a few and taking the best one. Same bet, cheaper price.',
        'A better price lowers your [[break-even|break-even]] %, so you need to win less often to come out ahead.',
        'Half a point matters too. If Team B loses by exactly 3, Team B +3.5 wins, but Team B +3 only [[push|pushes]].'
      ],
      example: {
        title: 'The same made-up Over 44.5 at three made-up books',
        lines: [
          'Book A −115: $100 wins $86.96. Break-even 53.5%.',
          'Book B −110: $100 wins $90.91. Break-even 52.4%.',
          'Book C −105: $100 wins $95.24. Break-even 51.2%.',
          'Win 52 of 100 bets ($100 each): at Book A you\'re down $278.26; at Book C you\'re up $152.38.'
        ]
      },
      rule: 'Same bet, different price: the better price lowers the bar you need to clear.',
      video: { src: 'videos/lesson-8.mp4', poster: 'videos/lesson-8.jpg', seconds: 56.1 }
    },

    // 9 ---------------------------------------------------------------------------------------
    // Team B +155: BE 100 ÷ 255 = 39.22% → 39.2%
    // Your made-up estimate 42%: gap 42 − 39.2 = 2.8 points
    // Average result per $100 = chance × 155 − (1 − chance) × 100
    //   at 42%: 0.42 × 155 − 0.58 × 100 = 65.10 − 58.00 = +$7.10
    //   at 39%: 0.39 × 155 − 0.61 × 100 = 60.45 − 61.00 = −$0.55
    //   at 45%: 0.45 × 155 − 0.55 × 100 = 69.75 − 55.00 = +$14.75
    {
      id: 'handicapping',
      title: 'Handicapping basics',
      minutes: 2,
      explain: [
        'Handicapping means making your own estimate of how likely something is, then comparing it with the price.',
        'Write your estimate first, before you look at the odds, so the price doesn\'t sway you.',
        'Turn the price into its [[break-even|break-even]] %. Only a clear gap between your estimate and that % is an [[edge|edge]].',
        'Your estimate is a guess, like a weather [[projection|forecast]]. Say how unsure you are and what would change your mind. One win or loss proves nothing.'
      ],
      example: {
        title: 'Made-up game: Team B +155, and a made-up estimate',
        lines: [
          'Your estimate, written first: Team B wins 42% of the time.',
          'The price: +155 needs 39.2% to break even. Gap: 2.8 points.',
          'At 42%, the average result is about +$7.10 per $100 bet.',
          'Off by 3 points? At 39% it\'s −$0.55; at 45% it\'s +$14.75. A small gap can vanish fast.'
        ]
      },
      rule: 'Estimate first, compare with break-even second, and remember your estimate can be wrong.',
      video: { src: 'videos/lesson-9.mp4', poster: 'videos/lesson-9.jpg', seconds: 59.9 }
    },

    // Expected value (spec E3) ---------------------------------------------------------------
    // Listed after the nine Betting 101 lessons. `tool: 'ev'` adds the EV calculator + simulator (ev.js) below the example.
    // −110 on $100: profit 90.91; BE 52.38% → 52.4%. Made-up estimate 55%: gap 55 − 52.4 = 2.6 points
    // EV = 0.55 × 90.91 − 0.45 × 100 = 50.00 − 45.00 = +$5.00 per bet → about +$500 per 100 bets
    //   at 52%: 0.52 × 90.91 − 0.48 × 100 = 47.27 − 48.00 = −$0.73
    //   at 58%: 0.58 × 90.91 − 0.42 × 100 = 52.73 − 42.00 = +$10.73
    {
      id: 'expected-value',
      title: 'Expected value',
      minutes: 3,
      explain: [
        '[[ev|Expected value]] (EV) is the average result of a bet if you could make it again and again. It starts from your own estimate of how often the bet wins.',
        'Compare your estimate with the price\'s [[break-even|break-even]] %. Above break-even is +EV: over many bets like it, you\'d expect to come out ahead. Below is −EV: you\'d expect to lose.',
        'EV per bet = chance it wins × profit − chance it loses × [[stake|stake]].',
        'A winning bet can be a bad decision, and a losing bet can be a good one. A −EV bet still wins sometimes; a +EV bet still loses often.',
        'That\'s why one result proves nothing. Only many bets show whether your estimates were any good, and your estimate is a guess that can be wrong.'
      ],
      example: {
        title: 'A made-up bet at −110, $100 stake, and a made-up estimate of 55%',
        lines: [
          '−110 needs 52.4% to break even. The 55% guess is 2.6 points above it.',
          'EV: 0.55 × $90.91 − 0.45 × $100 = $50.00 − $45.00 = about +$5.00 per bet.',
          'Over 100 bets like it, that averages about +$500. Any single bet still either wins $90.91 or loses $100.',
          'Off by 3 points? At 52% the EV is −$0.73; at 58% it\'s +$10.73.'
        ]
      },
      rule: 'Judge a bet by its price and your estimate, not by one result.',
      tool: 'ev',
      video: null
    }
  ];

  // All nine Betting 101 lessons are written. Lesson 10 (decimal and fractional odds) waits on Nebula (Q2),
  // so it isn't listed.
  var COMING_SOON = [];

  return { LESSONS: LESSONS, COMING_SOON: COMING_SOON };
});
