# Spec E17: Research Classroom (Betting 101 lessons 21–22 + record labels)

**What:** teach beginners how to read a track record, using our own honest story: **we tested real rules on real games and none passed.** Then label every record on Results, Backtest and Lab so nobody mistakes a look-back for a pick made in advance. From `docs/specs/improvements-12.md` §9. **Who:** beginners, and Nebula on camera.

**Two tasks, build in order:**
- **E17a** = lessons 21 "Testing a betting rule" + 22 "Reading a track record" (text, one tiny label option on the example box, tests).
- **E17b** = a Backtest / Live paper pick label on every record on Results, Backtest and Lab, plus fixes to the few sentences there that the labels would contradict.

**Where each topic goes (no repeats):**

| Topic | Where |
|---|---|
| Out-of-sample, overfitting, counting every try | Lesson 21 (new) |
| ROI and units, odds ranges, likely range of a win % | Lesson 22 (new) |
| Sample size | Lesson 17 teaches it. Lesson 22 points there and only shows how a range shrinks as bets grow |
| CLV | Lesson 11 teaches it. Lesson 22 points there and shows our own line-movement count |
| Hot streaks drifting back | Lesson 12 already. Not repeated |
| The three labels | Lesson 22 bullet 1, and the Results screen (E17b) |

"Odds ranges" is read here as grouping a record by price, such as big favorites vs underdogs. The "likely range" of a win % (already on the Backtest screen) is covered too.

**Ground rules (same as E14):** 3–5 bullets of at most 140 visible characters, one Rule, optional 3-question quiz, "why" at most 120 characters, Done works without the quiz. `video: null`, no `tool`, no `exercise`, no heading, no "Advanced" label. Append as `LESSONS[20]` and `LESSONS[21]`. `COMING_SOON` stays `[]` with its E10 comment. `[[key|word]]` links only in `explain`, existing glossary keys only. No "lock", "guarantee", "free money", "sure thing", "can't lose", also as substrings (avoid "block", "clock", "unlock"). No team, player or sportsbook names. No EndzoneAPI, no network.

**Numbers:** every real number below is in `DECISIONS.md` (source table at the end) or is arithmetic on those numbers, shown in the math comments. They are dated, finished tests, so a weekly refresh doesn't change them. Type them as plain text; **don't read them from app data**. Quiz numbers are invented and say "Made-up".

---

## E17a — the lessons

### Small code change first
`lesson-view.js` prints "Example — made-up prices" above every example. That would be false here. Use an optional field:
`esc(l.example.label || 'Example — made-up prices')`.
Both new lessons set `example.label: 'Our own results — real tests, practice only'`. Lessons 1–20 don't set it and look the same. Also update the top comment in `lessons.js` ("Every price is made up") to say lessons 21–22 quote our own tests from DECISIONS.md.

### Lesson 21 — `id: 'testing-rules'`, title `Testing a betting rule`, minutes `3`
Math comment for the file:
`// Lesson 21 (E17a). Example = our own real tests, DECISIONS.md 2026-11-28 (model search, and round 2). Quiz numbers invented.`
`//   Round 1: 7 rules, 0 passed. Wong teaser, single legs (not whole bets): 76.4 − 73.85 = 2.55 points above break-even, but p 0.10 (bar: under 0.007) and one season = 46% of profit.`
`//   Round 2: 6 rules run, 6 lost money. Closest 51.2% vs about 51.9%: 51.9 − 51.2 = 0.7 points short. 7 + 6 = 13 rules, 0 passed.`
`//   Quiz: 20 × 5% = 1.`
- explain:
  1. `A backtest plays a betting rule on past games. It shows what would have happened, not what will happen.`
  2. `Write the rule down before you see any results. Changing it afterward until it looks good is called overfitting.`
  3. `An overfit rule learned the luck in old games. It's like memorizing last year's test: perfect score then, no help on a new one.`
  4. `So test it on games it has never seen (out-of-sample). The fairest check of all: picks saved before kickoff.`
  5. `Try enough rules and one will look good by luck. So count every try, and show the ones that failed too.`
- links: none. (The glossary "Backtest" entry still says "Coming with the Backtest screen"; see Follow-ups.)
- example.title: `Two rounds of tests we ran, as of Nov 28, 2026: none passed`
- example.lines:
  1. `Round 1: 7 rules, written down first, then tested, mostly on 2016–2025 games. None passed.`
  2. `The best-looking one: its single legs won 76.4% and needed 73.85%. It still failed: one season made 46% of the profit, and a gap that small could be luck.`
  3. `Round 2: 6 more rules, also written first. All 6 lost money. The closest won 51.2% and needed about 51.9%.`
  4. `7 + 6 = 13 rules, 0 passed. So we have no proven edge, and we say so. A failed test isn't a broken test: it did its job.`
- rule: `Write the rule first, test it on new games, and count every try.`
- quiz (answers 2, 1, 0):
  1. `What is overfitting?` — [`Betting too much on one game`, `Testing a rule on too many games`, `Changing a rule until it looks good on old games`*] — why `It fits the luck in the old games, so it usually falls apart on new ones.`
  2. `Made-up: you test 20 useless rules. Each has a 5% chance of looking good by luck. About how many will look good?` — [`None`, `About 1`*, `All 20`] — why `20 × 5% = 1. Try enough rules and luck alone makes one look good.`
  3. `Made-up: a rule won 60% on the games it was built from, then 50% on new games. Which number do you trust more?` — [`50%, from games it had never seen`*, `60%, because it's higher`, `55%, the average of the two`] — why `The rule was shaped to fit the old games. Only new games test it fairly.`

### Lesson 22 — `id: 'reading-records'`, title `Reading a track record`, minutes `3`
Math comment:
`// Lesson 22 (E17a). Example = our own real backtests, DECISIONS.md 2026-11-27 (Median Gap v2 and v3). Quiz numbers invented.`
`//   v2: 50 ÷ 99 = 50.505% → 50.5%. Needed 53.5% (−115: 115 ÷ 215 = 53.49%). −552 ÷ (99 × 100 = 9,900) = −5.576% → −5.6%. −552 ÷ 100 = −5.52 units.`
`//   v2 range: 1.96 × √(0.50505 × 0.49495 ÷ 99) = 1.96 × 0.05025 = 0.0985 → 40.7% to 60.4% → 41–60%.`
`//   v3: 21 ÷ 40 = 52.5%. Range: 1.96 × √(0.525 × 0.475 ÷ 40) = 1.96 × 0.07896 = 0.1548 → 37.0% to 68.0% → 37–68%.`
`//   Line moves, v2: 46 our way, 27 against (46 + 27 = 73; the other 99 − 73 = 26 didn't move).`
`//   Quiz 1: −200 BE 200 ÷ 300 = 66.7%, $100 wins $50: 60 × 50 − 40 × 100 = 3,000 − 4,000 = −1,000. Quiz 2: 150 ÷ (50 × 100) = 3%.`
`//   Quiz 2 mix-ups: 150 ÷ 100 = 150% (one bet, not all 50); 150 ÷ 100 = 1.5 is units, not %.`
- explain:
  1. `First ask what kind it is: a backtest (past games), hypothetical (made-up), or a live paper pick (saved before kickoff, no money bet).`
  2. `Compare win % with the [[break-even|break-even]] %, and split by odds range: big favorites must win more often than underdogs to pay off.`
  3. `[[roi|ROI]] = profit ÷ money bet. [[unit|Units]] = profit ÷ your usual bet size. They tell you if the record paid.`
  4. `Every win % has a likely range around it. Few bets = a wide range, so it proves little (more on small samples in lesson 17).`
  5. `Did the [[line|line]] move our way after the pick? That's a good sign for the price ([[clv|CLV]], lesson 11), not proof the rule works.`
- example.title: `Our receiving-yards rule, Median Gap v2: a backtest from Nov 27, 2026, $100 a bet`
- example.lines:
  1. `50 won, 49 lost: 50 ÷ 99 = 50.5%. It needed 53.5%. More wins than losses, and still not enough.`
  2. `Money: down $552 on 99 × $100 = $9,900 bet. ROI: −552 ÷ 9,900 = −5.6%. In $100 units: −5.52.`
  3. `Likely range: about 41–60%. That includes 53.5%, so 99 bets can't settle it either way.`
  4. `Next version, v3: 21–19 = 52.5%, down $74. All 40 bets were already in v2's test, so none are new. Range: about 37–68%. Also not proven.`
  5. `For v2 the line moved our way 46 times and against us 27. A good sign for the price, but the bets still lost money.`
- rule: `Ask what kind of record it is, what it needed, and how many bets. Then look at the win %.`
- quiz (answers 2, 0, 1):
  1. `Made-up record: 60 wins, 40 losses, every bet $100 at −200. Did it make money?` — [`Yes: it won more than half`, `It came out even`, `No: it's down $1,000`*] — why `−200 needs 66.7%. 60 × $50 = $3,000 won, 40 × $100 = $4,000 lost: down $1,000.`
  2. `Made-up: you're up $150 after 50 bets of $100 each. What is the ROI?` — [`3%`*, `150%`, `1.5%`] — why `$150 ÷ (50 × $100) = 150 ÷ 5,000 = 3%.`
  3. `Which of these is a live paper pick?` — [`A rule replayed on last season's games`, `A pick saved before kickoff and graded after, with no money bet`*, `A made-up example in a lesson`] — why `It was saved before anyone knew the score. The first is a backtest; the last is hypothetical.`

### Files and tests (E17a)
- `app/src/lessons.js`, one line in `app/src/lesson-view.js`, then `node app/build.js`.
- New `app/test/research-lessons.test.js` and fixture `app/test/fixtures/lessons-before-e17a.json` (copy of `LESSONS` 1–20 before the change; `slice(0, 20)` must deep-equal it).
- Move the pinned counts: 20 → 22 lessons, 60 → 66 quiz slots, "of 20" → "of 22", last lesson `matchup-home-away` → `reading-records`, `NO_VIDEO` gets both ids. Files: `lessons`, `quiz-content`, `quiz-browser`, `advanced-lessons`, `line-movement-lessons`, `parlay-lessons`, `prop-lessons`, `prop-lessons-e14b`, `e12-tester`, `e14a-tester`, `e14b-tester`, `ev` (grep `of 20`, `, 20)`, `matchup-home-away`). Run the whole suite, since library search now finds the new lessons too.
- Recompute every number in the two math comments. Check that each DECISIONS number below appears in both `DECISIONS.md` and the lesson.

### Acceptance checks (E17a)
1. When I open Learn > Start here, I see 22 rows. Rows 1–20 are as before; 21–22 read "Testing a betting rule · 3 min" and "Reading a track record · 3 min", with no video chip, heading or "Advanced" label.
2. When I open lesson 20, "Next lesson" goes to 21 ("Lesson 21 of 22"), then 22, which has no "Next lesson" and shows the end-of-course note.
3. When I open lessons 21 and 22, the example box says "Our own results — real tests, practice only" and the words "made-up prices" don't appear above it. Lessons 1–20 still say "Example — made-up prices".
4. When I read lesson 21, it says plainly that none of the 13 rules passed and that we have no proven edge. When I redo lesson 22's math by hand I get 50.5%, −5.6%, −5.52 units, 41–60% and 37–68%.
5. When I tap "Mark as done" on 21 without the quiz, then score 2 of 3 on 22's quiz, mark it done and reload, both are still Done, 22 shows "quiz 2/3", and other saved lessons are untouched. With storage blocked, both work for the visit.
6. When I tap the underlined words in lesson 22, I see the Break-even, ROI, Unit, Line and CLV sheets. At 390px nothing scrolls sideways, the 1-800-GAMBLER footer is there, nothing new is requested from the network, and `node --test` passes.

---

## E17b — the labels

### What each record truthfully is
Read from `app/src/results.js`, `scripts/build_app_data.py`, `scripts/gamelines_week.py` and `backtests/game_lines_v1.py`. Counts come from data and may change, so label by section, never by count.

| Screen | Record on screen today | Label | Why |
|---|---|---|---|
| Results | "Locked before kickoff" cards (`results.forward`, Broncos @ Steelers receiving yards) | **Live paper pick** | Made at 2:45am PT Nov 27 (`BOARD.md` T14); kickoff was noon PT. Still shows "Waiting for the final" (see Follow-ups) |
| Results | "Look-back: this week's holiday games" cards (`results.lookback`) | **Backtest** | Graded afterward "as if before kickoff". DECISIONS 2026-11-27 calls it a look-back test |
| Results | "Game lines: week N" card (`results.gamelines_lastweek`) | **Backtest** (the least obvious one) | The rule was written earlier (Nov 27), but this record is recalculated after the games at closing lines. No list of these picks was saved before kickoff, so it can't be called a live paper pick |
| Backtest | "Most likely (favorites)" card, all its price rows (`mostLikely`) | **Backtest** | Favorites 2016–2025 at closing prices, counted afterward |
| Backtest | Every rule card (`backtests`): Last-5, Median Gap v2, Median Gap v3, Game-line v1 spread / total / moneyline, League baseline | **Backtest** | All replayed on past games. The baseline is a blind "every Over" count on past games |
| Lab | "Best so far" in the goal card (`lab.best`, Median Gap v3) | **Backtest** | Same v3 backtest. The 55% / 200-bet goal next to it is a target, not a record |
| Lab | "Every test we've run" table (same `backtests` rows) | **Backtest**, one label above the table | Every row is a backtest |
| Lab | "Game-line model by season" table (`lab.gamelines`) | **Backtest**, one label above the table | Model v1 replayed, 2023 to 2026 week 10 |

**Hypothetical:** no record on these three screens is hypothetical, so that label appears on no card. It is only explained. Don't invent a record to fill it. "What we test next" in the Lab is a to-do list, not a record: no label.

### What to build
- In `app/src/results.js`, one helper `kindHtml('backtest' | 'paper')` → `<p class="kind-row"><span class="chip chip-kind" data-kind="backtest">Backtest</span></p>` (or `data-kind="paper"`, "Live paper pick"). Put it first inside every record card, above the title row, and directly above each Lab table. In the Lab goal card, put it directly above the "Best so far" line.
- Style `.chip-kind`: neutral outline, normal text color. Never green or red, so it can't be read as won/lost, and visibly different from the grey "Waiting for the final" chip. Not a button.
- The label is set in code per section. No new data fields; `scripts/` and data files don't change.
- Results, under the opening line, one `.learn` box titled "What the labels mean", 3 bullets:
  - `Backtest: a rule played on games that were already over.`
  - `Live paper pick: saved before kickoff. No money bet.`
  - `Hypothetical: made-up numbers, like lesson examples. None on this page.`
- Backtest, added to the existing "What this means" box as its own paragraph: `Every record on this page is a Backtest: worked out after the games. No bets were made. None has proven an edge.` (True today; if a rule ever passes, DECISIONS.md will say so and this line must change with `MODEL_PROVEN`. Show "None has proven an edge." only while `plain.MODEL_PROVEN` is false.)
- Game lines card, one small sentence under the label: `Worked out after the games, using the closing lines.`

**Sentences that would contradict the labels** (wording fixes only):

| Where | Today | Change to |
|---|---|---|
| `results.js`, Results opening line | "Every pick we flag is saved before kickoff and graded after, wins and losses. Practice only: no real money." | `Some picks were saved before kickoff; others were worked out after the games. The label on each card says which. Practice only: no real money.` |
| Template, Results intro bullet 1 | "Our practice picks, saved before kickoff and graded after." | `Our practice picks. The label on each card says how it was made.` |
| `results.js`, Backtest opening line | "Every rule we've tested, including the ones that failed." | `Rules we've tested, including ones that failed.` (the rest of the line stays) |
| Template, Backtest intro bullet 1 | "Every rule we tested on past games, including the ones that failed." | `Rules we tested on past games, including ones that failed.` |
| `results.js`, Lab table heading | "Every test we've run" | `Rules we've tested` |
| Template, Lab line under the title | "Every backtest, by season." | `Our backtests, by season.` |
| Template, Lab intro bullet 1 | "Owner's view: every test we've run and how close we are." | `Owner's view: rules we've tested and how close we are.` |

"Every" goes because it isn't true: the 13 rules in lesson 21 and the football read are not on these screens (Q1). Intro bullets must stay within the 14-word limit in `intros.test.js` (all of these do).

### Files and tests (E17b)
- `app/src/results.js`, `app/src/index.template.html`, `app/src/styles.css`, then `node app/build.js`. If `results.js` needs `plain.js`, pass it in through the module wrapper and check that `plain.js` loads first in `SCRIPTS`.
- New `app/test/record-labels.test.js`, using the frozen fixture data plus small made-up inputs. Dahlia checks the chip at 320 and 390px.
- Build after tonight's data refresh is committed, so `app/index.html` is rebuilt once from the new data.

### Acceptance checks (E17b)
1. When I open Progress > Results, every record card has exactly one label: the "Locked before kickoff" cards say "Live paper pick"; the look-back cards and the "Game lines: week N" card say "Backtest".
2. When I open Progress > Backtest, the "Most likely (favorites)" card and every rule card say "Backtest", and the number of labels equals the number of cards. The same holds when a test adds or removes a rule.
3. When I open the app with `#lab`, the "Best so far" record and both tables each have one "Backtest" label; the "What we test next" list has none.
4. When I look for "Hypothetical", I find it only in the "What the labels mean" box on Results, not on any card.
5. When I read Results, Backtest and Lab, I no longer see "Every pick we flag", "Every rule we", "Every test we've run" or "every test we've run". Every W–L, %, $ and verdict is identical to before (compare with the labels stripped out).
6. At 320px and 390px nothing overlaps or scrolls sideways, the label is neither green nor red, the 21+ / 1-800-GAMBLER footer is unchanged, and `node --test` passes.

---

## Where each real number comes from

| Number | DECISIONS.md | Double-checked against |
|---|---|---|
| Round 1: 7 rules, test window 2016–2025, none passed, bar p < 0.007; 76.4% vs 73.85%, p 0.10, one season = 46% of profit | 2026-11-28, Model search | Rule count, window, bar and 73.85% match `research/model-research-2026-11-28.md`. **76.4%, 0.10 and 46% can't be checked: the results file is on another branch, not here** |
| Round 2: 6 rules, all lost money, closest 51.2%, break-even about 51.9% | 2026-11-28, round 2 | `backtests/round2_report.md`: match |
| v2: 99 bets, 50–49, 50.5%, needed 53.5%, −$552, line moves 46 vs 27 | 2026-11-27 | `backtests/median_gap_v2_results.json`: match, incl. ROI −5.6% and range 40.7–60.4% |
| v3: 40 bets, 21–19, 52.5%, −$74 | 2026-11-27 | `backtests/median_gap_v3.py` payout math (21 × 86.96 − 1,900 = −73.9): match |

No number disagrees between DECISIONS, the reports and the screens. Three gaps, none blocking:
1. Round 1's result numbers can't be double-checked in this branch (see the table).
2. Round 2 wording: DECISIONS says "6 rules pre-registered… rain (#6) skipped". The pre-registration listed 7 ideas, skipped 1 and ran 6. The lesson says 6.
3. The football read's results (`backtests/w2_report.md`, v1.2 report: all 6 tests failed) were never written into DECISIONS.md, so the lessons don't use them.

## Questions for Nebula (none blocks E17a or E17b)
- **Q1: Show the missing failed tests on the Backtest screen?** Lesson 21's 13 rules and the football read aren't there. a) No, just stop saying "every" (default). b) Yes, add a card for each (separate task). c) Add one line: "More rules tested, none passed".
- **Q2: Median Gap v3 has a green "Promising, not proven" chip, but it lost money (−$74) and missed its 53.5%.** a) Leave it (default). b) Make the chip grey and say "Not proven". c) Make it red and say "No edge", like the others.
- **Q3: Label records on other screens too (UFC favorites, Our Slip practice parlay, My Practice Bets)?** a) No, only these three screens (default). b) Yes (separate task).
- **Q4: Make the labels tappable, opening lesson 22?** a) No (default). b) Yes (separate task).

Already pending, don't re-ask: "Advanced" label, headings for lesson groups, videos for lessons 11+.

## Follow-ups for the Manager (not in these slices)
- The Broncos–Steelers paper picks still say "Waiting for the final", though the game was Nov 27. Grading them uses free nflverse stats (board task T14). The label is right either way.
- Median Gap v3 was tested on the same 32 players and season as v2 (`backtests/median_gap_v3.py`), so its 40 bets aren't truly "never seen", yet the Lab counts them toward the 200-bet goal for unseen bets. Quinn should decide whether that bar should start at 0.
- The glossary "Backtest" entry says "Coming with the Backtest screen" and "Unit" says "Used later on the Results screen". Both are out of date, and `glossary-e6.test.js` pins the text. Lesson 22 links to Unit.

Out of scope: any new test or model, real-money features, EndzoneAPI, changes to data files or to any record's numbers.
