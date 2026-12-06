# Spec E12: Betting 101 lessons 13–14 (Line Movement Academy)

**What:** two more lessons at the end of Learn > Start here > Betting 101, in exactly the same data shape as lessons 11–12 (`app/src/lessons.js`), plus 4 new glossary words. **Who:** beginners and Nebula on camera. Follows `docs/specs/improvements-12.md` ground rules and item #4, BRIEF §4 ("show both the number and the price when explaining movement"), DECISIONS 2026-11-28 (optional 3-question quiz; short bullets, not paragraphs).

**Placement (no decision made here, same as E9):** append as `LESSONS[12]` and `LESSONS[13]`, after `regression-to-mean`. No group/section, no "Advanced" label (pending Nebula, Q1). `video: null`, no `tool`, no `exercise` on both. `COMING_SOON` stays `[]` and its E10 comment stays. All teams, prices and percentages are made up ("Team A / Team B"); no sportsbook is named. Text must not contain "lock", "guarantee", "free money", "sure thing", "can't lose" (also as substrings: avoid "block", "clock", "unlock").

**Honesty points every Reviewer should find in the text:** a line move does not tell you who is right or who will win; "public %" numbers online are often unverifiable; the moved line is just the new price, not a tip. No invented statistics (nothing like "sharps win X%" or "the public loses Y%"). The only "70%" is a labeled made-up website number inside the example.

## Lesson 13 — `id: 'line-movement'`, title `How lines move (open → close)`, minutes `2`
Math comment for the file: −110 BE 110÷210 = 52.38% → 52.4%. −130 BE 130÷230 = 56.52% → 56.5%. Gap 56.52 − 52.38 = 4.14 → 4.1 points. −2.5 → must win by 3+; −4.5 → must win by 5+. Margin 3 or 4: −2.5 wins, −4.5 loses (4 > 2.5, 4 < 4.5). Over 49.5 → 50+ points; Over 51.5 → 52+ points.
- explain:
  1. `The [[opening-line|opening line]] is the first number a book posts. The [[closing-line|closing line]] is the last one before kickoff.`
  2. `In between, lines move as news comes out (an injury, a QB change, weather) and as bets come in.`
  3. `Two things can move: the [[line|line]] (the number, like −2.5 → −4.5) or the [[odds|price]] (like −110 → −130). Sometimes both.`
  4. `Line move = a different bet: what has to happen changes. Price move = same bet, new cost: the [[break-even|break-even]] % changes.`
  5. `Always read both. "Team A −4.5" without the price is only half the story.`
- example.title: `Made-up game: Team A opens −2.5 −110 and closes −4.5 −110. Plus a made-up total.`
- example.lines: `Open: Team A −2.5 −110. Must win by 3+. Break-even 110 ÷ 210 = 52.4%.` · `Close: Team A −4.5 −110. Must win by 5+. Break-even still 52.4%: the line moved, the price didn't.` · `Team A wins by 3 or 4: −2.5 wins, −4.5 loses. By 5+: both win. By less than 3, or a Team A loss: both lose.` · `Price move: Over 49.5 at −110 → Over 49.5 at −130. Still needs 50+ points, but break-even goes 52.4% → 130 ÷ 230 = 56.5%, about 4.1 points more.`
- rule: `Check the number and the price. Either one can move.`
- quiz (answers 1, 0, 2):
  1. `Made-up: an Over moves from 49.5 −110 to 51.5 −110. What changed?` — [`The price: break-even went up`, `The line: the Over now needs 52+ points, not 50+`*, `Nothing: the price is the same`] — why `Same −110, so break-even stays 52.4%; the number moved, so the bet needs 52+ points now.`
  2. `Made-up: an Over moves from 49.5 −110 to 49.5 −130. What is the new break-even?` — [`56.5%`*, `52.4%`, `50%`] — why `130 ÷ 230 = 56.5%. The line stayed at 49.5; only the price moved.`
  3. `Made-up: you took Team A −2.5. It closed −4.5. Team A wins by 4. Your bet?` — [`Loses, because it closed −4.5`, `Pushes`, `Wins: 4 is more than 2.5`*] — why `Your bet keeps the line you took; the close only matters for people who bet later.`

## Lesson 14 — `id: 'reading-line-moves'`, title `Reading a line move`, minutes `3`
Math comment: same game as lesson 13. −2.5 → −4.5 = 2 points toward Team A (A must win by 5+, not 3+). Price −110 at both: BE 52.4% at both. "70% of bets on Team B" is a made-up website number. Most bets on B + line moves to make B more attractive (A costs more) = reverse line movement by definition.
- explain:
  1. `Why lines move: news, lots of money on one side, or big bets the book takes seriously. From the outside you usually can't tell which.`
  2. `[[steam|Steam]] = a fast move at many books at once. [[reverse-line-movement|Reverse line movement]] = the line moves against the side most bets are on.`
  3. `[[public-betting|Public %]] (share of bets on each side) shown online is often unverified: which books, bets or dollars, counted how?`
  4. `Limits = the most a book lets you bet. Early limits are often lower, so the opening number can move on smaller bets.`
  5. `A move tells you the price changed. It can't tell you who bet, why for sure, or who will win.`
- example.title: `Same made-up game: Team A −2.5 −110 at the open, −4.5 −110 at the close`
- example.lines: `A made-up website says 70% of bets were on Team B.` · `Most bets on B, yet the line moved toward A: that's reverse line movement, if the 70% is even right.` · `You can conclude: Team A got 2 points more expensive. It must now win by 5+, not 3+, at the same 52.4% break-even. The market now expects Team A to win by more.` · `You can't conclude: why it moved, who bet it, whether the 70% is true, or that Team A will cover.`
- rule: `A line move tells you the price changed, not who is right.`
- quiz (answers 2, 1, 0):
  1. `Made-up: 70% of bets are on Team B, yet the line moves from Team A −2.5 to −4.5. What is this called?` — [`Steam on Team B`, `A push`, `Reverse line movement`*] — why `The line moved against the side most bets were on.`
  2. `Team A moved from −2.5 to −4.5. What can you say for sure?` — [`Team A will cover`, `Team A now has to win by 5+ to cover`*, `Big bettors are on Team A`] — why `The move changes the bet; it doesn't tell you who bet it or who wins.`
  3. `A website says "80% of bets are on Team B." How much should you trust it?` — [`With care: you often can't check who counted or how`*, `Fully: it's a number`, `It means Team A will win`] — why `Public % numbers rarely show their source, so treat them as a rough hint at best.`

## Glossary words
**Already exist (link, don't change):** `steam`, `line`, `odds`, `break-even`, `clv` (lesson 11). Note `clv` keeps the alias "closing line value"; the Ask box picks the longest match, so "closing line value" still opens CLV and plain "closing line" opens the new entry. Existing entries are not edited.

**New (4), in Nebula's format (story = everyday example → screen = what it means here → rule), each with `term`, `aliases`, `short`, `story`, `screen`, `rule`, `related` (2+ real keys):**
- `opening-line` — term `Opening line`; aliases `opener`, `opening number`, `opening price`, `the open` (not bare "open"). short `The first line and price a sportsbook posts for a game.` story `Like the first price tag on a new sneaker drop: it can go up or down once people start buying.` screen `The app doesn't track line moves. A pasted price marked "opening" is shown as old and gets a Pass. Lessons 13–14 use made-up moves.` rule `The open is a first guess, not the final word.` related `closing-line`, `line`, `steam`.
- `closing-line` — term `Closing line`; aliases `the close`, `closing number`, `closing price`. short `The last line and price before the game starts.` story `Like the last bid at an auction: everyone has seen the item and had their say.` screen `Lesson 11 (CLV) compares your price with it. This app doesn't record closing lines for your bets.` rule `The close is the market's last word, not the final score.` related `opening-line`, `clv`, `line`.
- `reverse-line-movement` — term `Reverse line movement (RLM)`; aliases `reverse line movement`, `reverse line move`, `reverse line moves`, `rlm`. short `When a line moves against the side most bets are on.` story `A shop gets lots of orders for red shirts but cuts the price of red shirts anyway. Something besides the number of orders made it change.` screen `The app has no betting-% data, so it can't spot this. Lesson 14 shows a made-up example.` rule `RLM says the line moved oddly, not who will win.` related `steam`, `public-betting`, `opening-line`.
- `public-betting` — term `Public betting %`; aliases `public betting`, `public betting percentage`, `betting percentages`, `bet percentages`, `public money`, `public side` (not bare "public", so "public site" questions aren't hijacked). short `The share of bets (or money) said to be on each side of a game.` story `Like a party poll: "70% picked pizza." Who asked, and how many people? Without that, the number is hard to trust.` screen `The app doesn't show public %. Numbers online often don't say which books, whether they count bets or dollars, or how they were collected.` rule `Check where a % comes from before it changes your mind.` related `reverse-line-movement`, `handle`, `steam`.

Builder: confirm each "screen" sentence is true of the app as built (no opening lines, no betting %, no closing-line tracking); if not, flag it, don't reword the meaning.

## Tests to update (content of lessons 1–12 unchanged)
- Counts 12 → 14 in `lessons.test.js` and `quiz-content.test.js` (slot total 36 → 42; "Lesson N of 12" → "of 14", "Done so far: N of 12" → "of 14" in unit and browser tests, incl. `advanced-lessons.test.js` and `quiz-browser.test.js`).
- `NO_VIDEO` adds `line-movement`, `reading-line-moves`. Last-lesson checks now use `reading-line-moves`; lesson 12 now has "Next lesson" → 13; the end-of-course note moves to lesson 14.
- Add recompute tests for 13 and 14 using the math above (52.4%, 56.5%, 4.1 points, win by 3+/5+, 52+ points, margin-4 outcomes) and the banned-substring check for both.
- Glossary: the 4 new words exist with the fields above; related keys are real; `findTerm('what is closing line value?') === 'clv'`, `findTerm('closing line') === 'closing-line'`, `findTerm('what is rlm') === 'reverse-line-movement'`, `findTerm('what are reverse line moves?') === 'reverse-line-movement'`, `findTerm('public betting') === 'public-betting'`, and `findTerm('is this the public site?')` is not `public-betting`. `glossary-before-e6.json` fixture and the E6 "14 words" test unchanged.

## Acceptance checks
1. When I open Learn > Start here, I see 14 lesson rows; rows 1–12 have the same titles, minutes, statuses and video chips as before, and rows 13–14 read "How lines move (open → close) · 2 min" and "Reading a line move · 3 min", with no video chip and no new heading/group.
2. When I open lesson 12, "Next lesson" goes to lesson 13 ("Lesson 13 of 14"); lesson 13's goes to 14; lesson 14 has no "Next lesson" and shows the end-of-course note.
3. When I compare `LESSONS.slice(0, 12)` with the version on the branch before this change, they are identical; `node --test` passes, including recompute of 52.4%, 56.5%, 4.1 points, 3+/5+ and 52+.
4. When I tap the underlined words in 13–14, I see the Opening line / Closing line / Line / Odds / Break-even / Steam / Reverse line movement (RLM) / Public betting % sheets, and each new sheet shows its story, "on this screen" and rule, with tappable related words.
5. When I take lesson 14's quiz (score 2 of 3), mark it done, and reload, `bl.learn.v1` holds `lessons['reading-line-moves'] = { done: true, quiz: { best: 2, total: 3 } }`, other saved lessons and `myths` untouched; same for `line-movement`. With storage blocked, both still work for the visit.
6. When I read lessons 13–14 and the 4 new words, I find no real team, no named sportsbook as a data source, no promise words, no statistic presented as real; nothing new is requested from the network; 390 px wide fits; the 1-800-GAMBLER footer is still there.

## Open questions for Nebula
- **Q1 (same as E9 Q1 / report 2026-11-28 Q2): Should lessons 11+ be marked "Advanced"?** a) No label, plain lessons 13–14 (default, what this spec builds). b) Prefix titles "Advanced: …". c) Wait for an "Advanced" group and move 10–14 there (new UI, separate task).
- **Q2: Videos for 13–14?** a) None for now (default). b) Teacher writes 1-minute scripts; you record later.
- **Q3: Mention our own line-move numbers?** (DECISIONS 2026-11-27: in Median Gap v2, lines moved our way after the open 46 times vs 27, yet bets went 50–49, no edge.) a) No, made-up only (default). b) Yes, as one extra example line showing "the line moved our way" still isn't proof.
- **Q4: The "limits" bullet** says early limits are often lower. It's general how-books-work knowledge, not a statistic. a) Keep it (default). b) Drop the bullet and keep 4 bullets in lesson 14.
