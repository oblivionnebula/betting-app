# T54b — "Exact meaning / Common mix-up / Related words" for Over/Under, Odds, Minus odds, Plus odds and Prop (glossary)

Paige (Planner), 2026-11-29. Follow-up proposed in T54's open question 2 (`docs/specs/t54-bet-type-words.md`). Source: BRIEF §6 ("Teach spreads, moneylines, totals, props, American odds, break-even … through short examples"), BRIEF §8 ("'?' help everywhere"), and the education roadmap §5 "Expanded glossary" (`docs/specs/improvements-12.md`, E6). Same pattern as T48 and T54. Needs no answer from Nebula: it only fills in the optional glossary sections that already exist for five words that don't have them yet. No new screen, layout, data, link or wording format.

## What changes, in plain words
Today, tapping **Over/Under**, **Odds (American odds)**, **Minus odds**, **Plus odds** or **Prop** shows only the short meaning, story, "On this screen" and rule. Twenty-five other words (the six T54 bet words, push, juice, CLV, the T48 stat words…) also show "The exact meaning", "Common mix-up" and tappable "Related words". These five are what a beginner meets first: the Learn → Start here intro ("Start with odds"), the Best Props intro ("Props are bets on…"), and Betting 101 lessons 1, 2, 3 and 4. They get the same three sections: how the price or bet is read and graded, and the most common beginner mistake. Lessons are named by number in plain text (no new links).

Checked in `app/src/glossary.js` (2026-11-29): the keys are `over-under`, `odds`, `minus-odds`, `plus-odds`, `prop`. None of the five has `technical`, `misconception` or `related` yet.

## Exact change
`app/src/glossary.js` only: add `technical`, `misconception` and `related` to the five entries. Every example uses made-up prices and says "made-up"; no team names at all. Use the typographic minus "−" in prices, not "-". Starting text (Tia, the Teacher, may tighten words; facts and numbers must stay):

| key | technical ("The exact meaning") | misconception ("Common mix-up") | related |
|---|---|---|---|
| `over-under` | Over wins if the final number is above the line, Under wins if it's below. Made-up line 62.5 receiving yards: 63 is Over, 62 is Under. On a whole-number line like 62, exactly 62 is a push. Each side has its own price, so Over and Under can have different break-evens. | Picking Over or Under isn't a 50/50 at no cost. Made-up Over 62.5 −115 and Under 62.5 −105 need 53.5% and 51.2% to break even: 104.7% together. The extra is the sportsbook's cut (Betting 101 lessons 4 and 6). | `line`, `half-point`, `push`, `total`, `prop` |
| `odds` | American odds are always on a $100 basis. Minus odds = what you risk to win $100; plus odds = what $100 wins. Made-up prices: −110 needs 52.4% to break even, +120 needs 45.5%. If the bet wins, your stake comes back plus the profit; if it loses, the stake is gone. | Odds aren't the true chance of winning. They're a price with the sportsbook's cut built in: made-up −110 on both sides needs 52.4% each, 104.8% together, not 100% (Betting 101 lessons 1 and 6). | `minus-odds`, `plus-odds`, `break-even`, `implied-probability`, `payout` |
| `minus-odds` | Minus odds show what you risk to win $100. Profit = stake × 100 ÷ \|odds\|, so a made-up $50 at −125 wins $40. Break-even = \|odds\| ÷ (\|odds\| + 100): 125 ÷ 225 = 55.6%. The bigger the number after the minus, the more you risk for the same profit. | A bigger minus number isn't safer, just pricier. A made-up −200 needs 66.7% to break even: one loss wipes out two wins (Betting 101 lessons 1 and 2). | `odds`, `plus-odds`, `break-even`, `moneyline` |
| `plus-odds` | Plus odds show what a $100 bet wins. Profit = stake × odds ÷ 100, so a made-up $20 at +150 wins $30. Break-even = 100 ÷ (odds + 100): 100 ÷ 250 = 40.0%. The bigger the number, the less often the bet must win to come out even, and the less often it usually does. | A big payout isn't a bargain by itself. A made-up +250 needs 28.6% to break even; if bets like it win less often than that, they lose money over time (Betting 101 lessons 1 and 2). | `odds`, `minus-odds`, `break-even`, `payout` |
| `prop` | A prop is graded on one stat or event inside the game, not the final score. Most player props have a line with an Over and an Under price; some are yes-or-no, like anytime touchdown. If the player doesn't play, what happens depends on the sportsbook's rules. | Going over in 4 of the last 5 games doesn't make the Over a good bet. Five games is a tiny sample, one big game can pull the average up, and the line is set knowing those games (Betting 101 lessons 4 and 17). | `over-under`, `line`, `anytime-td`, `hit-rate` |

(The `\|` in the table is only Markdown escaping; the app text is a plain `|odds|`.)

Then run `node app/build.js` so `app/index.html` picks it up.

Where the numbers come from (Bianca: put these in a short comment above the `over-under` entry, like the T54 comment above `moneyline`):
- −110: 110 ÷ 210 = 0.52381 = 52.38% → 52.4% (`odds.formatPct(odds.breakEven(-110))`). Both sides: 2 × 0.52381 = 1.04762 → 104.8% (same as the `juice` and `implied-probability` text).
- +120: 100 ÷ 220 = 0.45455 = 45.45% → 45.5% (`odds.formatPct(odds.breakEven(120))`).
- −115: 115 ÷ 215 = 53.49% → 53.5%; −105: 105 ÷ 205 = 51.22% → 51.2%; together 1.04708 → 104.7% (same prices as lesson 4's example).
- −125: `odds.profit(-125, 50)` = 50 × 100 ÷ 125 = $40; 125 ÷ 225 = 55.56% → 55.6%.
- −200: 200 ÷ 300 = 66.67% → 66.7%; one loss = −$200 = two wins of +$100 (lesson 1's price).
- +150: `odds.profit(150, 20)` = 20 × 150 ÷ 100 = $30; 100 ÷ 250 = 40.0%.
- +250: 100 ÷ 350 = 28.57% → 28.6% (lesson 1's price).
- 63 > 62.5 > 62; whole-number line 62, result 62 → push.

## Files
- `app/src/glossary.js` (five entries, three fields each, plus the math comment)
- `app/index.html` (rebuilt with `node app/build.js`, not hand-edited)
- new `app/test/t54b-more-bet-words.test.js`

## Acceptance checks
1. When I open Learn → Start here and tap the underlined **odds** in the intro, the help sheet shows "The exact meaning", "Common mix-up" and "Related words"; tapping **Minus odds** under Related words opens Minus odds' sheet, which also shows all three sections.
2. When I open Best Props and tap **Props** in the intro, the Prop sheet shows the three new sections; tapping **Over/Under** under Related words opens Over/Under's sheet with the three sections.
3. When I open the Glossary tab and tap each of the five words, I see all three new sections, and the short meaning, story, "On this screen" and rule read exactly as before (the E6 "existing text unchanged" test passes with no edits).
4. When I search the Glossary tab or library search for "odds", "over", "under", "prop" or "minus", I get the same results as before (search only reads term, aliases and short meaning).
5. When I view the Odds sheet at 320px, the page doesn't scroll sideways, and with the keyboard only I can Tab to each Related word and open it with Enter.
6. The numbers in the new text match the app's own math (tests pin them, list above), there are no promise words (`plain.bannedIn` finds none), and every existing test passes with no edits to old expected values.

## Tests to add (`app/test/t54b-more-bet-words.test.js`)
Copy the shape of `app/test/t54-bet-type-words.test.js` with `FIVE = ['over-under', 'odds', 'minus-odds', 'plus-odds', 'prop']`:
- For the five keys: `technical` and `misconception` are strings longer than 20 characters and within the size limits; `related` has 2+ keys, each a real glossary key, not the word itself, no repeats. None of the related lists includes `pass`.
- `render.renderHelpEntry(key)` shows the three headings in E6 order (after "On this screen" and the story, before the video note), related words in the listed order.
- Number checks: build each number from `odds.breakEven` / `odds.profit` / `odds.formatPct` and assert the text contains it: "52.4%" and "45.5%" in `odds.technical`; "104.8%" (`formatPct(2 * breakEven(-110))`) in `odds.misconception`; "53.5%", "51.2%" and "104.7%" in `over-under.misconception`; "$40" and "55.6%" in `minus-odds.technical`; "66.7%" in `minus-odds.misconception`; "$30" and "40.0%" in `plus-odds.technical`; "28.6%" in `plus-odds.misconception`.
- Text hygiene (same as T54 tester): any text with a price or .5 line says "made-up"; no real team names (check against `app/src/teams.js`); typographic "−" for minus prices; no "undefined"/"NaN"/double spaces; ends with "." or ")".
- Banned-word check with `plain.bannedIn`.
- Search unchanged: strip the three new fields from the five words and compare Glossary-tab filter and `library-search` results for "odds", "over", "under", "prop", "minus".
- Untouched: `break-even`, `hit-rate` and `pass` still have no `technical`, `misconception` or `related` field.
- Browser (served locally with `app/test/serve.js`, outside requests blocked as in T54): checks 1, 2 and 5 at 320 / 390 / 1280.

## Size limits
- 15 new text fields; each `technical` ≤ 320 characters, each `misconception` ≤ 220 characters (same limits as T54; the starting text fits, about 205–290 and 150–210).
- `app/index.html` grows by under 4 KB. No new JS file, no CSS change.

## What must NOT change
- Any existing glossary text, aliases, examples, formulas or other entries — in particular Nebula's approved Break-even, Hit rate and Pass text, which this task does not touch at all (Break-even and Hit rate may appear as Related words, exactly as T54 already does; their own entries stay as they are).
- The six T54 entries and the T48 / E6 entries.
- `render.js`, `ui.js`, `library-search.js`, `index.template.html`, lessons, styles, picks, grades, backtest numbers and data files. No layout, search or data change. No network, no new data source.

## Open questions (safe defaults; build can go ahead)
1. **Player doesn't play (prop).** Books differ on whether a prop is refunded when the player is out. Default: say "depends on the sportsbook's rules" (same approach as the moneyline tie in T54). Options: (b) say "usually refunded" once Rae checks the BetMGM house rule; (c) drop the sentence.
2. **Over/Under vs Total.** Today `over-under` is the general word and `total` is the game-points bet. Default: keep them as two words that point at each other. Options: (b) merge them later (a search/layout change, so a separate task); (c) leave as is for good.
3. **Remaining words without the sections** (Line, Half-point, Stake, Payout, Hit/miss, Sportsbook…). Default: not in this task. They can be a T54c with the same pattern if this one reads well.
