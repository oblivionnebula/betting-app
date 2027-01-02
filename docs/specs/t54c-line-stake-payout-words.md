# T54c — "Exact meaning / Common mix-up / Related words" for Line, Half-point, Stake, Payout and Hit/miss (glossary)

Paige (Planner), 2026-12-30. Follow-up named in T54b's open question 3 (`docs/specs/t54b-more-bet-words.md`). Source: BRIEF §4 ("Calculate against the exact line on the card"; "explain how pushes affect the interpretation"), BRIEF §6 ("Teach … pushes … through short examples"), BRIEF §8 ("'?' help everywhere"), and the education roadmap §5 "Expanded glossary" (`docs/specs/improvements-12.md`, E6). Same pattern as T48, T54 and T54b. Needs no answer from Nebula: it only fills in optional glossary sections that already exist for five words that don't have them yet. No new screen, layout, data, link or wording format.

**Build after T54b** (same file, being built tonight). This spec doesn't touch any of T54b's five words.

## What changes, in plain words
Today, tapping **Line**, **Half-point line (.5)**, **Stake**, **Payout** or **Hit / miss** shows only the short meaning, story, "On this screen" and rule. About thirty other words show "The exact meaning", "Common mix-up" and tappable "Related words" too. These five are on the screens beginners use most:
- the **Best Props card**: the big line number, and "Hit (**wins**)" and "This is a **.5 line**" under "What needs to happen";
- **Calculators** and the practice slip: **Stake**, **Payout**, "Total back";
- **Our Slip**: "How much you bet" and "Pays if all win";
- **Betting 101** lessons 1, 3, 8, 13, 17 and the "Same bet, two lines" card ("hook").

They get the same three sections, which explain how each one works when a bet is graded and the beginner mistake people make most often. Lessons are named by number in plain text (no new links).

Checked in `app/src/glossary.js` (2026-12-30): the keys are `line`, `half-point`, `stake`, `payout`, `hit-miss`. None of the five has `technical`, `misconception` or `related` yet.

## Exact change
Change only `app/src/glossary.js`: add `technical`, `misconception` and `related` to the five entries. Every example with a price or a .5 line says "made-up". There are no real team names (only "Team B"). Use the typographic minus "−" in prices, not "-". Here is the starting text. Tia (Teacher) may tighten the wording, but the facts and numbers must stay:

| key | technical ("The exact meaning") | misconception ("Common mix-up") | related |
|---|---|---|---|
| `line` | The line is the exact number a bet is graded against: Over wins above it, Under below it, and on a spread it's the points added to or taken from a team. Made-up example: Over 62.5 and Over 64.5 receiving yards are different bets. A 63-yard game wins the first and loses the second. | A line isn't a promise of what will happen, and it can move before kickoff. Grade past games against today's exact line, not the lines the player had back then (Betting 101 lessons 13 and 17). | `over-under`, `half-point`, `push`, `spread`, `opening-line` |
| `half-point` | Yards, catches and points are whole numbers, so a result can never land exactly on a .5 line. Made-up examples: on 4.5 receptions, 5 is Over and 4 is Under. Team B +3.5 wins if Team B loses by exactly 3; Team B +3 would only push. | A half-point doesn't make a bet safer, it only removes the push. A result that would push on a whole-number line becomes a full win or a full loss, so half a point can decide the bet (Betting 101 lessons 3 and 8). | `push`, `line`, `spread`, `total` |
| `stake` | The stake is what you risk on one bet. Win: the stake comes back plus the profit. Lose: the whole stake is gone. Push: the stake comes back with no profit. Made-up example: $50 at −110 wins $45.45, so $95.45 comes back in total. | Minus odds don't set how much you must bet. A made-up −110 is the price per $100 of profit: you can stake $11 to win $10 or $50 to win $45.45 (Betting 101 lesson 1). | `payout`, `odds`, `unit`, `bankroll` |
| `payout` | Payout = stake + profit: the total that comes back if the bet wins. Made-up examples: $100 at +120 pays $220 ($100 + $120 profit); $100 at −110 pays $190.91 ($100 + $90.91). A loss pays $0; a push returns only the stake. | Payout and profit aren't the same number. Some screens show the total back, others only the profit: a made-up $100 at −110 is $190.91 back but $90.91 profit. Check which one you're reading (Betting 101 lesson 1). | `stake`, `odds`, `combined-odds`, `push` |
| `hit-miss` | Each past game is graded against this card's exact line and side: Hit if the bet would have won, Miss if it would have lost, Push if the stat landed exactly on a whole-number line, No data if the stat is missing. Only hits and misses count toward the hit rate. | A past Hit isn't a bet you could have won at today's price. The line and price back then may have been different; it only shows how the stat compared with today's number (Betting 101 lessons 4 and 17). | `hit-rate`, `push`, `line` |

Then run `node app/build.js` so `app/index.html` picks it up.

Where the numbers come from. Bianca: put these in a short comment above the `line` entry, like the T54 comment above `moneyline`:
- −110 on $50: `odds.profit(-110, 50)` = 50 × 100 ÷ 110 = 45.4545 → $45.45; total back 50 + 45.45 = $95.45.
- −110 on $11: `odds.profit(-110, 11)` = 11 × 100 ÷ 110 = $10.
- +120 on $100: `odds.profit(120, 100)` = $120; payout $220 (same as the `payout` story).
- −110 on $100: `odds.profit(-110, 100)` = 90.909 → $90.91; payout $190.91 (same as the `payout` formula and lesson 1).
- 63 > 62.5 → Over 62.5 wins; 63 < 64.5 → Over 64.5 loses.
- 4.5 receptions: 5 > 4.5 Over, 4 < 4.5 Under. Lose by 3: +3.5 → wins by 0.5; +3 → exactly level → push (same as lesson 8's quiz).
- Hit/miss rules match `app/src/grading.js`: `gradeVsLine` gives push only on a whole-number line and 'no-data' for a missing stat; `historicalRecord` hit rate = hits ÷ (hits + misses).

## Files
- `app/src/glossary.js` (five entries, three fields each, plus the math comment)
- `app/index.html` (rebuilt with `node app/build.js`, not hand-edited)
- new `app/test/t54c-line-stake-payout-words.test.js`

## Acceptance checks
1. When I open Learn → Betting 101 → lesson 1 and tap the underlined **stake**, the help sheet shows "The exact meaning", "Common mix-up" and "Related words". When I tap **Payout** under Related words, Payout's sheet opens and also shows all three sections.
2. When I open a demo card on Best Props (Learn → Props) and expand it, tapping **.5 line** under "What needs to happen" shows the three new sections for Half-point line. Tapping **wins** next to "Hit" shows them for Hit / miss, and tapping **Hit rate** under Related words opens the Hit rate sheet exactly as before.
3. When I open the Glossary tab and tap each of the five words, I see all three new sections. The short meaning, story, "On this screen", rule and the Payout formula read exactly as before (the E6 "existing text unchanged" test passes with no edits).
4. When I search the Glossary tab or library search for "line", "hook", "stake", "payout", "hit" or "miss", I get the same results as before (search only reads term, aliases and short meaning).
5. When I view the Stake sheet at 320px, the page doesn't scroll sideways. Using only the keyboard, I can Tab to each Related word and open it with Enter.
6. The numbers in the new text match the app's own math (tests pin them, list above). There are no promise words (`plain.bannedIn` finds none), and every existing test passes with no edits to old expected values.

## Tests to add (`app/test/t54c-line-stake-payout-words.test.js`)
Copy the shape of `app/test/t54-bet-type-words.test.js` and `app/test/t54-tester.test.js` with `FIVE = ['line', 'half-point', 'stake', 'payout', 'hit-miss']`:
- For the five keys: `technical` and `misconception` are strings longer than 20 characters and within the size limits. `related` has 2+ keys, and each one is a real glossary key, not the word itself, with no repeats. None of the related lists includes `pass`.
- `render.renderHelpEntry(key)` shows the three headings in E6 order (after "On this screen" and the story, before the video note), with the related words in the listed order.
- Number checks: build each number from `odds.profit` / `odds.formatMoney` and assert that the text contains it:
  - "$45.45" and "$95.45" in `stake.technical`;
  - "$11", "$10" and "$45.45" in `stake.misconception`;
  - "$220", "$190.91" and "$90.91" in `payout.technical`;
  - "$190.91" and "$90.91" in `payout.misconception`.
  - Also assert `grading.gradeVsLine(63, 62.5, 'over') === 'hit'`, `gradeVsLine(63, 64.5, 'over') === 'miss'`, `gradeVsLine(5, 4.5, 'over') === 'hit'`, `gradeVsLine(4, 4.5, 'over') === 'miss'` and `gradeVsLine(3, 3, 'over') === 'push'`, so the examples match the app's grading.
- Text hygiene (same as the T54 tester):
  - any text with a price or a digit-.5 line says "made-up";
  - no real team names (check against `app/src/teams.js`);
  - typographic "−" for minus prices;
  - no "undefined", "NaN" or double spaces;
  - every text ends with "." or ")".
- Banned-word check with `plain.bannedIn`.
- Search unchanged: strip the three new fields from the five words, then compare the Glossary-tab filter and `library-search` results for "line", "hook", "stake", "payout", "hit", "miss".
- Untouched: `break-even`, `hit-rate` and `pass` still have no `technical`, `misconception` or `related` field. T54b's five entries are byte-identical to before this change.
- Browser test, served locally with `app/test/serve.js` with outside requests blocked as in T54: checks 1, 2 and 5 at 320 / 390 / 1280, plus a double-click on a new Related word, which should open only one sheet (T49 behaviour).

## Size limits
- 15 new fields (10 text, 5 related lists). Each `technical` is ≤ 320 characters and each `misconception` ≤ 220 characters, the same limits as T54/T54b. The starting text fits: about 230–285 and 170–215 characters.
- `app/index.html` grows by under 4 KB. No new JS file and no CSS change.

## What must NOT change
- Any existing glossary text, aliases, examples or formulas, or any other entry. In particular, this task doesn't touch Nebula's approved Break-even, Hit rate and Pass text at all. Hit rate may appear as a Related word, the same way T54 already does with Break-even, but its own entry stays as it is.
- The T54b, T54, T48 and E6 entries.
- `render.js`, `ui.js`, `grading.js`, `library-search.js`, `index.template.html`, lessons, styles, the labels on Calculators / slip / Our Slip, picks, grades, backtest numbers and data files. No layout, search or data change. No network and no new data source.

## Open questions (safe defaults; build can go ahead)
1. **"Payout" word on profit labels.** On Calculators ("Profit if it hits") and the parlay builder ("Profit if all hit"), the underlined word opens Payout, but those numbers are profit only. Default: don't change any label in this task. The new "Common mix-up" text explains total back vs profit, so the sheet stays correct. Other options: (b) a later small task where Dahlia (Designer) decides whether those labels get their own "Profit" word; (c) leave it as it is for good.
2. **Different-role games in Hit / miss.** Cards also list games where the player had a different role, and those don't count toward the hit rate. Default: leave this out of Hit / miss to keep it short (the card already says so). Other options: (b) add one sentence; (c) put it in the Hit rate word later. Hit rate is Nebula's approved text, so this one would need her OK.
3. **Words still without the sections** (Sportsbook, Snapshot, Capture time, Bankroll, Backtest, Projection, Estimated edge, Opening/Closing line…). Default: not in this task. They can be a T54d with the same pattern. Sportsbook goes separately because its text touches the BetMGM labeling rule.
