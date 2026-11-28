// Learn > Start here > Betting 101: the lessons, as plain data (docs/specs/improvements-12.md, E1).
// No HTML in here. Two small marks are turned into the app's look by lesson-view.js:
//   [[key|words]] -> an underlined glossary word (key = a glossary.js entry), [[key]] uses the entry's own name.
//   Odds, $ amounts and % are shown in the number font automatically.
// Every price is made up and labeled "Example". Education only: no lesson tells anyone what to bet.
// To add a lesson: add an object to LESSONS and remove its title from COMING_SOON. Nothing else changes.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.BL = root.BL || {}; root.BL.lessons = factory(); }
})(this, function () {
  'use strict';

  var LESSONS = [
    {
      id: 'american-odds',
      title: 'Reading American odds',
      minutes: 4,
      explain: [
        'American [[odds|odds]] tell you two things: how much you risk and how much you win. The easiest way to read them is on a $100 bet.',
        '[[minus-odds|Minus odds]], like −110, show how much you must risk to win $100. −110 means risk $110 to win $100. The bigger the minus number, the more you risk for the same $100.',
        '[[plus-odds|Plus odds]], like +120, show how much a $100 bet wins. +120 means risk $100 to win $120. The bigger the plus number, the more $100 wins.',
        'If the bet wins, you get your [[stake|stake]] back plus the profit. If it loses, you lose the stake.',
        'Every price has a [[break-even|break-even]] %: how often bets like it must win just to come out even. It turns the price into a percentage you can compare.'
      ],
      example: {
        title: 'Four prices, all on a $100 basis',
        lines: [
          '−110: risk $110 to win $100. Break-even 52.4%.',
          '+120: risk $100 to win $120. Break-even 45.5%.',
          '−200: risk $200 to win $100. Break-even 66.7%.',
          '+250: risk $100 to win $250. Break-even 28.6%.'
        ]
      },
      exercise: [
        { kind: 'odds-input', prompt: 'Type the profit on a $100 bet at +150.', answer: 150,
          explainRight: 'Right. Plus odds show the profit on $100, so +150 wins $150.',
          explainWrong: 'Not quite. Plus odds show the profit on $100, so +150 wins $150.' },
        { kind: 'odds-input', prompt: 'Type the profit on a $100 bet at −125.', answer: 80,
          explainRight: 'Right. −125 means risk $125 to win $100, so $100 wins 100 × 100 ÷ 125 = $80.',
          explainWrong: 'Not quite. −125 means risk $125 to win $100, so $100 wins 100 × 100 ÷ 125 = $80.' }
      ],
      quiz: [
        { q: 'At −248, how much profit does a $100 bet win?', choices: ['$248', '$40.32', '$148', '$100'], answer: 1,
          why: '−248 means risk $248 to win $100. On $100 that is 100 × 100 ÷ 248 = $40.32. Big minus numbers pay little.' },
        { q: 'At +205, how much profit does a $100 bet win?', choices: ['$48.78', '$105', '$205', '$305'], answer: 2,
          why: 'Plus odds are the profit on $100, so +205 wins $205. You would get $305 back: your $100 plus $205.' },
        { q: 'Which price must win most often to break even?', choices: ['−110', '+120', '−200', '+250'], answer: 2,
          why: '−200 needs 66.7%: risk $200 to win $100 means you must win two of every three. +250 needs only 28.6%.' },
        { q: 'At −110, how often must bets like this win to break even?', choices: ['50.0%', '52.4%', '47.6%', '55.0%'], answer: 1,
          why: '110 ÷ (110 + 100) = 52.4%. Winning half isn\'t enough, because each loss costs $110 and each win pays $100. That gap is the [[juice|juice]].' }
      ]
    }
  ];

  // Later Betting 101 lessons, in order (spec section 1). Shown as "Coming soon" until built.
  // Lesson 10 (decimal and fractional odds) waits on Nebula (Q2), so it isn't listed.
  var COMING_SOON = ['Moneyline, favorites and underdogs', 'Spreads and totals', 'Props', 'Parlays',
    'Implied probability and the vig', 'Bankroll basics', 'Line shopping', 'Handicapping basics'];

  return { LESSONS: LESSONS, COMING_SOON: COMING_SOON };
});
