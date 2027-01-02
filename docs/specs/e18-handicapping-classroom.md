# Spec E18: Handicapping Classroom (Betting 101 lessons 23–26 + one practice card)

**What:** teach beginners a repeatable way to think about a game: write your own number first, compare it with the price, decide what would change your mind, and say how unsure you are. From `docs/specs/improvements-12.md` §10. **Who:** beginners, and Nebula on camera.

**Three slices, build in order:**

| Slice | What | Size |
|---|---|---|
| **E18a** | Lesson 23 "Write your estimate first" + lesson 24 "Your number vs the price". Text and tests only | One night |
| **E18b** | Lesson 25 "What would change your mind?" + lesson 26 "A range, not one number". Text and tests only | One night |
| **E18c** | "Try it: estimate first" card in lesson 24: read notes, type your number, then see the price | One night |

**No repeats.** Lesson 9 already gives the short version ("estimate first, compare, say how unsure"). These lessons show *how*:

| Topic | Already taught | New here |
|---|---|---|
| Estimate before price | 9 (one bullet) | 23: how to get to a number, counting a reason only once |
| Break-even, EV | 1, 6, 9, 10 | 24: compare **both** sides; "I think they win" can still cost too much; what a big disagreement with the market means |
| News | 13, 19 | 25: deciding the change before the news |
| Uncertainty | 9 ("off by 3"), 22 (range from counting bets) | 26: your own low / middle / high, and break-even inside the range |

All four lessons follow **one made-up game**, Team A vs Team B, from Tuesday to Friday.

**Ground rules (same as E17):**
- 3–5 bullets, each at most 140 visible characters; one Rule; 3-question optional quiz; "why" at most 120 characters; Done works without the quiz.
- `video: null`, no `exercise`, no heading, no "Advanced" label. No `tool` until E18c. `COMING_SOON` stays `[]` with its E10 comment.
- `[[key|word]]` links only in `explain`, existing glossary keys only.
- Never the words "lock", "guarantee", "free money", "sure thing", "can't lose", also inside other words ("block", "clock", "unlock").
- No real team, player or sportsbook names. Only Team A / Team B (Team C / Team D in E18c). Nothing from DECISIONS.md is quoted. No EndzoneAPI, no network.
- **Never use the price −150 or the word "quiz" in lesson text.** The library-search tests pin which lessons those two searches find (`library-search.test.js`, `t32-tess.test.js`).
- A gap is always "on paper". No line may say an estimate is an edge, or that a side will win or should be bet.

In the quiz lists, `*` marks the right answer (not part of the text). Text inside backticks is final, word for word.

---

## E18a — lessons 23 and 24

### Lesson 23 — `id: 'own-estimate'`, title `Write your estimate first`, minutes `3`
Math comment for the file:
`// Lesson 23 (E18a). Made-up game, Team A vs Team B; every number invented, and the nudge sizes are guesses, not measured facts.`
`//   50 + 6 = 56. 56 + 2 = 58. 58 − 3 = 55. Team B: 100 − 55 = 45 (ties left out).`
`//   Quiz: 50 + 5 − 3 = 52. Mix-ups: 50 + 5 + 3 = 58, 50 − 5 + 3 = 48.`
- explain:
  1. `Lesson 9 said: write your [[projection|estimate]] before you see the price. Here's how to get to a number.`
  2. `Why first? Once you see a price, it's easy to drift toward it and stop checking your own reasons.`
  3. `Start from a plain number, like 50% for two teams you can't tell apart. Then nudge it up or down for each real reason.`
  4. `Keep nudges small and count each reason once. A good [[record|record]] and lots of points are often the same reason twice.`
  5. `Write the number, the reasons and the day. The nudges are guesses, so the final % is a guess too.`
- example.label: `Example — made-up teams and numbers` (the field already exists; this example has no price yet, so "made-up prices" would be wrong)
- example.title: `Made-up game: Team A at home vs Team B. It's Tuesday, and you haven't looked at any price.`
- example.lines:
  1. `Start: 50%. You can't tell the teams apart yet.`
  2. `Team A scores more and gives up less over 10 games: +6 → 56%. It plays at home: +2 → 58%. Its top receiver is out: −3 → 55%.`
  3. `Written down: Team A 55%, so Team B 45% (100 − 55, leaving out ties). Tuesday, price not seen.`
  4. `+6, +2 and −3 are made-up guesses. Another careful person could land on 52% or 59% with the same facts.`
- rule: `Your number first, your reasons next to it, then the price.`
- quiz (answers 1, 2, 0):
  1. `Why write your estimate before you see the price?` — [`It makes the bet more likely to win`, `The price can pull your guess toward it`*, `Prices are hidden until kickoff`] — why `A guess made after seeing the price is partly the price's guess, not yours.`
  2. `Made-up: you start at 50%, add 5 for a better offense and take off 3 for an injury. What is your estimate?` — [`58%`, `48%`, `52%`*] — why `50 + 5 − 3 = 52%. It's still a guess: you chose the nudges.`
  3. `Made-up: you add 4 for Team A's good record, then 4 more because it wins a lot. What went wrong?` — [`The same reason was counted twice`*, `The nudges were too small`, `Nothing: more reasons make a better estimate`] — why `A good record means it wins a lot. One reason, one nudge.`

### Lesson 24 — `id: 'estimate-vs-price'`, title `Your number vs the price`, minutes `3`
Math comment:
`// Lesson 24 (E18a). Same made-up game as lesson 23; prices invented. Your numbers: Team A 55%, Team B 45%.`
`//   Team A −155: 155 ÷ 255 = 60.78% → 60.8%. 55 − 60.78 = −5.78 → 5.8 points short.`
`//   Team B +130: 100 ÷ 230 = 43.48% → 43.5%. 45 − 43.48 = 1.52 → 1.5 points above.`
`//   Team B average per $100: at 45% 0.45 × 130 − 0.55 × 100 = 58.50 − 55.00 = +3.50; at 42% 0.42 × 130 − 0.58 × 100 = 54.60 − 58.00 = −3.40.`
`//   Cut: 60.78 + 43.48 = 104.26 → 104.3%. Vig out: 60.78 ÷ 104.26 = 58.3% → about 58%; 43.48 ÷ 104.26 = 41.7% → about 42%. 45 − 42 = 3.`
`//   Quiz: 55 − 60 = −5. +100 BE 100 ÷ 200 = 50%; 48 − 50 = −2.`
- explain:
  1. `Now look at the price. Turn both sides into their [[break-even|break-even]] %, and compare each one with your number.`
  2. `Your number is below break-even? That side costs too much for you, even if you think it wins.`
  3. `Above break-even? That's an [[edge|estimated edge]]: a gap on paper. It's only as good as your guess.`
  4. `The price is information too. Take out the [[juice|vig]] (lesson 6). If your number is far off, ask what the market knows that you don't.`
  5. `Small gap, or not sure? Skipping is a fine answer. And don't edit your number just to match the price.`
- example.title: `Same made-up game. You wrote Team A 55%, Team B 45%. Now you look: Team A −155, Team B +130.`
- example.lines:
  1. `Team A: −155 needs 155 ÷ 255 = 60.8%. Your 55% is 5.8 points short. You think Team A wins, and it still costs too much for your number.`
  2. `Team B: +130 needs 100 ÷ 230 = 43.5%. Your 45% is 1.5 points above. On paper, that averages +$3.50 per $100.`
  3. `Take out the cut: 60.8% + 43.5% = 104.3%. 60.8 ÷ 104.3 = 58%: the market says about 58% / 42%. At 42%, Team B averages −$3.40, not +$3.50.`
  4. `Being off by 3 points flips the answer. A gap this thin proves nothing, and skipping the game is fine.`
- rule: `Compare both sides with their break-even. A gap on paper is a guess, not proof.`
- quiz (answers 0, 2, 1):
  1. `Made-up: you give Team A a 55% chance. Its price needs 60% to break even. What does that say?` — [`It costs too much for your number, even if Team A is likelier to win`*, `Team A will lose`, `It's a good price, because 55% is more than half`] — why `55% is 5 points under the 60% it needs. Likelier to win isn't the same as worth the price.`
  2. `Made-up: Team B is +100 and your estimate is 48%. How does it compare with break-even?` — [`2 points above`, `Exactly even`, `2 points below`*] — why `+100 needs 100 ÷ 200 = 50%. 48 − 50 = 2 points below.`
  3. `Made-up: your estimate is 62%. With the vig out, the market says about 50%. What is the best next step?` — [`Trust it: a big gap must be right`, `Look again: what might the market know that you missed?`*, `Change your number to 50% and move on`] — why `A big gap can mean you missed a fact. Look again before you believe it.`

### Files and tests (E18a)
- `app/src/lessons.js` (append as `LESSONS[22]` and `LESSONS[23]`), then `node app/build.js`. No change to `lesson-view.js`.
- Fix the top comment in `lessons.js` ("In lessons 1–20 every price is made up"): lessons 1–20 **and 23 on** are made up; 21–22 quote our own tests.
- New `app/test/handicapping-lessons.test.js` and fixture `app/test/fixtures/lessons-before-e18a.json` (copy of `LESSONS` 1–22 taken before the change; `slice(0, 22)` must deep-equal it). Model it on `research-lessons.test.js`: text matches this spec word for word, every number in both math comments recomputed, banned words, no real names, 390px, saved progress, storage blocked.
- Move the pinned counts: 22 → 24 lessons, 66 → 72 quiz slots, "of 22" → "of 24". Lesson 22 is no longer last: it now has "Next lesson" to 23; the end-of-course note moves to 24. `NO_VIDEO` gets both ids. Files: `lessons`, `quiz-content`, `quiz-browser`, `advanced-lessons`, `line-movement-lessons`, `parlay-lessons`, `prop-lessons`, `prop-lessons-e14b`, `research-lessons`, `e12-tester`, `e14a-tester`, `e14b-tester`, `e17a-tester`, `ev` (grep `of 22`, `, 22)`, `slice(20)`, `LESSONS.length - 1`, `reading-records`). Leave unrelated 22s alone (icon size, carries).
- In `research-lessons.test.js`: end `block` at `// Lesson 23 (E18a)`, change `slice(20)` to `slice(20, 22)`, and limit the example-label check to lessons 1–22.
- Run the whole suite: library search now finds the new lessons too.

### Acceptance checks (E18a)
1. When I open Learn > Start here, I see 24 rows. Rows 1–22 are as before; 23–24 read "Write your estimate first · 3 min" and "Your number vs the price · 3 min", with no video chip, heading or "Advanced" label.
2. When I open lesson 22, "Next lesson" goes to 23 ("Lesson 23 of 24"), then 24, which has no "Next lesson" and shows the end-of-course note.
3. When I open lesson 23, the box says "Example — made-up teams and numbers" and shows no odds. Lesson 24's box says "Example — made-up prices".
4. When I redo the math by hand I get 55% / 45%, break-evens of 60.8% and 43.5%, +$3.50 at 45% and −$3.40 at 42%. Lesson 24 says the gap proves nothing and that skipping is fine, and nowhere tells me to bet a side.
5. When I tap "Mark as done" on 23 without the quiz, then score 2 of 3 on 24's quiz, mark it done and reload, both are still Done, 24 shows "quiz 2/3", and other saved lessons are untouched. With storage blocked, both work for the visit.
6. When I tap the underlined words, I see the Projection, Record, Break-even, Estimated edge and Juice sheets. At 320 and 390px nothing scrolls sideways, the 1-800-GAMBLER footer is there, nothing new is requested from the network, and `node --test` passes.

---

## E18b — lessons 25 and 26

### Lesson 25 — `id: 'change-your-mind'`, title `What would change your mind?`, minutes `3`
Math comment:
`// Lesson 25 (E18b). Same made-up game as lessons 23–24; every number invented.`
`//   Tuesday: Team B 45%, +130 BE 43.48% → gap 1.52 → 1.5 points.`
`//   Friday: Team A 55 + 3 = 58%, Team B 100 − 58 = 42%. +140 BE 100 ÷ 240 = 41.67% → 41.7%. Gap 42 − 41.67 = 0.33 → 0.3 points.`
`//   Quiz: 55 − 12 = 43. Mix-up: 55 + 12 = 67.`
- explain:
  1. `Before the game, list what would move your number: a quarterback ruled out, a starter coming back, bad weather.`
  2. `Write which way and about how much, before it happens. Then news can't talk you into what you already wanted.`
  3. `Write the best reason you could be wrong, too. If you can't think of one, keep looking.`
  4. `New facts change your number. A loud opinion, or wanting a team to win, doesn't.`
  5. `News moves the [[odds|price]] too (lesson 13). So redo both: your number and the [[break-even|break-even]] %.`
- example.title: `Same made-up game. Tuesday: Team A 55%, Team B 45%. Team B's price was +130, which needs 43.5%.`
- example.lines:
  1. `Tuesday's list: Team A's quarterback is ruled out: 12 points less for Team A. Its top receiver plays after all: 3 points more.`
  2. `Best reason to doubt Team B: Team A has been the better team over 10 games.`
  3. `Friday: the receiver is back. Team A 55 + 3 = 58%, so Team B is 42%. Just what the list said to do.`
  4. `The price moved too. Team B is now +140, which needs 100 ÷ 240 = 41.7%. Tuesday's gap of 1.5 points is now 0.3.`
  5. `The gap is almost gone. Changing your number for a new fact isn't giving up; it's the plan working.`
- rule: `Decide now what would move your number, and by about how much.`
- quiz (answers 2, 0, 1):
  1. `Which of these is a good reason to change your number?` — [`A friend is very sure about Team A`, `You want Team A to win`, `A starter you counted on is ruled out`*] — why `That's a new fact about the game. Loud opinions and hopes aren't.`
  2. `Made-up: your estimate is 55%. Your list says: quarterback out, 12 points less. He is ruled out. What is your new number?` — [`43%`*, `55%: stick with it`, `67%`] — why `55 − 12 = 43%. You chose the size before the news, so you don't have to argue with yourself.`
  3. `Big news breaks right before the game. What do you redo?` — [`Only your number`, `Your number and the price's break-even %`*, `Nothing: your first number was fair`] — why `News moves both. A new number next to an old price tells you little.`

### Lesson 26 — `id: 'estimate-range'`, title `A range, not one number`, minutes `3`
Math comment:
`// Lesson 26 (E18b). Same made-up game on Friday; every number invented. The range is a personal guess, not a calculated one.`
`//   Team B: 42 − 5 = 37, 42 + 5 = 47. +140 BE 100 ÷ 240 = 41.67% → 41.7% (inside 37–47).`
`//   Average per $100 at +140: 37% 51.80 − 63.00 = −11.20; 42% 58.80 − 58.00 = +0.80; 47% 65.80 − 53.00 = +12.80.`
`//   Team A: 100 − 47 = 53, 100 − 37 = 63. −175 BE 175 ÷ 275 = 63.64% → 63.6% (above 63).`
`//   Quiz 1: −110 BE 110 ÷ 210 = 52.4%, inside 48–56. Quiz 3: +120 BE 100 ÷ 220 = 45.5%, below 50–56.`
- explain:
  1. `One number looks more exact than it is. "55%" really means "somewhere around 55%".`
  2. `So write a low, a middle and a high. Ask: what if my biggest reason is wrong? What if it matters more than I think?`
  3. `Less to go on = a wider range: few games, a new quarterback, a player who may not play.`
  4. `Compare the whole range with the [[break-even|break-even]] %. If break-even is inside it, you can't tell if the price is good.`
  5. `This range is your own guess; lesson 22's came from counting bets. The truth can still land outside it.`
- example.title: `Same made-up game, Friday. Your number for Team B is 42%. Prices now: Team B +140, Team A −175.`
- example.lines:
  1. `Your range for Team B: low 37%, middle 42%, high 47%. 5 points each way, because you don't know how healthy Team A's receiver is.`
  2. `+140 needs 100 ÷ 240 = 41.7%. That's inside your range, so you can't tell if the price is good or bad.`
  3. `Average per $100: −$11.20 at 37%, +$0.80 at 42%, +$12.80 at 47%. The middle number hides how unsure you are.`
  4. `Team A's range is 53–63% (100 − 47 and 100 − 37). −175 needs 175 ÷ 275 = 63.6%, above all of it: too expensive even at your high number.`
  5. `So one side is "can't tell" and the other is "too expensive". Neither answer says who wins.`
- rule: `Write a low, a middle and a high. If break-even is in between, you can't tell.`
- quiz (answers 1, 0, 2):
  1. `Made-up: your range is 48% to 56%. The price needs 52.4% to break even. What can you say?` — [`It's a good price: 56% is above it`, `You can't tell: break-even is inside your range`*, `It's a bad price: 48% is below it`] — why `Part of your range is above 52.4% and part is below. Your guess can't settle it.`
  2. `Made-up: which game should get the wider range?` — [`A new quarterback with only 2 games to look at`*, `A steady team with 12 games to look at`, `Both the same`] — why `Less to go on means more you could be wrong about.`
  3. `Made-up: your whole range, 50% to 56%, is above the 45.5% a +120 price needs. What can you say?` — [`It will win`, `It's a proven edge`, `It looks good on paper, but the range is still your guess`*] — why `The range came from you. One game can't prove it right; only many saved and graded picks can test it.`

### Files and tests (E18b)
- Same pattern: append `LESSONS[24]` and `LESSONS[25]`, extend `handicapping-lessons.test.js`, pinned counts 24 → 26, 72 → 78, "of 24" → "of 26", last lesson → `estimate-range`, rebuild. Lessons 1–24 must not change.

### Acceptance checks (E18b)
1. When I open Start here, I see 26 rows; 25–26 read "What would change your mind? · 3 min" and "A range, not one number · 3 min". Rows 1–24 are unchanged.
2. When I open lesson 24, "Next lesson" goes to 25, then 26 ("Lesson 26 of 26"), which shows the end-of-course note.
3. When I redo the math by hand I get 58% / 42%, 41.7%, gaps of 1.5 and 0.3, −$11.20 / +$0.80 / +$12.80, 53–63% and 63.6%.
4. When I read lesson 26, it says the range is my own guess and that neither answer says who wins.
5. Done, quiz score, reload and blocked storage work as in E18a check 5. At 320 and 390px nothing scrolls sideways, the footer is there, and `node --test` passes.

---

## E18c — "Try it: estimate first" card (later slice, after E18a)

Shown in lesson 24 after the example box and before the Rule. Lesson 24 gets `tool: 'estimate-first'`; add that name to the allowed tools in `checkLesson`. Reuse the `.ev-tool` card style, `odds.breakEven` and `ev.expectedValue`. Fixed made-up game, **nothing saved**.

**Step 1 (no price anywhere on the page or in its HTML yet):**
- Eyebrow `Try it: estimate first`; line `Made-up game: Team C at home vs Team D. No price yet.`
- Notes: `Team C scores a little more per game. Team D gives up a little less.` / `A starting lineman for Team D may not play.` / `Both teams have played 9 games.`
- Field `Your chance that Team C wins (%)`, starts empty, whole numbers 1–99. Help line: `This is your guess, not a fact.`
- Button `Save my number, show the price`. Bad or empty input: `Type a whole number from 1 to 99, like 50.` and the price stays hidden.

**Step 2 (after the button; number can no longer be edited; focus moves to the result, read out by screen readers):**
- `You wrote: Team C X%, Team D Y%.` (Y = 100 − X)
- One row per team: price, break-even %, your %, the gap in words, average per $100, e.g. `Team C −130 needs 56.5% · your 50% · 6.5 under break-even · average −$11.54 per $100`. The gap is never "points" (reads like a football score): `6.5 under break-even` / `2.4 over break-even` / `right at break-even` (0 after rounding). "average" is underlined as `[[ev|average]]`. (Designer fixes, 2026-12-18.)
- One sentence: Team C above → `On paper, your number is above Team C's break-even. That's your guess, not proof.`; Team D above → the same with Team D; neither → `At your number, neither side clears its break-even. Skipping is a fine answer.` (Both can't be above.)
- Always: `With the vig out, the prices say about Team C 54%, Team D 46%. If you're far from that, ask what you missed.` and `Made-up game, pretend money. Nothing here is saved or places a bet.`
- Button `Start over` (back to step 1, empty, focus in the field), with the note `You've seen the price now, so a second try isn't a fresh guess.`

**Math:** Team C −130: 130 ÷ 230 = 56.52%, $100 wins $76.92. Team D +110: 100 ÷ 210 = 47.62%, $100 wins $110. Sum 104.14%; vig out 54.27% / 45.73%.

In the table, − means under break-even and + means over (shown in words on screen, e.g. −6.5 → `6.5 under break-even`).

| You type | Team C gap · average | Team D gap · average | Sentence |
|---|---|---|---|
| 50 | −6.5 · −$11.54 | 50%: +2.4 · +$5.00 | Team D above |
| 52 | −4.5 · −$8.00 | 48%: +0.4 · +$0.80 | Team D above |
| 53 | −3.5 · −$6.23 | 47%: −0.6 · −$1.30 | Neither |
| 55 | −1.5 · −$2.69 | 45%: −2.6 · −$5.50 | Neither |
| 56 | −0.5 · −$0.92 | 44%: −3.6 · −$7.60 | Neither |
| 57 | +0.5 · +$0.85 | 43%: −4.6 · −$9.70 | Team C above |
| 60 | +3.5 · +$6.15 | 40%: −7.6 · −$16.00 | Team C above |

### Acceptance checks (E18c)
1. When I open lesson 24, I see the notes and an empty field, and no Team C or Team D price, not even in the page's markup (the app's own script code may hold the numbers).
2. When I tap the button with nothing, 0, 100, 55.5 or "abc", I see the error and still no price.
3. When I type 50, 55 or 60, the rows and sentence match the table.
4. When I tap Start over, the price is gone and the field is empty. After a reload, nothing I typed is saved and `bl.learn.v1` has no new keys.
5. The card works by keyboard alone, a double tap does only one step, buttons are 44px+, and nothing scrolls sideways at 320 and 390px. Lessons 10 and 15 keep their own cards unchanged.

---

## Questions for Nebula (none blocks any slice)
- **Q1: Should people be able to save their own estimates for real games and see later how close they were?** a) No, lessons only (default). b) Yes, on this device only, practice only (separate spec). c) Add it to Practice bets.
- **Q2: Should the running example be a player prop instead of who wins?** a) Who wins, the simplest (default). b) Add a prop example later. c) Rewrite with a prop.
- **Q3: Where should someone go after the last lesson?** a) Keep today's "That's every lesson" note (default). b) Link to Practice. c) Link to Mythbusters, once PR #11 is merged.

Every choice has a safe default that adds nothing. The one that must **not** be assumed is Q1 b or c: saving real-game estimates is a new feature and needs Nebula's yes. Already pending elsewhere, don't re-ask: "Advanced" label, headings for lesson groups, videos for lessons 11+.

## Out of scope
Real games, real or live prices, saving estimates, any new pick, model or grade, new glossary entries, videos, EndzoneAPI, real-money features, and changes to lessons 1–22 (including lesson 9).

## Suggested BOARD.md lines (the Manager adds them)
- **Ready:** E18a, then E18b, then E18c (after E18a). All three use the defaults above.
