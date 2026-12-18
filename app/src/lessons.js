// Learn > Start here > Betting 101: the lessons, as plain data (docs/specs/improvements-12.md, E1).
// Nebula's decisions (2026-11-28): nine short lessons. Each lesson = 3–5 short plain-words bullets
// (explain[]), one example with made-up prices on $100 bets (example), and a one-line rule.
// Each lesson now also has an optional short quiz (Nebula 2026-11-28, replaces the earlier "no quizzes"):
//   quiz: [ { q, choices: [3 strings], answer: index 0–2, why: one-line bullet shown after answering } ], 2–3 questions.
//   Skippable: "Done" never requires the quiz. Questions only test facts already in that lesson; plain text, no [[marks]].
// Readable in about 2 minutes. `video` = the lesson's 1-minute video (Nebula approved 2026-11-28), shown after the rule;
// files live in app/videos/ next to index.html (relative paths only, never base64). null = no video yet.
// After the nine, an "Expected value" lesson (spec E3) in the same format, plus `tool: 'ev'` = the EV calculator.
// No HTML in here. Two small marks are turned into the app's look by lesson-view.js:
//   [[key|words]] -> an underlined glossary word (key = a glossary.js entry), [[key]] uses the entry's own name.
//   Odds, $ amounts and % are shown in the number font automatically.
// In lessons 1–20 and from 23 on, every price is made up (Team A / Team B, Book A / B / C). Education only: no lesson tells anyone what to bet.
// Lessons 21–22 (E17a) quote our own finished tests instead: real numbers from DECISIONS.md, typed in as plain text.
// They set `example.label`, which replaces the "Example — made-up prices" line above the example. Quiz numbers are still invented.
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
      video: { src: 'videos/lesson-1.mp4', poster: 'videos/lesson-1.jpg', seconds: 54.0 },
      // Quiz math: −150 = risk $150 to win $100. +200 on $100: profit $200 (with stake back = $300 total).
      //   −200 BE 66.7% vs +250 BE 28.6% (from the example above) → −200 must win more often.
      quiz: [
        { q: 'Team A is −150. What does that mean on a $100 basis?',
          choices: ['Risk $100 to win $150', 'Risk $150 to win $100', 'Risk $150 to win $150'],
          answer: 1,
          why: 'Minus odds show what you risk to win $100.' },
        { q: 'You bet $100 on Team B at +200 and it wins. What is your profit?',
          choices: ['$100', '$300', '$200'],
          answer: 2,
          why: 'Plus odds show what $100 wins: $200 profit, and your $100 stake comes back too.' },
        { q: 'Which price has to win more often just to break even?',
          choices: ['−200', '+250', 'Both need the same'],
          answer: 0,
          why: '−200 breaks even at 66.7%; +250 needs only 28.6%.' }
      ]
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
        'Favorite doesn\'t mean safe or a better bet. Favorites can lose, and the price already charges you for being likely to win.'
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
      video: { src: 'videos/lesson-2.mp4', poster: 'videos/lesson-2.jpg', seconds: 54.2 },
      // Quiz math: none beyond the example (Team A −180 = favorite, Team B +155 = underdog).
      quiz: [
        { q: 'What has to happen for a moneyline bet to win?',
          choices: ['Your team wins by more than a set number of points', 'Your team wins the game, by any score', 'Both teams score a lot of points'],
          answer: 1,
          why: 'Moneyline = pick who wins; the score doesn\'t matter.' },
        { q: 'Team A is −180 and Team B is +155. Which team is the favorite?',
          choices: ['Team B, because 155 is the bigger number', 'Neither: the odds don\'t say', 'Team A, the one with minus odds'],
          answer: 2,
          why: 'Minus odds = favorite: the market thinks it wins more often, so it pays less.' },
        { q: 'Is the favorite always the better bet?',
          choices: ['No: favorites can lose, and the price already charges you for being likely', 'Yes: it wins more often, so it\'s safe', 'Yes, as long as the odds have a minus sign'],
          answer: 0,
          why: 'Favorite = more likely to win, not a better bet.' }
      ]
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
      video: { src: 'videos/lesson-3.mp4', poster: 'videos/lesson-3.jpg', seconds: 57.5 },
      // Quiz math: Team A 20, Team B 17 → Team B +3.5: 17 + 3.5 = 20.5 > 20 → wins.
      //   Total 41.5, final 24–17: 24 + 17 = 41 < 41.5 → Under wins.
      //   Total 45, exactly 45 → push, $100 back (a win at −110 would have been +$90.91).
      quiz: [
        { q: 'Final score: Team A 20, Team B 17. You have Team B +3.5. What happens?',
          choices: ['It loses, because Team B lost the game', 'It wins: 17 + 3.5 = 20.5, more than 20', 'It\'s a push'],
          answer: 1,
          why: 'With +3.5, Team B can lose by 3 and the bet still wins.' },
        { q: 'The total is 41.5. The final score is 24 to 17. Which side wins?',
          choices: ['Over, because 24 is a lot of points', 'Push', 'Under: 24 + 17 = 41, less than 41.5'],
          answer: 2,
          why: 'A total adds both teams\' points together and compares them with the line.' },
        { q: 'The total is 45 (a whole number) and the teams score exactly 45. What happens to $100 on the Over at −110?',
          choices: ['Push: your $100 comes back', 'It wins $90.91', 'It loses $100'],
          answer: 0,
          why: 'Landing exactly on a whole-number line is a push; lines ending in .5 can\'t tie.' }
      ]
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
        'A [[hit-rate|hit rate]] like "4 of the last 5" sounds strong, but it\'s a tiny sample. An injury or new role can change everything.'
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
      video: { src: 'videos/lesson-4.mp4', poster: 'videos/lesson-4.jpg', seconds: 54.7 },
      // Quiz math: line 62.5 yards, he gets 63 → 63 > 62.5 → Over wins. 4 of 5 = 80% (tiny sample).
      quiz: [
        { q: 'What is a prop bet?',
          choices: ['A bet on the final score', 'A bet that joins several games into one ticket', 'A bet on one detail inside a game, like a player\'s yards'],
          answer: 2,
          why: 'A prop is about one detail, not who wins the game.' },
        { q: 'A made-up receiver\'s line is 62.5 receiving yards. He gets 63. Which side wins?',
          choices: ['Under', 'Over', 'Push'],
          answer: 1,
          why: '63 is more than 62.5, so the Over wins.' },
        { q: 'He went over his line in 4 of his last 5 games. What does that tell you?',
          choices: ['Very little: 5 games is a tiny sample', 'He will go over again next game', 'The Under has no chance'],
          answer: 0,
          why: 'A short streak is not proof; an injury or new role can change everything.' }
      ]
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
        'Every leg has the book\'s cut ([[juice|the vig]]) built in, and a parlay stacks those cuts. More legs = a bigger edge for the book.',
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
      video: { src: 'videos/lesson-5.mp4', poster: 'videos/lesson-5.jpg', seconds: 59.8 },
      // Quiz math: 2 true 50/50 legs: 0.5 × 0.5 = 0.25 = 25% both win (75% = chance at least one loses).
      //   Book's edge from the example: about 4.5% (1 leg) → 8.9% (2 legs) → 17% (4 legs).
      quiz: [
        { q: 'You have a 3-leg parlay. Two legs win and one loses. What happens?',
          choices: ['You get paid for the two winners', 'The whole ticket loses', 'It\'s a push and your stake comes back'],
          answer: 1,
          why: 'Every leg must win, or the whole ticket loses.' },
        { q: 'A 2-leg parlay where each leg is a true 50/50. What is the chance both win?',
          choices: ['50%, the same as one leg', '75%', '25%'],
          answer: 2,
          why: 'Both must win: 50% × 50% = 25%.' },
        { q: 'What happens to the book\'s edge as you add legs?',
          choices: ['It grows, because each leg\'s cut stacks on the others', 'It stays the same', 'It shrinks, because the payout gets bigger'],
          answer: 0,
          why: 'In the example: about 4.5% for 1 leg, 8.9% for 2, and 17% for 4.' }
      ]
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
        'Add up both sides and you get more than 100%. The extra is the [[juice|vig]]: the sportsbook\'s built-in cut.',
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
      video: { src: 'videos/lesson-6.mp4', poster: 'videos/lesson-6.jpg', seconds: 58.3 },
      // Quiz math: −150: 150 ÷ (150 + 100) = 150 ÷ 250 = 60%. Mix-ups: 40% (= +150: 100 ÷ 250), 66.7% (= 100 ÷ 150).
      //   −110 / −110: 52.4% + 52.4% = 104.8% → 4.8% extra = vig.
      //   50 of 100 at −110, $100 each: 50 × 90.91 = 4,545.45 − 50 × 100 = 5,000 → −$454.55.
      quiz: [
        { q: 'What is the implied probability (break-even %) of −150?',
          choices: ['40%', '66.7%', '60%'],
          answer: 2,
          why: 'Minus odds: 150 ÷ (150 + 100) = 60%.' },
        { q: 'Both sides of a made-up game are −110: 52.4% + 52.4% = 104.8%. What is the extra 4.8%?',
          choices: ['Your edge over the sportsbook', 'The vig: the sportsbook\'s built-in cut', 'A rounding mistake'],
          answer: 1,
          why: 'Both sides add up to more than 100%; the extra is the vig, and you pay it.' },
        { q: 'You win exactly 50 of 100 bets at −110, $100 each. Where do you end up?',
          choices: ['Down $454.55', 'Even: $0', 'Up $45.45'],
          answer: 0,
          why: 'Wins pay $90.91 but losses cost $100: $4,545.45 − $5,000 = −$454.55.' }
      ]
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
      video: { src: 'videos/lesson-7.mp4', poster: 'videos/lesson-7.jpg', seconds: 57.6 },
      // Quiz math: $2,000 × 2% = $40 per unit. Mix-ups: $200 (= 10%), $20 (= 1%).
      quiz: [
        { q: 'Which money belongs in a bankroll?',
          choices: ['Rent money, if you plan to win it back', 'Money you can truly afford to lose', 'This month\'s bill money'],
          answer: 1,
          why: 'Rent and bills are never part of a bankroll.' },
        { q: 'Made-up $2,000 bankroll, and 1 unit = 2% of it. How much is one unit?',
          choices: ['$40', '$200', '$20'],
          answer: 0,
          why: '2% of $2,000 = $40.' },
        { q: 'You lost 3 bets in a row at $100 each. What does this lesson say to do next?',
          choices: ['Double the next bet to $200 to win it back', 'Raise your unit until you\'re even', 'Keep the same flat amount, or stop. Don\'t chase.'],
          answer: 2,
          why: 'Losing streaks are normal; chasing turns the same bad luck into much bigger damage.' }
      ]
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
      video: { src: 'videos/lesson-8.mp4', poster: 'videos/lesson-8.jpg', seconds: 56.1 },
      // Quiz math (from the example): −105 → $95.24 profit, BE 51.2%; −115 → $86.96 profit, BE 53.5%.
      //   Team B loses by exactly 3: +3.5 → wins by 0.5; +3 → ties exactly → push.
      quiz: [
        { q: 'The same bet is −115 at Book A and −105 at Book B. Which price is better for you?',
          choices: ['Book B, −105', 'Book A, −115', 'It\'s the same bet, so it doesn\'t matter'],
          answer: 0,
          why: 'On $100, −105 wins $95.24; −115 wins only $86.96.' },
        { q: 'What does a better price do to your break-even %?',
          choices: ['Raises it', 'Nothing: break-even depends only on the teams', 'Lowers it, so you need to win less often'],
          answer: 2,
          why: '−115 needs 53.5% to break even; −105 needs only 51.2%.' },
        { q: 'Team B loses by exactly 3. How do Team B +3.5 and Team B +3 do?',
          choices: ['Both win', '+3.5 wins; +3 is a push', 'Both are a push'],
          answer: 1,
          why: 'Half a point matters: +3 only ties a 3-point loss, +3.5 beats it.' }
      ]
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
        'Your estimate is a guess, like a weather [[projection|forecast]]. Say how unsure you are.',
        'Note what would change your mind. One win or loss proves nothing.'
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
      video: { src: 'videos/lesson-9.mp4', poster: 'videos/lesson-9.jpg', seconds: 59.9 },
      // Quiz math: +150 → BE 100 ÷ (150 + 100) = 100 ÷ 250 = 40%. Mix-ups: 60% (= −150), 50% (coin flip).
      quiz: [
        { q: 'When should you write down your own estimate?',
          choices: ['After checking the odds', 'Before you look at the odds', 'After the game, to see if you were right'],
          answer: 1,
          why: 'Writing it first keeps the price from swaying you.' },
        { q: 'Team A is +150 (made-up). What break-even % do you compare your estimate with?',
          choices: ['60%', '50%', '40%'],
          answer: 2,
          why: 'Plus odds: 100 ÷ (150 + 100) = 40%.' },
        { q: 'Your estimate said 42%, and the bet won. What does that prove?',
          choices: ['Nothing: one win or loss proves nothing', 'Your estimate was right', 'You have a real edge'],
          answer: 0,
          why: 'Your estimate is a guess, like a forecast; only many results tell you anything.' }
      ]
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
        '[[ev|Expected value]] (EV) is a bet\'s average result if you made it again and again, based on your own win estimate.',
        'Above the price\'s [[break-even|break-even]] % is +EV: expect to come out ahead over many bets. Below is −EV: expect to lose.',
        'EV per bet = chance it wins × profit − chance it loses × [[stake|stake]].',
        'A winning bet can be a bad decision, and a losing bet can be a good one: −EV bets win sometimes, +EV bets lose often.',
        'That\'s why one result proves nothing. Only many bets show if your estimates are good, and any estimate can be wrong.'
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
      video: null,
      // Quiz math: +100 on $100 (win $100), estimate 60%: 0.60 × 100 − 0.40 × 100 = 60 − 40 = +$20 per bet.
      //   Mix-ups: +$60 (forgets the losses), −$20 (sign flipped).
      //   −110 at 50%: below BE 52.4% → −EV: 0.50 × 90.91 − 0.50 × 100 = 45.45 − 50.00 = −$4.55.
      quiz: [
        { q: 'A made-up bet at +100 ($100 wins $100). Your estimate: it wins 60% of the time. What is the EV per bet?',
          choices: ['+$60', '+$20', '−$20'],
          answer: 1,
          why: '0.60 × $100 − 0.40 × $100 = $60 − $40 = +$20.' },
        { q: 'A bet at −110 needs 52.4% to break even. Your estimate is 50%. Is it +EV or −EV?',
          choices: ['+EV, because 50% is a fair coin flip', 'It depends on whether it wins', '−EV, because 50% is below 52.4%'],
          answer: 2,
          why: 'Below break-even is −EV: over many bets like it, you\'d expect to lose (about −$4.55 per $100).' },
        { q: 'You made a +EV bet and it lost. What does that tell you?',
          choices: ['Not much: +EV bets still lose often', 'It was a bad decision', 'Your estimate must have been wrong'],
          answer: 0,
          why: 'One result proves nothing; only many bets show if your estimates are good.' }
      ]
    },
    {
      // Lesson 11 (E9). All prices made up.
      // Math: −110 BE 110÷210 = 52.38% → 52.4%. Close −130 BE 130÷230 = 56.52% → 56.5%; +110 BE 100÷210 = 47.62% → 47.6%;
      //   total 104.14% → 104.1%. No-vig Team A 56.52÷104.14 = 54.27% → 54.3%. Gap 54.27 − 52.38 = 1.89 → 1.9 points.
      //   EV if close is right: 0.5427 × 90.91 − 0.4573 × 100 = 49.34 − 45.73 = +$3.61.
      //   −140 BE 140÷240 = 58.33% → 58.3% (4.06 points worse than 54.3%).
      id: 'closing-line-value',
      title: 'Closing line value (CLV)',
      minutes: 3,
      explain: [
        'The closing line is the last price before kickoff. By then the market has the news, the injuries and the big bets.',
        '[[clv|Closing line value]] (CLV) compares the price you got with the closing price. Better than the close = you beat the close.',
        'Compare in %: your price\'s [[break-even|break-even]] vs the close\'s fair chance with the [[juice|vig]] taken out (lesson 6).',
        'CLV is evidence you got a good price, not proof the bet wins. A bet that beat the close can still lose.',
        'One bet proves nothing. Beating the close over hundreds of bets is the sharper sign, and even that doesn\'t promise wins.'
      ],
      example: {
        title: 'Made-up game: you took Team A at −110 early in the week. It closed Team A −130 / Team B +110.',
        lines: [
          'Your price, −110: break-even 110 ÷ 210 = 52.4%.',
          'The close: −130 = 56.5% and +110 = 47.6%. Together 104.1%; with the vig out, Team A is about 54.3%.',
          'Fair close 54.3% vs your 52.4%: you beat the close by about 1.9 points. If the close is right, about +$3.61 per $100.',
          'Team A still lost. Good price, losing bet: both can be true.'
        ]
      },
      rule: 'CLV grades your price, not the result. Only many bets tell you anything.',
      video: null,
      quiz: [
        { q: 'What is the closing line?',
          choices: ['The last price before the game starts', 'The first price the book posts', 'The final score'],
          answer: 0,
          why: 'The close is the last price before kickoff, after the news and big bets are in.' },
        { q: 'Made-up: Team A\'s fair closing chance is 54.3%. Which of these prices would have beaten the close?',
          choices: ['−140 (break-even 58.3%)', '−110 (break-even 52.4%)', 'Both would have'],
          answer: 1,
          why: '−110 needs only 52.4%, below the 54.3% fair close; −140 needs 58.3%, above it.' },
        { q: 'You beat the close on one bet and it lost. What does that tell you?',
          choices: ['The price was bad after all', 'CLV is useless', 'You still got a good price; one result proves little'],
          answer: 2,
          why: 'CLV grades the price, not the result; only many bets show if you beat the close for real.' }
      ]
    },
    {
      // Lesson 12 (E9). Every number invented.
      // Math: 95 + 102 + 88 = 285 ÷ 3 = 95. 58 + 71 + 49 + 66 + 61 = 305 ÷ 5 = 61.
      //   Highest of the five is 71 < 78.5 → 0 of 5 over. 8–2 = 80% of 10; 55–45 = 55% of 100.
      id: 'regression-to-mean',
      title: 'Regression to the mean',
      minutes: 2,
      explain: [
        'Regression to the mean: a hot or cold stretch tends to drift back toward a player\'s or team\'s normal level.',
        'Short stretches mix skill with luck ([[variance|variance]]). The fewer games, the bigger luck\'s share.',
        'So a huge number from a few games usually comes back down, and a slump usually comes back up.',
        'It\'s not "due": past games don\'t push the next one. The normal level just shows through as games pile up.',
        'A hot streak can push the [[line|line]] up, so you may pay for a stretch that was partly luck. A 5-game [[hit-rate|hit rate]] proves little.'
      ],
      example: {
        title: 'A made-up receiver (every number invented)',
        lines: [
          'Last 40 games: 60 yards a game. That\'s his normal level (the mean).',
          'Then 3 hot games: 95, 102, 88. Average 285 ÷ 3 = 95 yards. Tiny sample.',
          'His line jumps to 78.5. Next 5 games: 58, 71, 49, 66, 61 = 305 ÷ 5 = 61 yards.',
          'Back near 60, and 0 of 5 went over 78.5. Real drifts are messier; this one is made up.'
        ]
      },
      rule: 'Small samples swing. Over time, results drift back toward normal.',
      video: null,
      quiz: [
        { q: 'A made-up receiver averages 60 yards over 40 games, then 95 over his last 3. What is more likely next?',
          choices: ['About 95 again: he\'s hot', 'Under 30: he\'s due for a bad game', 'Closer to 60 than to 95'],
          answer: 2,
          why: '3 games is a tiny sample; results tend to drift back toward the 40-game average.' },
        { q: 'Which record tells you more about a bettor?',
          choices: ['8–2 over 10 bets', '55–45 over 100 bets', 'They tell you the same'],
          answer: 1,
          why: 'Bigger samples have less luck mixed in; 10 bets can swing a lot by chance.' },
        { q: 'A team lost 4 in a row. Does regression mean it is "due" to win?',
          choices: ['No: past games don\'t push the next one', 'Yes: it has to even out next game', 'Yes, but only at home'],
          answer: 0,
          why: 'Each game stands alone; the normal level only shows through over many games.' }
      ]
    },
    {
      // Lesson 13 (E12). All teams and prices made up.
      // Math: −110 BE 110÷210 = 52.38% → 52.4%. −130 BE 130÷230 = 56.52% → 56.5%. Gap 56.52 − 52.38 = 4.14 → 4.1 points.
      //   −2.5 → must win by 3+; −4.5 → must win by 5+. Margin 3 or 4: −2.5 wins, −4.5 loses (4 > 2.5, 4 < 4.5).
      //   Over 49.5 → 50+ points; Over 51.5 → 52+ points.
      id: 'line-movement',
      title: 'How lines move (open → close)',
      minutes: 2,
      explain: [
        'The [[opening-line|opening line]] is the first number a book posts. The [[closing-line|closing line]] is the last one before kickoff.',
        'In between, lines move as news comes out (an injury, a QB change, weather) and as bets come in.',
        'Two things can move: the [[line|line]] (the number, like −2.5 → −4.5) or the [[odds|price]] (like −110 → −130). Sometimes both.',
        'Line move = a different bet: what has to happen changes. Price move = same bet, new cost: the [[break-even|break-even]] % changes.',
        'Always read both. "Team A −4.5" without the price is only half the story.'
      ],
      example: {
        title: 'Made-up game: Team A opens −2.5 −110 and closes −4.5 −110. Plus a made-up total.',
        lines: [
          'Open: Team A −2.5 −110. Must win by 3+. Break-even 110 ÷ 210 = 52.4%.',
          'Close: Team A −4.5 −110. Must win by 5+. Break-even still 52.4%: the line moved, the price didn\'t.',
          'Team A wins by 3 or 4: −2.5 wins, −4.5 loses. By 5+: both win. By less than 3, or a Team A loss: both lose.',
          'Price move: Over 49.5 at −110 → Over 49.5 at −130. Still needs 50+ points, but break-even goes 52.4% → 130 ÷ 230 = 56.5%, about 4.1 points more.'
        ]
      },
      rule: 'Check the number and the price. Either one can move.',
      video: null,
      quiz: [
        { q: 'Made-up: an Over moves from 49.5 −110 to 51.5 −110. What changed?',
          choices: ['The price: break-even went up', 'The line: the Over now needs 52+ points, not 50+', 'Nothing: the price is the same'],
          answer: 1,
          why: 'Same −110, so break-even stays 52.4%; the number moved, so the bet needs 52+ points now.' },
        { q: 'Made-up: an Over moves from 49.5 −110 to 49.5 −130. What is the new break-even?',
          choices: ['56.5%', '52.4%', '50%'],
          answer: 0,
          why: '130 ÷ 230 = 56.5%. The line stayed at 49.5; only the price moved.' },
        { q: 'Made-up: you took Team A −2.5. It closed −4.5. Team A wins by 4. Your bet?',
          choices: ['Loses, because it closed −4.5', 'Pushes', 'Wins: 4 is more than 2.5'],
          answer: 2,
          why: 'Your bet keeps the line you took; the close only matters for people who bet later.' }
      ]
    },
    {
      // Lesson 14 (E12). Same made-up game as lesson 13.
      // Math: −2.5 → −4.5 = 2 points toward Team A (A must win by 5+, not 3+). Price −110 at both: BE 52.4% at both.
      //   "70% of bets on Team B" is a made-up website number. Most bets on B + line moves to make B more
      //   attractive (A costs more) = reverse line movement by definition.
      id: 'reading-line-moves',
      title: 'Reading a line move',
      minutes: 3,
      explain: [
        'Why lines move: news, lots of money on one side, or big bets the book takes seriously. From the outside you usually can\'t tell which.',
        '[[steam|Steam]] = a fast move at many books at once. [[reverse-line-movement|Reverse line movement]] = the line moves against the side most bets are on.',
        '[[public-betting|Public %]] (share of bets on each side) shown online is often unverified: which books, bets or dollars, counted how?',
        'Limits = the most a book lets you bet. Early limits are often lower, so the opening number can move on smaller bets.',
        'A move tells you the price changed. It can\'t tell you who bet, why for sure, or who will win.'
      ],
      example: {
        title: 'Same made-up game: Team A −2.5 −110 at the open, −4.5 −110 at the close',
        lines: [
          'A made-up website says 70% of bets were on Team B.',
          'Most bets on B, yet the line moved toward A: that\'s reverse line movement, if the 70% is even right.',
          'You can conclude: Team A got 2 points more expensive. It must now win by 5+, not 3+, at the same 52.4% break-even. The market now expects Team A to win by more.',
          'You can\'t conclude: why it moved, who bet it, whether the 70% is true, or that Team A will cover.'
        ]
      },
      rule: 'A line move tells you the price changed, not who is right.',
      video: null,
      quiz: [
        { q: 'Made-up: 70% of bets are on Team B, yet the line moves from Team A −2.5 to −4.5. What is this called?',
          choices: ['Steam on Team B', 'A push', 'Reverse line movement'],
          answer: 2,
          why: 'The line moved against the side most bets were on.' },
        { q: 'Team A moved from −2.5 to −4.5. What can you say for sure?',
          choices: ['Team A will cover', 'Team A now has to win by 5+ to cover', 'Big bettors are on Team A'],
          answer: 1,
          why: 'The move changes the bet; it doesn\'t tell you who bet it or who wins.' },
        { q: 'A website says "80% of bets are on Team B." How much should you trust it?',
          choices: ['With care: you often can\'t check who counted or how', 'Fully: it\'s a number', 'It means Team A will win'],
          answer: 0,
          why: 'Public % numbers rarely show their source, so treat them as a rough hint at best.' }
      ]
    },
    {
      // Lesson 15 (E15). All teams, prices and chances made up; three different games.
      // Math (decimal: minus = 1 + 100 ÷ |odds|):
      //   Team A to win −1000 → 1 + 100 ÷ 1000 = 1.10, BE 1000 ÷ 1100 = 90.91%.
      //   Team C +3.5 −110 and Over 47.5 −110 → 1 + 100 ÷ 110 = 1.90909 (21/11) each, BE 110 ÷ 210 = 52.38%.
      //   Fair chances 89%, 50%, 50%: 0.89 × 0.5 × 0.5 = 0.2225 → 22.25%, about 22% (0.2225 × 9 = 2.0, about 2 tickets in 9).
      //   Combined decimal 1.10 × 1.90909 × 1.90909 = 441/110 = 4.00909 → +300.91; $100 wins $300.91.
      //   Break-even 1 ÷ 4.00909 = 24.94% → 24.9% (= 0.90909 × 0.52381 × 0.52381 = 0.24943).
      //   Gap 24.94 − 22.25 = 2.69 → 2.7 points short.
      //   Average per $100: 0.2225 × 4.00909 − 1 = −0.10798 → −$10.80 (= 0.2225 × 300.91 − 0.7775 × 100 = 66.95 − 77.75).
      //   Cuts: 0.89 ÷ 0.90909 = 0.9790 (2.1%); 0.50 ÷ 0.52381 = 0.95455 (4.5% each); 0.9790 × 0.95455² = 0.8920 → about 10.8%.
      //   Without leg 1: 25%, 1.90909² = 3.64463 → +264.46, BE 27.44%, average −$8.88. Adding the 89% leg: chance × 0.89,
      //   payout × only 1.10 (0.89 × 1.10 = 0.979 < 1); $364.46 → $400.91 back; average −$8.88 → −$10.80.
      //   Quiz: 0.80 × 0.50 = 0.40. 0.25 × 0.90 = 0.225 → 22.5%. 22% < 25%.
      id: 'parlay-chances',
      title: 'Why parlays are hard',
      minutes: 3,
      explain: [
        'For legs from different games, the chance every leg hits = each leg\'s chance multiplied together.',
        'Every leg is under 100%, so every leg you add shrinks that chance. Even a big favorite.',
        'Pricing vs payout: turn the [[combined-odds|combined odds]] into a [[break-even|break-even]] %. Then compare it with your chance that all legs hit.',
        'Below break-even = the payout is too small for the chance, however big it looks.',
        'Each leg\'s cut ([[juice|the vig]]) multiplies into the next. The chances here are made up; real ones are estimates that can be wrong.'
      ],
      example: {
        title: 'Made-up 3-leg ticket, $100, three different games: Team A to win −1000, Team C +3.5 −110, Over 47.5 −110. Say their fair chances are 89%, 50% and 50%.',
        lines: [
          'Chance all 3 hit: 89% × 50% × 50% = 22.25%, about 22%. Roughly 2 tickets in 9.',
          'Payout: 1.10 × 1.909 × 1.909 = 4.009, about +301. $100 wins $300.91. Break-even: 1 ÷ 4.009 = 24.9%.',
          'Needs 24.9%, has about 22.3%: 2.7 points short. Average: about −$10.80 per $100. The cuts (2.1%, 4.5%, 4.5%) stacked to about 10.8%.',
          'The "safe" 89% leg: the two −110 legs alone were 25% at +264. Adding it cut the chance to 22.3% but raised what you get back only 10% ($364.46 → $400.91).'
        ]
      },
      rule: 'Multiply the chances. If that\'s under the break-even, the payout is too small.',
      video: null,
      tool: 'parlay-ladder', // E15b: "Try it: add a leg" card (lesson-view.js), fixed made-up legs from parlay.CLASSROOM_LEGS
      quiz: [
        { q: 'Made-up: two legs from different games, with fair chances of 80% and 50%. What is the chance both hit?',
          choices: ['65%', '40%', '130%'],
          answer: 1,
          why: '80% × 50% = 40%. Multiply; don\'t add or average.' },
        { q: 'Made-up: a 2-leg ticket has a 25% chance. You add a leg with a 90% chance. Now what?',
          choices: ['22.5%', 'Still 25%: a 90% leg barely counts', '115%'],
          answer: 0,
          why: '25% × 90% = 22.5%. Every leg under 100% shrinks the chance.' },
        { q: 'Made-up: your chance all legs hit is 22%. The payout\'s break-even is 25%. What does that tell you?',
          choices: ['It\'s a good ticket: the payout is big', 'Nothing: break-even doesn\'t apply to parlays', 'The payout is too small for the chance; on average you lose'],
          answer: 2,
          why: '22% is under the 25% it needs. A big payout can still be too small.' }
      ]
    },
    {
      // Lesson 16 (E15). Made-up game, logic only (no statistics).
      // Math: Team A wins 60%, wins by 7+ 40%; ties ignored, so Team B wins 1 − 0.60 = 40%.
      //   "A by 7+" and "A wins": multiply 0.40 × 0.60 = 0.24 = 24%; real = 40% (every 7+ win is a win,
      //   so both hit exactly when leg 1 hits). "A by 7+" and "B wins": multiply 0.40 × 0.40 = 0.16 = 16%;
      //   real = 0% (can't both happen). No statistic about real same-game parlays, real prices or cuts.
      id: 'correlated-legs',
      title: 'Same-game and correlated legs',
      minutes: 3,
      explain: [
        'Two legs are [[correlation|correlated]] when one hitting changes the other\'s chance. Then simple multiplying is wrong.',
        'Legs can pull together (one hitting makes the other more likely) or apart (less likely).',
        'Same-game legs are often connected. Which way, and by how much, is hard to know without lots of data.',
        'Books know this. They price a same-game [[parlay|parlay]] as one bet with their own math and cut, and some combos aren\'t offered at all.',
        'Connected isn\'t a loophole. The app\'s parlay math assumes separate legs, so treat it as a rough guide for same-game tickets.'
      ],
      example: {
        title: 'Made-up game, Team A vs Team B. Say Team A wins 60% of the time and wins by 7+ points 40% of the time.',
        lines: [
          'Pull together: "Team A wins by 7+" and "Team A wins". Simple math: 40% × 60% = 24%.',
          'But every 7+ win is a win. Both hit whenever the first one does: the real chance is 40%, not 24%.',
          'Pull apart: "Team A wins by 7+" and "Team B wins" (40%). Simple math: 40% × 40% = 16%. Real chance: 0%. They can\'t both happen.',
          'Real same-game legs sit somewhere between these two extremes. You can conclude the simple math is off; you can\'t tell by how much, or whether the book\'s price is fair.'
        ]
      },
      rule: 'Same-game legs aren\'t separate coin flips. Don\'t just multiply.',
      video: null,
      quiz: [
        { q: 'Made-up: Team A wins 60% of the time and wins by 7+ 40% of the time. Chance a ticket with both legs hits?',
          choices: ['24%', '40%: every 7+ win is also a win', '100%'],
          answer: 1,
          why: 'Both hit whenever the 7+ leg hits, so it\'s 40%, not 40% × 60%.' },
        { q: 'Same made-up game: one leg is "Team A wins", the other is "Team B wins". Chance both hit?',
          choices: ['25%', '50%', '0%: they can\'t both happen'],
          answer: 2,
          why: 'One team\'s win is the other\'s loss. Multiplying would be wrong.' },
        { q: 'Your two same-game legs seem to help each other. What can you conclude?',
          choices: ['The simple math is off, and the book prices the combo itself, so it isn\'t automatically a good deal', 'You found a loophole the book missed', 'The parlay is a great deal'],
          answer: 0,
          why: 'Books know legs connect and price same-game parlays as one bet.' }
      ]
    },
    {
      // Lesson 17 (E14a). Every number invented. Receiver A, receiving yards Over 59.5 at −115.
      //   Last 5: 142 + 48 + 51 + 55 + 64 = 360 → 360 ÷ 5 = 72. Sorted 48, 51, 55, 64, 142 → median 55.
      //   Without 142: 48 + 51 + 55 + 64 = 218 → 218 ÷ 4 = 54.5. Over 59.5: 142 and 64 → 2 of 5 = 40%.
      //   −115 BE 115 ÷ 215 = 53.49% → 53.5%. One game of 5 = 1 ÷ 5 = 20 points of hit rate.
      //   Quiz: 30 + 36 + 33 + 39 + 162 = 300 → average 60; sorted 30, 33, 36, 39, 162 → median 36.
      id: 'prop-averages',
      title: 'Averages and sample size',
      minutes: 3,
      explain: [
        'One huge or tiny game can drag an average a long way.',
        'So also check the middle game (the median), and count games over and under today\'s exact [[line|line]], not the lines he had back then.',
        'Small samples swing: with 5 games, each game moves the [[hit-rate|hit rate]] by 20 points.',
        'More games help, but only games where his role was the same.',
        'A hit rate counts the past. It is not the chance the prop hits next game.'
      ],
      example: {
        title: 'Made-up Receiver A, receiving yards Over 59.5 at −115 (every number invented)',
        lines: [
          'Last 5 games: 142, 48, 51, 55, 64. Average 360 ÷ 5 = 72 yards. Looks like an easy Over.',
          'Middle game (median): 55. Without the 142-yard game, the average is 218 ÷ 4 = 54.5.',
          'Against 59.5: over in only 2 of 5 (40%). The average says Over; the count says the opposite.',
          'The price: −115 needs 53.5% to break even. Neither 72 yards nor 40% is the chance it hits. 5 games is just 5 games.'
        ]
      },
      rule: 'Check the middle game and the count against the exact line, not just the average.',
      video: null,
      quiz: [
        { q: 'Made-up tight end, last 5 games: 30, 36, 33, 39, 162 receiving yards. Which number best describes a typical game?',
          choices: ['The average, 60', 'The middle game, 36', 'The biggest game, 162'],
          answer: 1,
          why: 'One 162-yard game drags the average to 60; most of his games were in the 30s.' },
        { q: 'In a 5-game sample, how much does one game move the hit rate?',
          choices: ['20 points', '1 point', '50 points'],
          answer: 0,
          why: '1 game out of 5 = 20%, so 5-game hit rates jump around a lot.' },
        { q: 'Made-up: a prop hit in 4 of the last 5 games (80%). Its price needs 53.5% to break even. What can you say?',
          choices: ['The chance it hits next game is 80%', '80% beats 53.5%, so it\'s a good bet', 'The 80% counts past games; it isn\'t the chance it hits next'],
          answer: 2,
          why: 'A hit rate is a count of the past, not a win chance. 5 games proves little.' }
      ]
    },
    {
      // Lesson 18 (E14a). Every number invented. Receiver C, receiving yards line 49.5 (no price needed).
      //   Games 1–6: 4 targets × 8 yards a target = 32 a game. Games 7–9: 8 × 8 = 64 a game. 32 ÷ 4 = 8, 64 ÷ 8 = 8.
      //   Season average: (6 × 32 + 3 × 64) ÷ 9 = (192 + 192) ÷ 9 = 384 ÷ 9 = 42.67 → about 42.7 (< 49.5); new role 64 (> 49.5).
      //   Quiz: 6 targets × 9 yards = 54 (mix-ups: 6 + 9 = 15, 9 ÷ 6 = 1.5).
      id: 'usage-role',
      title: 'Usage and role',
      minutes: 3,
      explain: [
        'Yards come from chances. Usage = how many chances he gets: targets (passes thrown to him), carries (runs), snaps (plays he\'s on the field).',
        'Role = his job in the offense: starter or backup, main target or extra option.',
        'Chances are steadier than yards. A big game on just a few targets often doesn\'t repeat.',
        'When a role changes, older games stop describing him. A season average mixes the old role with the new one.',
        'Ask why the role changed and whether it will last. A few games in a new role is still a small sample.'
      ],
      example: {
        title: 'Made-up Receiver C, receiving yards line 49.5 (every number invented)',
        lines: [
          'Games 1–6: on the field for 55% of snaps, 4 targets a game, 32 yards a game.',
          'Games 7–9: a bigger role, 85% of snaps, 8 targets a game, 64 yards a game.',
          'Yards per target stayed 8 (32 ÷ 4 and 64 ÷ 8). His yards doubled because his chances doubled.',
          'Season average: (6 × 32 + 3 × 64) ÷ 9 = 384 ÷ 9 ≈ 42.7, under 49.5. The new role says 64, over it. It depends on whether the role lasts, and 3 games is a small sample.'
        ]
      },
      rule: 'Follow the chances (snaps, targets, carries), not just the yards.',
      video: null,
      quiz: [
        { q: 'Made-up: a receiver gets 6 targets and gains 9 yards per target. About how many yards is that?',
          choices: ['54', '15', '1.5'],
          answer: 0,
          why: '6 targets × 9 yards each = 54. More chances, more yards.' },
        { q: 'Made-up: Receiver C played 55% of snaps for 6 games, then 85% for the last 3. Which games describe his role now?',
          choices: ['All 9 equally', 'The first 6: there are more of them', 'The last 3, with care: it\'s still a small sample'],
          answer: 2,
          why: 'The older games show his old role; 3 games in the new role is still a small sample.' },
        { q: 'Made-up: a receiver had 110 yards on just 3 targets last week. What\'s the main warning?',
          choices: ['He will get 110 again', 'Few chances: big yards on 3 targets often don\'t repeat', 'Targets don\'t matter for yards'],
          answer: 1,
          why: 'Yards need chances. 3 targets is a thin base for a big number.' }
      ]
    },
    {
      // Lesson 19 (E14b). Every number invented. Team A: starting running back D out. Backup E, rushing yards Over 54.5 at −110.
      //   Normal week: D 16 carries, E 6. E 4.2 yards a carry → 6 × 4.2 = 25.2 → about 25.
      //   2 earlier games without D: E 15 carries, a third back 5 → 15 × 4.2 = 63.0. Line was 24.5, now 54.5.
      //   −110 BE 110 ÷ 210 = 52.38% → 52.4%. Quiz: 14 × 4 = 56.
      id: 'injuries-workload',
      title: 'Injuries and workload',
      minutes: 3,
      explain: [
        'When a starter is out, his snaps, targets or carries go to teammates. Usually split, not all to one player.',
        'Look at games the starter missed before: who got the work then?',
        'Injury news moves lines fast. By the time you see it, the [[line|line]] has often moved already.',
        'Check the player you\'re looking at too: "questionable" means he may play less, or not at all.',
        'A few games without the starter is a small sample. Treat what they show as a guess.'
      ],
      example: {
        title: 'Made-up Team A: starting running back D is out. Backup E, rushing yards Over 54.5 at −110 (every number invented)',
        lines: [
          'Normal week: D gets 16 carries, E gets 6. E gains 4.2 yards a carry: about 6 × 4.2 = 25 yards.',
          'In 2 earlier games D missed, E got 15 carries and a third back got 5. 15 × 4.2 = 63 yards.',
          'E\'s line was 24.5 last week. On the news it\'s 54.5 now. −110 needs 52.4% to break even.',
          'Could go wrong: the carries split differently, Team A falls behind and passes more, or 4.2 a carry doesn\'t hold. 2 games is a tiny sample.'
        ]
      },
      rule: 'When a player is out, ask who gets his work, and whether the line already knows.',
      video: null,
      quiz: [
        { q: 'Made-up: a backup gets 14 carries and gains 4 yards a carry. About how many rushing yards?',
          choices: ['56', '18', '40'],
          answer: 0,
          why: '14 carries × 4 yards = 56. The work, not the name, drives the yards.' },
        { q: 'Made-up: a team\'s top receiver is ruled out. What usually happens to his targets?',
          choices: ['They disappear', 'They get split among teammates, often unevenly', 'They all go to the next receiver'],
          answer: 1,
          why: 'The passes still get thrown; usually several players share them.' },
        { q: 'Made-up: you see injury news an hour after it broke. What should you expect?',
          choices: ['The line still has the old number', 'The book waits until kickoff to react', 'The line may have moved already'],
          answer: 2,
          why: 'News moves lines fast; the price you see may already include it.' }
      ]
    },
    {
      // Lesson 20 (E14b). Every number invented. Quarterback F, passing yards Over 239.5 at −110, away at Team B.
      //   Team B allows 255 a game over 10: 4 games vs strong passing offenses at 300 (= 1,200) + 6 others at 225 (= 1,350)
      //   = 2,550 ÷ 10 = 255. A made-up average defense allows 225 (same as Team B's other 6).
      //   F: home 262, away 238, 4 games each → (262 + 238) ÷ 2 = 250; gap 262 − 238 = 24. −110 BE 52.4%.
      //   Quiz: (4 × 300 + 6 × 225) ÷ 10 = 255; mix-up (300 + 225) ÷ 2 = 262.5.
      id: 'matchup-home-away',
      title: 'Matchup and home/away',
      minutes: 3,
      explain: [
        'Matchup = who he\'s facing. Some defenses give up more yards than others to passers, runners or receivers.',
        'Check who they played: giving up lots of yards to strong offenses isn\'t the same as being a weak defense.',
        'Home/away: compare his games at home with his games on the road. With only a few of each, a gap can easily be luck ([[variance|variance]]).',
        'The book knows the matchup and the venue too. They\'re public, so the [[line|line]] usually includes them already.',
        'Matchup and venue nudge your estimate. They\'re one piece of the picture, not the whole thing.'
      ],
      example: {
        title: 'Made-up Quarterback F, passing yards Over 239.5 at −110, playing away at Team B (every number invented)',
        lines: [
          'Team B allows 255 passing yards a game over 10 games. A made-up average defense allows 225. Looks like a good matchup.',
          'But in 4 of those games Team B faced strong passing offenses and allowed 300 a game. In the other 6: 225, just average.',
          'Home/away: F averages 262 at home and 238 away, 4 games each. A 24-yard gap over 4 games each could easily be luck.',
          'The price: −110 needs 52.4% to break even. The matchup and the venue nudge an estimate; they don\'t decide it.'
        ]
      },
      rule: 'Check who a defense played before trusting its numbers. Small home/away gaps are often just noise.',
      video: null,
      quiz: [
        { q: 'Made-up: a defense allowed 300 a game against 4 strong offenses and 225 against 6 others. What is its 10-game average?',
          choices: ['262.5', '255', '300'],
          answer: 1,
          why: '(4 × 300 + 6 × 225) ÷ 10 = 2,550 ÷ 10 = 255. Weight by games; don\'t just average the two numbers.' },
        { q: 'Made-up: a player averaged 70 yards at home and 58 away, 3 games each. What can you conclude?',
          choices: ['He is better at home', 'His road games don\'t count', 'Very little: 3 games each is a tiny sample'],
          answer: 2,
          why: 'With 3 games each, a 12-yard gap could easily be luck.' },
        { q: 'Made-up: the opponent gives up lots of rushing yards. Does the book know?',
          choices: ['Almost surely: matchups are public, so the line likely includes it', 'No, it\'s a hidden edge', 'Only after kickoff'],
          answer: 0,
          why: 'Anyone can look up a matchup; the line is set with it in mind.' }
      ]
    },
    {
      // Lesson 21 (E17a). Example = our own real tests, DECISIONS.md 2026-11-28 (model search, and round 2). Quiz numbers invented.
      //   Round 1: 7 rules, 0 passed. Wong teaser, single legs (not whole bets): 76.4 − 73.85 = 2.55 points above break-even, but p 0.10 (bar: under 0.007) and one season = 46% of profit.
      //   Round 2: 6 rules run, 6 lost money. Closest 51.2% vs about 51.9%: 51.9 − 51.2 = 0.7 points short. 7 + 6 = 13 rules, 0 passed.
      //   Quiz: 20 × 5% = 1.
      id: 'testing-rules',
      title: 'Testing a betting rule',
      minutes: 3,
      explain: [
        'A backtest plays a betting rule on past games. It shows what would have happened, not what will happen.',
        'Write the rule down before you see any results. Changing it afterward until it looks good is called overfitting.',
        'An overfit rule learned the luck in old games. It\'s like memorizing last year\'s test: perfect score then, no help on a new one.',
        'So test it on games it has never seen (out-of-sample). The fairest check of all: picks saved before kickoff.',
        'Try enough rules and one will look good by luck. So count every try, and show the ones that failed too.'
      ],
      example: {
        label: 'Our own results — real tests, practice only',
        title: 'Two rounds of tests we ran, as of Nov 28, 2026: none passed',
        lines: [
          'Round 1: 7 rules, written down first, then tested, mostly on 2016–2025 games. None passed.',
          'The best-looking one: its single legs won 76.4% and needed 73.85%. It still failed: one season made 46% of the profit, and a gap that small could be luck.',
          'Round 2: 6 more rules, also written first. All 6 lost money. The closest won 51.2% and needed about 51.9%.',
          '7 + 6 = 13 rules, 0 passed. So we have no proven edge, and we say so. A failed test isn\'t a broken test: it did its job.'
        ]
      },
      rule: 'Write the rule first, test it on new games, and count every try.',
      video: null,
      quiz: [
        { q: 'What is overfitting?',
          choices: ['Betting too much on one game', 'Testing a rule on too many games', 'Changing a rule until it looks good on old games'],
          answer: 2,
          why: 'It fits the luck in the old games, so it usually falls apart on new ones.' },
        { q: 'Made-up: you test 20 useless rules. Each has a 5% chance of looking good by luck. About how many will look good?',
          choices: ['None', 'About 1', 'All 20'],
          answer: 1,
          why: '20 × 5% = 1. Try enough rules and luck alone makes one look good.' },
        { q: 'Made-up: a rule won 60% on the games it was built from, then 50% on new games. Which number do you trust more?',
          choices: ['50%, from games it had never seen', '60%, because it\'s higher', '55%, the average of the two'],
          answer: 0,
          why: 'The rule was shaped to fit the old games. Only new games test it fairly.' }
      ]
    },
    {
      // Lesson 22 (E17a). Example = our own real backtests, DECISIONS.md 2026-11-27 (Median Gap v2 and v3). Quiz numbers invented.
      //   v2: 50 ÷ 99 = 50.505% → 50.5%. Needed 53.5% (−115: 115 ÷ 215 = 53.49%). −552 ÷ (99 × 100 = 9,900) = −5.576% → −5.6%. −552 ÷ 100 = −5.52 units.
      //   v2 range: 1.96 × √(0.50505 × 0.49495 ÷ 99) = 1.96 × 0.05025 = 0.0985 → 40.7% to 60.4% → 41–60%.
      //   v3: 21 ÷ 40 = 52.5%. Range: 1.96 × √(0.525 × 0.475 ÷ 40) = 1.96 × 0.07896 = 0.1548 → 37.0% to 68.0% → 37–68%.
      //   Line moves, v2: 46 our way, 27 against (46 + 27 = 73; the other 99 − 73 = 26 didn't move).
      //   Quiz 1: −200 BE 200 ÷ 300 = 66.7%, $100 wins $50: 60 × 50 − 40 × 100 = 3,000 − 4,000 = −1,000. Quiz 2: 150 ÷ (50 × 100) = 3%.
      //   Quiz 2 mix-ups: 150 ÷ 100 = 150% (one bet, not all 50); 150 ÷ 100 = 1.5 is units, not %.
      id: 'reading-records',
      title: 'Reading a track record',
      minutes: 3,
      explain: [
        'First ask what kind it is: a backtest (past games), hypothetical (made-up), or a live paper pick (saved before kickoff, no money bet).',
        'Compare win % with the [[break-even|break-even]] %, and split by odds range: big favorites must win more often than underdogs to pay off.',
        '[[roi|ROI]] = profit ÷ money bet. [[unit|Units]] = profit ÷ your usual bet size. They tell you if the record paid.',
        'Every win % has a likely range around it. Few bets = a wide range, so it proves little (more on small samples in lesson 17).',
        'Did the [[line|line]] move our way after the pick? That\'s a good sign for the price ([[clv|CLV]], lesson 11), not proof the rule works.'
      ],
      example: {
        label: 'Our own results — real tests, practice only',
        title: 'Our receiving-yards rule, Median Gap v2: a backtest from Nov 27, 2026, $100 a bet',
        lines: [
          '50 won, 49 lost: 50 ÷ 99 = 50.5%. It needed 53.5%. More wins than losses, and still not enough.',
          'Money: down $552 on 99 × $100 = $9,900 bet. ROI: −552 ÷ 9,900 = −5.6%. In $100 units: −5.52.',
          'Likely range: about 41–60%. That includes 53.5%, so 99 bets can\'t settle it either way.',
          'Next version, v3: 21–19 = 52.5%, down $74. All 40 bets were already in v2\'s test, so none are new. Range: about 37–68%. Also not proven.',
          'For v2 the line moved our way 46 times and against us 27. A good sign for the price, but the bets still lost money.'
        ]
      },
      rule: 'Ask what kind of record it is, what it needed, and how many bets. Then look at the win %.',
      video: null,
      quiz: [
        { q: 'Made-up record: 60 wins, 40 losses, every bet $100 at −200. Did it make money?',
          choices: ['Yes: it won more than half', 'It came out even', 'No: it\'s down $1,000'],
          answer: 2,
          why: '−200 needs 66.7%. 60 × $50 = $3,000 won, 40 × $100 = $4,000 lost: down $1,000.' },
        { q: 'Made-up: you\'re up $150 after 50 bets of $100 each. What is the ROI?',
          choices: ['3%', '150%', '1.5%'],
          answer: 0,
          why: '$150 ÷ (50 × $100) = 150 ÷ 5,000 = 3%.' },
        { q: 'Which of these is a live paper pick?',
          choices: ['A rule replayed on last season\'s games', 'A pick saved before kickoff and graded after, with no money bet', 'A made-up example in a lesson'],
          answer: 1,
          why: 'It was saved before anyone knew the score. The first is a backtest; the last is hypothetical.' }
      ]
    },
    {
      // Lesson 23 (E18a). Made-up game, Team A vs Team B; every number invented, and the nudge sizes are guesses, not measured facts.
      //   50 + 6 = 56. 56 + 2 = 58. 58 − 3 = 55. Team B: 100 − 55 = 45 (ties left out).
      //   Quiz: 50 + 5 − 3 = 52. Mix-ups: 50 + 5 + 3 = 58, 50 − 5 + 3 = 48.
      id: 'own-estimate',
      title: 'Write your estimate first',
      minutes: 3,
      explain: [
        'Lesson 9 said: write your [[projection|estimate]] before you see the price. Here\'s how to get to a number.',
        'Why first? Once you see a price, it\'s easy to drift toward it and stop checking your own reasons.',
        'Start from a plain number, like 50% for two teams you can\'t tell apart. Then nudge it up or down for each real reason.',
        'Keep nudges small and count each reason once. A good [[record|record]] and lots of points are often the same reason twice.',
        'Write the number, the reasons and the day. The nudges are guesses, so the final % is a guess too.'
      ],
      example: {
        label: 'Example — made-up teams and numbers',
        title: 'Made-up game: Team A at home vs Team B. It\'s Tuesday, and you haven\'t looked at any price.',
        lines: [
          'Start: 50%. You can\'t tell the teams apart yet.',
          'Team A scores more and gives up less over 10 games: +6 → 56%. It plays at home: +2 → 58%. Its top receiver is out: −3 → 55%.',
          'Written down: Team A 55%, so Team B 45% (100 − 55, leaving out ties). Tuesday, price not seen.',
          '+6, +2 and −3 are made-up guesses. Another careful person could land on 52% or 59% with the same facts.'
        ]
      },
      rule: 'Your number first, your reasons next to it, then the price.',
      video: null,
      quiz: [
        { q: 'Why write your estimate before you see the price?',
          choices: ['It makes the bet more likely to win', 'The price can pull your guess toward it', 'Prices are hidden until kickoff'],
          answer: 1,
          why: 'A guess made after seeing the price is partly the price\'s guess, not yours.' },
        { q: 'Made-up: you start at 50%, add 5 for a better offense and take off 3 for an injury. What is your estimate?',
          choices: ['58%', '48%', '52%'],
          answer: 2,
          why: '50 + 5 − 3 = 52%. It\'s still a guess: you chose the nudges.' },
        { q: 'Made-up: you add 4 for Team A\'s good record, then 4 more because it wins a lot. What went wrong?',
          choices: ['The same reason was counted twice', 'The nudges were too small', 'Nothing: more reasons make a better estimate'],
          answer: 0,
          why: 'A good record means it wins a lot. One reason, one nudge.' }
      ]
    },
    {
      // Lesson 24 (E18a). Same made-up game as lesson 23; prices invented. Your numbers: Team A 55%, Team B 45%.
      //   Team A −155: 155 ÷ 255 = 60.78% → 60.8%. 55 − 60.78 = −5.78 → 5.8 points short.
      //   Team B +130: 100 ÷ 230 = 43.48% → 43.5%. 45 − 43.48 = 1.52 → 1.5 points above.
      //   Team B average per $100: at 45% 0.45 × 130 − 0.55 × 100 = 58.50 − 55.00 = +3.50; at 42% 0.42 × 130 − 0.58 × 100 = 54.60 − 58.00 = −3.40.
      //   Cut: 60.78 + 43.48 = 104.26 → 104.3%. Vig out: 60.78 ÷ 104.26 = 58.3% → about 58%; 43.48 ÷ 104.26 = 41.7% → about 42%. 45 − 42 = 3.
      //   Quiz: 55 − 60 = −5. +100 BE 100 ÷ 200 = 50%; 48 − 50 = −2.
      id: 'estimate-vs-price',
      title: 'Your number vs the price',
      minutes: 3,
      explain: [
        'Now look at the price. Turn both sides into their [[break-even|break-even]] %, and compare each one with your number.',
        'Your number is below break-even? That side costs too much for you, even if you think it wins.',
        'Above break-even? That\'s an [[edge|estimated edge]]: a gap on paper. It\'s only as good as your guess.',
        'The price is information too. Take out the [[juice|vig]] (lesson 6). If your number is far off, ask what the market knows that you don\'t.',
        'Small gap, or not sure? Skipping is a fine answer. And don\'t edit your number just to match the price.'
      ],
      example: {
        title: 'Same made-up game. You wrote Team A 55%, Team B 45%. Now you look: Team A −155, Team B +130.',
        lines: [
          'Team A: −155 needs 155 ÷ 255 = 60.8%. Your 55% is 5.8 points short. You think Team A wins, and it still costs too much for your number.',
          'Team B: +130 needs 100 ÷ 230 = 43.5%. Your 45% is 1.5 points above. On paper, that averages +$3.50 per $100.',
          'Take out the cut: 60.8% + 43.5% = 104.3%. 60.8 ÷ 104.3 = 58%: the market says about 58% / 42%. At 42%, Team B averages −$3.40, not +$3.50.',
          'Being off by 3 points flips the answer. A gap this thin proves nothing, and skipping the game is fine.'
        ]
      },
      rule: 'Compare both sides with their break-even. A gap on paper is a guess, not proof.',
      video: null,
      tool: 'estimate-first', // E18c: "Try it: estimate first" card (lesson-view.js), fixed made-up game from ev.ESTIMATE_GAME
      quiz: [
        { q: 'Made-up: you give Team A a 55% chance. Its price needs 60% to break even. What does that say?',
          choices: ['It costs too much for your number, even if Team A is likelier to win', 'Team A will lose', 'It\'s a good price, because 55% is more than half'],
          answer: 0,
          why: '55% is 5 points under the 60% it needs. Likelier to win isn\'t the same as worth the price.' },
        { q: 'Made-up: Team B is +100 and your estimate is 48%. How does it compare with break-even?',
          choices: ['2 points above', 'Exactly even', '2 points below'],
          answer: 2,
          why: '+100 needs 100 ÷ 200 = 50%. 48 − 50 = 2 points below.' },
        { q: 'Made-up: your estimate is 62%. With the vig out, the market says about 50%. What is the best next step?',
          choices: ['Trust it: a big gap must be right', 'Look again: what might the market know that you missed?', 'Change your number to 50% and move on'],
          answer: 1,
          why: 'A big gap can mean you missed a fact. Look again before you believe it.' }
      ]
    },
    {
      // Lesson 25 (E18b). Same made-up game as lessons 23–24; every number invented.
      //   Tuesday: Team B 45%, +130 BE 43.48% → gap 1.52 → 1.5 points.
      //   Friday: Team A 55 + 3 = 58%, Team B 100 − 58 = 42%. +140 BE 100 ÷ 240 = 41.67% → 41.7%. Gap 42 − 41.67 = 0.33 → 0.3 points.
      //   Quiz: 55 − 12 = 43. Mix-up: 55 + 12 = 67.
      id: 'change-your-mind',
      title: 'What would change your mind?',
      minutes: 3,
      explain: [
        'Before the game, list what would move your number: a quarterback ruled out, a starter coming back, bad weather.',
        'Write which way and about how much, before it happens. Then news can\'t talk you into what you already wanted.',
        'Write the best reason you could be wrong, too. If you can\'t think of one, keep looking.',
        'New facts change your number. A loud opinion, or wanting a team to win, doesn\'t.',
        'News moves the [[odds|price]] too (lesson 13). So redo both: your number and the [[break-even|break-even]] %.'
      ],
      example: {
        title: 'Same made-up game. Tuesday: Team A 55%, Team B 45%. Team B\'s price was +130, which needs 43.5%.',
        lines: [
          'Tuesday\'s list: Team A\'s quarterback is ruled out: 12 points less for Team A. Its top receiver plays after all: 3 points more.',
          'Best reason to doubt Team B: Team A has been the better team over 10 games.',
          'Friday: the receiver is back. Team A 55 + 3 = 58%, so Team B is 42%. Just what the list said to do.',
          'The price moved too. Team B is now +140, which needs 100 ÷ 240 = 41.7%. Tuesday\'s gap of 1.5 points is now 0.3.',
          'The gap is almost gone. Changing your number for a new fact isn\'t giving up; it\'s the plan working.'
        ]
      },
      rule: 'Decide now what would move your number, and by about how much.',
      video: null,
      quiz: [
        { q: 'Which of these is a good reason to change your number?',
          choices: ['A friend is very sure about Team A', 'You want Team A to win', 'A starter you counted on is ruled out'],
          answer: 2,
          why: 'That\'s a new fact about the game. Loud opinions and hopes aren\'t.' },
        { q: 'Made-up: your estimate is 55%. Your list says: quarterback out, 12 points less. He is ruled out. What is your new number?',
          choices: ['43%', '55%: stick with it', '67%'],
          answer: 0,
          why: '55 − 12 = 43%. You chose the size before the news, so you don\'t have to argue with yourself.' },
        { q: 'Big news breaks right before the game. What do you redo?',
          choices: ['Only your number', 'Your number and the price\'s break-even %', 'Nothing: your first number was fair'],
          answer: 1,
          why: 'News moves both. A new number next to an old price tells you little.' }
      ]
    },
    {
      // Lesson 26 (E18b). Same made-up game on Friday; every number invented. The range is a personal guess, not a calculated one.
      //   Team B: 42 − 5 = 37, 42 + 5 = 47. +140 BE 100 ÷ 240 = 41.67% → 41.7% (inside 37–47).
      //   Average per $100 at +140: 37% 51.80 − 63.00 = −11.20; 42% 58.80 − 58.00 = +0.80; 47% 65.80 − 53.00 = +12.80.
      //   Team A: 100 − 47 = 53, 100 − 37 = 63. −175 BE 175 ÷ 275 = 63.64% → 63.6% (above 63).
      //   Quiz 1: −110 BE 110 ÷ 210 = 52.4%, inside 48–56. Quiz 3: +120 BE 100 ÷ 220 = 45.5%, below 50–56.
      id: 'estimate-range',
      title: 'A range, not one number',
      minutes: 3,
      explain: [
        'One number looks more exact than it is. "55%" really means "somewhere around 55%".',
        'So write a low, a middle and a high. Ask: what if my biggest reason is wrong? What if it matters more than I think?',
        'Less to go on = a wider range: few games, a new quarterback, a player who may not play.',
        'Compare the whole range with the [[break-even|break-even]] %. If break-even is inside it, you can\'t tell if the price is good.',
        'This range is your own guess; lesson 22\'s came from counting bets. The truth can still land outside it.'
      ],
      example: {
        title: 'Same made-up game, Friday. Your number for Team B is 42%. Prices now: Team B +140, Team A −175.',
        lines: [
          'Your range for Team B: low 37%, middle 42%, high 47%. 5 points each way, because you don\'t know how healthy Team A\'s receiver is.',
          '+140 needs 100 ÷ 240 = 41.7%. That\'s inside your range, so you can\'t tell if the price is good or bad.',
          'Average per $100: −$11.20 at 37%, +$0.80 at 42%, +$12.80 at 47%. The middle number hides how unsure you are.',
          'Team A\'s range is 53–63% (100 − 47 and 100 − 37). −175 needs 175 ÷ 275 = 63.6%, above all of it: too expensive even at your high number.',
          'So one side is "can\'t tell" and the other is "too expensive". Neither answer says who wins.'
        ]
      },
      rule: 'Write a low, a middle and a high. If break-even is in between, you can\'t tell.',
      video: null,
      quiz: [
        { q: 'Made-up: your range is 48% to 56%. The price needs 52.4% to break even. What can you say?',
          choices: ['It\'s a good price: 56% is above it', 'You can\'t tell: break-even is inside your range', 'It\'s a bad price: 48% is below it'],
          answer: 1,
          why: 'Part of your range is above 52.4% and part is below. Your guess can\'t settle it.' },
        { q: 'Made-up: which game should get the wider range?',
          choices: ['A new quarterback with only 2 games to look at', 'A steady team with 12 games to look at', 'Both the same'],
          answer: 0,
          why: 'Less to go on means more you could be wrong about.' },
        { q: 'Made-up: your whole range, 50% to 56%, is above the 45.5% a +120 price needs. What can you say?',
          choices: ['It will win', 'It\'s a proven edge', 'It looks good on paper, but the range is still your guess'],
          answer: 2,
          why: 'The range came from you. One game can\'t prove it right; only many saved and graded picks can test it.' }
      ]
    }
  ];

  // The decimal and fractional odds lesson (E10) waits on Nebula (Q2), so it isn't listed yet.
  var COMING_SOON = [];

  return { LESSONS: LESSONS, COMING_SOON: COMING_SOON };
});
