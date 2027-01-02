# Spec E9: Betting 101 lessons 11–12 (CLV, Regression to the mean)

**What:** two more lessons at the end of Learn > Start here > Betting 101, in exactly the same data shape as lesson 10 "Expected value" (`app/src/lessons.js`). **Who:** beginners and Nebula on camera. Follows `docs/specs/improvements-12.md` ground rules, DECISIONS 2026-11-28 (optional 3-question quiz; short bullets, not paragraphs).

**Placement (no decision made here):** append as `LESSONS[10]` and `LESSONS[11]`, after `expected-value`. Do **not** move lesson 10, add a group/section, or an "Advanced" label: titles are plain text and `minutes` is a number, so a tag would mean a title change, which is a wording call for Nebula (Q1). `video: null`, no `tool`, no `exercise` on both. All prices and players made up. Text must not contain "lock", "guarantee", "free money", "sure thing", "can't lose" (also as substrings, e.g. avoid "clock", "block").

## Lesson 11 — `id: 'closing-line-value'`, title `Closing line value (CLV)`, minutes `3`
Math comment for the file: −110 BE 110÷210 = 52.38% → 52.4%. Close −130 BE 130÷230 = 56.52% → 56.5%; +110 BE 100÷210 = 47.62% → 47.6%; total 104.14% → 104.1%. No-vig Team A 56.52÷104.14 = 54.27% → 54.3%. Gap 54.27 − 52.38 = 1.89 → 1.9 points. EV if close is right: 0.5427 × 90.91 − 0.4573 × 100 = 49.34 − 45.73 = +$3.61. −140 BE 140÷240 = 58.33% → 58.3% (4.06 points worse than 54.3%).
- explain:
  1. `The closing line is the last price before kickoff. By then the market has the news, the injuries and the big bets.`
  2. `[[clv|Closing line value]] (CLV) compares the price you got with the closing price. Better than the close = you beat the close.`
  3. `Compare in %: your price's [[break-even|break-even]] vs the close's fair chance with the [[juice|vig]] taken out (lesson 6).`
  4. `CLV is evidence you got a good price, not proof the bet wins. A bet that beat the close can still lose.`
  5. `One bet proves nothing. Beating the close over hundreds of bets is the sharper sign, and even that doesn't promise wins.`
- example.title: `Made-up game: you took Team A at −110 early in the week. It closed Team A −130 / Team B +110.`
- example.lines: `Your price, −110: break-even 110 ÷ 210 = 52.4%.` · `The close: −130 = 56.5% and +110 = 47.6%. Together 104.1%; with the vig out, Team A is about 54.3%.` · `Fair close 54.3% vs your 52.4%: you beat the close by about 1.9 points. If the close is right, about +$3.61 per $100.` · `Team A still lost. Good price, losing bet: both can be true.`
- rule: `CLV grades your price, not the result. Only many bets tell you anything.`
- quiz (answers 0, 1, 2):
  1. `What is the closing line?` — [`The last price before the game starts`*, `The first price the book posts`, `The final score`] — why `The close is the last price before kickoff, after the news and big bets are in.`
  2. `Made-up: Team A's fair closing chance is 54.3%. Which price you took beat the close?` — [`−140 (break-even 58.3%)`, `−110 (break-even 52.4%)`*, `Both did`] — why `−110 needs only 52.4%, below the 54.3% fair close; −140 needs 58.3%, above it.`
  3. `You beat the close on one bet and it lost. What does that tell you?` — [`The price was bad after all`, `CLV is useless`, `You still got a good price; one result proves little`*] — why `CLV grades the price, not the result; only many bets show if you beat the close for real.`

## Lesson 12 — `id: 'regression-to-mean'`, title `Regression to the mean`, minutes `2`
Math comment: 95 + 102 + 88 = 285 ÷ 3 = 95. 58 + 71 + 49 + 66 + 61 = 305 ÷ 5 = 61. Highest of the five is 71 < 78.5 → 0 of 5 over. 8–2 = 80% of 10; 55–45 = 55% of 100.
- explain:
  1. `Regression to the mean: a hot or cold stretch tends to drift back toward a player's or team's normal level.`
  2. `Short stretches mix skill with luck ([[variance|variance]]). The fewer games, the bigger luck's share.`
  3. `So a huge number from a few games usually comes back down, and a slump usually comes back up.`
  4. `It's not "due": past games don't push the next one. The normal level just shows through as games pile up.`
  5. `A hot streak can push the [[line|line]] up, so you may pay for a stretch that was partly luck. A 5-game [[hit-rate|hit rate]] proves little.`
- example.title: `A made-up receiver (every number invented)`
- example.lines: `Last 40 games: 60 yards a game. That's his normal level (the mean).` · `Then 3 hot games: 95, 102, 88. Average 285 ÷ 3 = 95 yards. Tiny sample.` · `His line jumps to 78.5. Next 5 games: 58, 71, 49, 66, 61 = 305 ÷ 5 = 61 yards.` · `Back near 60, and 0 of 5 went over 78.5. Real drifts are messier; this one is made up.`
- rule: `Small samples swing. Over time, results drift back toward normal.`
- quiz (answers 2, 1, 0):
  1. `A made-up receiver averages 60 yards over 40 games, then 95 over his last 3. What is more likely next?` — [`About 95 again: he's hot`, `Under 30: he's due for a bad game`, `Closer to 60 than to 95`*] — why `3 games is a tiny sample; results tend to drift back toward the 40-game average.`
  2. `Which record tells you more about a bettor?` — [`8–2 over 10 bets`, `55–45 over 100 bets`*, `They tell you the same`] — why `Bigger samples have less luck mixed in; 10 bets can swing a lot by chance.`
  3. `A team lost 4 in a row. Does regression mean it is "due" to win?` — [`No: past games don't push the next one`*, `Yes: it has to even out next game`, `Yes, but only at home`] — why `Each game stands alone; the normal level only shows through over many games.`

**Glossary words (all already exist):** `clv`, `break-even`, `juice` (lesson 11); `variance`, `line`, `hit-rate` (lesson 12). No new glossary entries. No team research cited (none needed; nothing outside DECISIONS.md).

**Tests to update (not content of 1–10):** counts 10 → 12 in `lessons.test.js` and `quiz-content.test.js` (slot total 30 → 36; "Lesson N of 10" → "of 12" in the unit and browser tests); video check allows `null` for `expected-value`, `closing-line-value`, `regression-to-mean`; "last lesson" end check now uses lesson 12; add recompute tests for 11 and 12 using the math above.

## Acceptance checks
1. When I open Learn > Start here, I see 12 lesson rows; rows 1–10 have the same titles, minutes, statuses and video chips as before (still 9 video chips), and rows 11–12 read "Closing line value (CLV) · 3 min" and "Regression to the mean · 2 min", with no video chip and no new heading/group.
2. When I open lesson 10, "Next lesson" goes to lesson 11 ("Lesson 11 of 12"); lesson 11's goes to lesson 12; lesson 12 has no "Next lesson".
3. When I compare `LESSONS.slice(0, 10)` with the version on `main`, they are identical (data and quizzes unchanged); `node --test` passes, including recompute of every number above (54.3%, 1.9 points, +$3.61, 58.3%, 95, 61, 0 of 5).
4. When I tap the underlined words in 11–12, I see the CLV / Break-even / Juice / Variance / Line / Hit rate glossary sheets.
5. When I take lesson 11's quiz (score 2 of 3), mark it done, and reload, `bl.learn.v1` holds `lessons['closing-line-value'] = { done: true, quiz: { best: 2, total: 3 } }`, other saved lessons and `myths` untouched; same for `regression-to-mean`. With storage blocked, both still work for the visit.
6. When I load the app with all network routes except the existing allow-list blocked, nothing new is requested (no new outside calls); 390 px wide fits; footer with 1-800-GAMBLER is still there.

## Questions for Nebula
- **Q1 (same as report 2026-11-28 Q2): Should 11–12 (and Expected value) be marked "Advanced"?** a) No label, plain lessons 11–12 (what this spec builds). b) Prefix titles "Advanced: …" only. c) Wait for an "Advanced" group and move EV there too (new UI, separate task).
- **Q2: Videos for 11–12?** a) None for now. b) Teacher writes 1-minute scripts; you record later.
- **Q3: Mention our own test in the CLV lesson?** (DECISIONS 2026-11-27 Median Gap v2: lines moved our way 46 vs 27, but bets went 50–49, no edge.) a) No, keep it made-up only. b) Yes, as one extra example line.
