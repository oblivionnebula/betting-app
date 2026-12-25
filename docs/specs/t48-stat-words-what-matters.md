# T48 — "What matters" for the five player-stat words (glossary)

Paige (Planner), 2026-12-25. Source: BRIEF §6 ("Explain why each stat matters in the selected market") and BOARD T3 ("still missing: 'why this stat matters' per market"). Needs no answer from Nebula: it only fills in the optional glossary sections that already exist (E6: "The exact meaning", "Common mix-up", "Related words") for five words that don't have them yet. No new screen, no new layout, no data, no new wording format.

## What changes, in plain words
Today, tapping **Passing yards**, **Rushing yards**, **Receiving yards**, **Receptions** or **Anytime touchdown** (on Learn → Props cards, in lessons, or in the Glossary tab) shows only the short meaning, story, "On this screen" and rule. Fourteen other words (push, juice, CLV…) also show "The exact meaning", "Common mix-up" and tappable "Related words". These five prop words get the same three sections, so a learner sees how the stat is counted and what actually drives it (throws, carries, how often he's thrown to), not just last game's number. This is the "why this stat matters" piece; it points to Betting 101 lessons 17–20 by number in plain text (no new links).

## Exact change
`app/src/glossary.js` only: add `technical`, `misconception` and `related` to the five entries. Starting text (Tia, the Teacher, may tighten words; facts and numbers must stay):

| key | technical ("The exact meaning") | misconception ("Common mix-up") | related |
|---|---|---|---|
| `passing-yards` | Yards gained on the QB's completed passes, from the line of scrimmage to where the catcher is stopped, so running after the catch counts. Incomplete passes count 0. In official stats a sack doesn't lower the QB's passing yards. | One huge game can pull his average up a lot. Look at a usual game (the middle one) and how often he throws, not just the average (Betting 101 lessons 17 and 20). | `qb`, `over-under`, `line` |
| `rushing-yards` | Yards gained on running plays, from the line of scrimmage to where the runner is stopped. Yards lost count as minus, so a game can end below zero. QB scrambles and kneel-downs count as the QB's rushing yards. | Rushing yards mostly follow carries. When a starter is out, his backup's carries and his line can jump quickly (Betting 101 lesson 19). | `rb`, `qb`, `line` |
| `receiving-yards` | Yards on passes the player catches, from the line of scrimmage to where he's stopped, so running after the catch counts. A catch behind the line can be negative. Passes thrown to him that he doesn't catch count 0. | Last game's yards say less than how often the ball is thrown to him (targets) and his role. One long catch can make his average look bigger than a usual game (Betting 101 lessons 17 and 18). | `receptions`, `wr`, `te` |
| `receptions` | Each pass the player catches counts as one, whatever the yards, even a catch for a loss. A catch on a two-point try doesn't count. | Receptions and receiving yards are different bets. A player with lots of short catches can go over his catches line and under his yards line in the same game. | `receiving-yards`, `wr`, `te` |
| `anytime-td` | Wins if the player scores a rushing or receiving touchdown. A touchdown pass counts for the player who catches it, not the QB who throws it. A two-point conversion isn't a touchdown. Whether a return or defensive touchdown counts depends on the sportsbook's rules. | Plus odds don't make it a bargain. +200 needs about 33.3% to break even, and most players don't score in most games. | `plus-odds`, `break-even`, `prop` |

Then run `node app/build.js` so `app/index.html` picks it up.

## Files
- `app/src/glossary.js` (five entries, three fields each)
- `app/index.html` (rebuilt, not hand-edited)
- new `app/test/t48-stat-words.test.js`

## Acceptance checks
1. When I open Learn → Props, open a card's "Show me more" and tap **Receiving yards**, the help sheet shows "The exact meaning", "Common mix-up" and "Related words" with Receptions, WR, TE; tapping **Receptions** opens that word's sheet.
2. When I open the Glossary tab and tap each of the five words, I see all three new sections; the short meaning, story, "On this screen" and rule read exactly as before (the E6 "approved text unchanged" test passes with no edits).
3. When I search the Glossary tab or library search for "yards", "catch" or "touchdown", I get the same results as before (search only reads term, aliases and short meaning).
4. When I view a sheet at 320px, the page doesn't scroll sideways, and with the keyboard only I can Tab to each Related word and open it with Enter.
5. The "+200 needs about 33.3%" sentence matches `odds.formatPct(odds.breakEven(200))` (test pins it). No promise words (`plain.bannedIn` finds none in the new text).
6. Every existing test passes with no edits to old expected values.

## Tests to add (`app/test/t48-stat-words.test.js`)
Fields present and >20 chars for the five keys; related keys real, not self, not repeated, ≥2; `renderHelpEntry` shows the three headings for each; the 33.3% check; banned-word check; browser check (served locally, outside requests blocked as in T43) for checks 1 and 4 at 320/390/1280.

## What must NOT change
- The prop card breakdown (Nebula's format: In plain English · The price · Why .5? · One-line rule) in `props-real.js`, and the Grade / Why / Watch out lines from the grader.
- Any existing glossary text, aliases, or other entries; `render.js`, `ui.js`, `library-search.js`, styles.
- Any pick, grade, backtest number, data file, or lesson text. No network, no new data source.
