# T54 — "Exact meaning / Common mix-up / Related words" for the six basic bet words (glossary)

Paige (Planner), 2026-12-28. Source: BRIEF §6 ("Teach spreads, moneylines, totals, props … through short examples"), BRIEF §8 ("'?' help everywhere"), and the education roadmap §5 "Expanded glossary" (`docs/specs/improvements-12.md`, E6). Same pattern as T48 (`docs/specs/t48-stat-words-what-matters.md`). Needs no answer from Nebula: it only fills in the optional glossary sections that already exist for six words that don't have them yet. No new screen, layout, data, link or wording format.

## What changes, in plain words
Today, tapping **Moneyline**, **Spread**, **Total (over/under)**, **Parlay**, **Leg** or **Combined odds** shows only the short meaning, story, "On this screen" and rule. Nineteen other words (push, juice, CLV, the five player-stat words from T48…) also show "The exact meaning", "Common mix-up" and tappable "Related words". These six are the words a beginner meets first, on the Games page, in Betting 101 lessons 2, 3, 5, 15 and 16, and on the Calculators parlay builder. They get the same three sections: how the bet is graded and the most common beginner mistake. Lessons are named by number in plain text (no new links).

## Exact change
`app/src/glossary.js` only: add `technical`, `misconception` and `related` to the six entries. All examples use made-up teams (Team A / Team B) and made-up prices. Starting text (Tia, the Teacher, may tighten words; facts and numbers must stay):

| key | technical ("The exact meaning") | misconception ("Common mix-up") | related |
|---|---|---|---|
| `moneyline` | You win if your team wins the game. The final margin doesn't matter, and overtime counts. What happens if the game ends in a tie depends on the sportsbook's rules. | The team more likely to win isn't automatically the better bet. A made-up −300 favorite needs 75.0% to break even: it has to win 3 games out of 4 just to come out even (Betting 101 lesson 2). | `minus-odds`, `plus-odds`, `spread`, `break-even` |
| `spread` | Add the spread to that team's final score, then compare with the other team. Made-up final: Team A 24, Team B 21. Team B +3.5 → 21 + 3.5 = 24.5, more than 24, so it wins. Team A −3.5 needed to win by 4 or more, so it loses. On a whole-number spread like −3, winning by exactly 3 is a push. | Winning the game isn't the same as winning the spread bet. In that made-up game Team A won, but Team A −3.5 still lost (Betting 101 lesson 3). | `half-point`, `push`, `moneyline`, `line` |
| `total` | Add both teams' final scores, overtime included, and compare with the line. Made-up line 44.5: a 24–21 final is 45 points, so Over wins. On a whole-number total like 45, a 45-point final is a push. | It doesn't matter who scores or who wins. A 45–0 blowout and a 23–22 close game are both 45 points. | `over-under`, `half-point`, `push`, `line` |
| `parlay` | The legs' decimal odds are multiplied to get one price, and for legs from different games their chances multiply too, so the chance every leg wins drops fast. Made-up example: two −110 legs pay about +264, which needs 27.4% to break even. | A bigger payout isn't a better deal. Every leg has the sportsbook's cut built in, and a parlay stacks those cuts, so more legs usually means a bigger edge for the book (Betting 101 lessons 5 and 15). | `leg`, `combined-odds`, `correlation`, `juice` |
| `leg` | A leg is one bet inside a parlay, with its own side, line and price. The parlay wins only if every leg wins. In this app's practice parlay, a leg that pushes drops out and the combined odds shrink. | Legs' chances aren't added up, they're multiplied. Say four made-up legs are each a true 50/50 coin flip: all four win only 6.25% of the time, about 1 ticket in 16 (Betting 101 lesson 5). | `parlay`, `combined-odds`, `correlation` |
| `combined-odds` | Turn each leg's American odds into decimal odds (stake included), multiply them, then turn the result back into American odds. Break-even for the combined price = 1 ÷ the combined decimal odds. | Combined odds assume the legs are separate. Legs from the same game can move together, so the real chance every leg wins can be higher or lower than the math says (Betting 101 lesson 16). | `parlay`, `leg`, `correlation`, `break-even` |

Then run `node app/build.js` so `app/index.html` picks it up.

Where the numbers come from (Bianca: put these in a short comment above the six entries, like lessons.js does):
- −300: 300 ÷ 400 = 75.0% (`odds.formatPct(odds.breakEven(-300))`).
- −110 → decimal 1.90909; 1.90909² = 3.64463 → +264.46; 1 ÷ 3.64463 = 27.44% → 27.4% (same numbers as lesson 5 and the `combined-odds` story).
- 0.5⁴ = 0.0625 = 6.25% (same as lesson 5's example).
- 24 + 21 = 45 > 44.5; 21 + 3.5 = 24.5 > 24; 24 − 21 = 3 < 4.

## Files
- `app/src/glossary.js` (six entries, three fields each, plus the math comment)
- `app/index.html` (rebuilt with `node app/build.js`, not hand-edited)
- new `app/test/t54-bet-type-words.test.js`

## Acceptance checks
1. When I open Learn → Games, open a game card's "Show me more" and tap the **Spread** heading (or **Total (over/under)**, or **Moneyline**), the help sheet shows "The exact meaning", "Common mix-up" and "Related words"; tapping **Push** under Related words opens Push's sheet.
2. When I open the Glossary tab and tap each of the six words, I see all three new sections, and the short meaning, story, example, "On this screen", rule and formula read exactly as before (the E6 "existing text unchanged" test passes with no edits).
3. When I search the Glossary tab or library search for "spread", "parlay", "odds" or "total", I get the same results as before (search only reads term, aliases and short meaning).
4. When I view the Parlay sheet at 320px, the page doesn't scroll sideways, and with the keyboard only I can Tab to each Related word and open it with Enter.
5. The numbers in the new text match the app's own math (tests pin them): "75.0%" = `odds.formatPct(odds.breakEven(-300))`; "+264" and "27.4%" from `parlay.toDecimal(-110)` squared; "6.25%" = 0.5⁴. No promise words (`plain.bannedIn` finds none in the new text).
6. Every existing test passes with no edits to old expected values (the T48 "same search results" test only strips T48's five words; it must still pass as is).

## Tests to add (`app/test/t54-bet-type-words.test.js`)
- For the six keys: `technical` and `misconception` are strings longer than 20 characters; `related` has 2+ keys, each a real glossary key, not the word itself, no repeats.
- `render.renderHelpEntry(key)` shows the three headings, in the same order as E6 (after the story, before the video note).
- The number checks in acceptance 5, and that each example says "Made-up" or uses Team A / Team B (no real team names in the new text: check against the team names the app already knows in `app/src/teams.js`).
- Banned-word check with `plain.bannedIn`.
- Search unchanged: same pattern as the T48 test (strip the three new fields from the six words, compare Glossary-tab filter and `library-search` results for "spread", "parlay", "odds", "total").
- Browser (served locally with `app/test/serve.js`, outside requests blocked as in T43): checks 1 and 4 at 320 / 390 / 1280.

## Size limits
- About 18 new text fields; each `technical` ≤ 320 characters, each `misconception` ≤ 220 characters (the longest existing ones, CLV and hold, are about this size).
- `app/index.html` grows by under 4 KB. No new JS file, no CSS change.

## What must NOT change
- Any existing glossary text, aliases, examples, formulas or other entries — in particular Nebula's approved Break-even, Hit rate and Pass text, which this task does not touch at all.
- `render.js`, `ui.js`, `library-search.js`, `games.js`, `parlay.js`, styles, lessons, picks, grades, backtest numbers and data files. No network, no new data source.

## Open questions (safe defaults; build can go ahead)
1. **Tie on a moneyline.** NFL ties are rare but happen. The text doesn't say what a sportsbook does with a tie; it says "depends on the sportsbook's rules". Default: keep it that general (we don't state a rule we haven't checked for every book). Other options for Nebula: (b) say "usually refunded like a push" once Rae checks the BetMGM house rule; (c) drop the tie sentence.
2. **Also add these sections to Over/Under, Odds, Minus odds, Plus odds and Prop?** Default: not in this task (keeps it small and reviewable). They can be a follow-up T54b with the same pattern if this one reads well.
3. **Break-even, Hit rate and Pass** use Nebula's approved text. Default: leave them without the new sections, so nothing is added next to her approved wording without her say. Options: (b) Nebula wants them filled in too (Paige writes a draft for her to approve); (c) never.
