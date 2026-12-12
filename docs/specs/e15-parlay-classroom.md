# Spec E15: Parlay Probability Classroom (Betting 101 lessons 15–16 + "Add a leg" demo)

**What:** two more lessons at the end of Learn > Start here > Betting 101, in exactly the same data shape as lessons 13–14 (`app/src/lessons.js`), plus a small "Add a leg" demo inside lesson 15 built on a new pure function in `app/src/parlay.js`. **Who:** beginners, Nebula (she tracks a weekly $50–100 parlay, and the team posts a practice parlay on Our Slip, `docs/specs/s1-our-slip.md`), and Nebula on camera. Follows `docs/specs/improvements-12.md` item #7, DECISIONS 2026-11-28 (optional 3-question quiz; short bullets, not paragraphs).

**Two tasks, build in order:** E15a = lessons 15–16 (text + tests only). E15b = "Add a leg" demo (pure function + tests + one card in lesson 15). E15b needs E15a merged into the branch first.

**Doesn't repeat lesson 5.** Lesson 5 already covers: every leg must win; payout grows; the cut stacks; 50/50 legs at 1, 2, 4 legs (25%, 6.25%, −$4.55 / −$8.88 / −$16.98); one line on correlation. Lesson 15 adds: multiplying **uneven** chances, a "safe" big-favorite leg still shrinks the chance, and comparing your all-legs chance with the payout's break-even (pricing vs payout). Lesson 16 adds: what correlation does to the multiply rule, using two logic-only examples (no statistics).

**Ground rules (same as E9/E12):** append as `LESSONS[14]` and `LESSONS[15]`, after `reading-line-moves`. No group/section, no "Advanced" label (pending Q1). `video: null`, no `exercise`. `COMING_SOON` stays `[]` with its E10 comment. All teams, prices and chances are made up ("Team A … Team F"); no sportsbook is named; no real team; nothing from `data/slips/` appears in lesson text (Q3). Text must not contain "lock", "guarantee", "free money", "sure thing", "can't lose" (also as substrings: avoid "block", "clock", "unlock", "locked"). No statistic presented as real; every chance is labeled "made-up" or "say".

## Lesson 15 — `id: 'parlay-chances'`, title `Why parlays are hard`, minutes `3`
Math comment for the file (decimal: minus = 1 + 100 ÷ |odds|):
- Legs (made-up, three different games): Team A to win −1000 → 1 + 100 ÷ 1000 = **1.10**, BE 1000 ÷ 1100 = 90.91% → 90.9%. Team C +3.5 −110 → 1 + 100 ÷ 110 = **1.90909** (= 21/11), BE 110 ÷ 210 = 52.38% → 52.4%. Team E vs Team F Over 47.5 −110 → 1.90909, BE 52.4%.
- Made-up fair chances: 89%, 50%, 50%. All three: 0.89 × 0.5 × 0.5 = **0.2225 → 22.25%, "about 22%"** (about 2 tickets in 9: 0.2225 × 9 = 2.0).
- Combined decimal: 1.10 × 1.90909 × 1.90909 = 441/110 = **4.00909** → American (4.00909 − 1) × 100 = **+300.91**; $100 wins $300.91. Break-even 1 ÷ 4.00909 = **24.94% → 24.9%**. Same as multiplying the break-evens: 0.90909 × 0.52381 × 0.52381 = 0.24943.
- Gap: 24.94 − 22.25 = 2.69 → **2.7 points short**.
- Average per $100 if the chances are right: 0.2225 × 4.00909 − 1 = 0.89202 − 1 = −0.10798 → **−$10.80** (same as 0.2225 × 300.91 − 0.7775 × 100 = 66.95 − 77.75).
- Cut stacking: each leg keeps fair chance ÷ break-even of its value. Leg 1: 0.89 ÷ 0.90909 = 0.9790 (cut about 2.1%). Legs 2–3: 0.50 ÷ 0.52381 = 0.95455 (cut about 4.5% each). Ticket: 0.9790 × 0.95455 × 0.95455 = **0.8920 → cut about 10.8%**, matches −$10.80.
- Without leg 1 (two −110 legs, as lesson 5): chance 25%, +264.46, BE 27.44%, average −$8.88. Adding the 89% leg: chance × 0.89, payout × only 1.10 (0.89 × 1.10 = 0.979 < 1), average −$8.88 → −$10.80.
- Quiz: 0.80 × 0.50 = 0.40. 0.25 × 0.90 = 0.225 → 22.5%. 22% < 25%.

Shape comparison (comment only, NOT lesson text unless Q3 = b): the team's week-13 practice parlay (`data/slips/team-2026-w13.json`) has the same shape: −1140 / −112 / −108 → 1.08772 × 1.89286 × 1.92593 = 3.96528 → +296.53, BE 25.22%; market chances 89.4% × 50.5% × 50% (third leg not measured, assumed ~50%) = 22.57%. Our made-up version is rounder so Tess and viewers can redo it by hand.

- explain:
  1. `For legs from different games, the chance every leg hits = each leg's chance multiplied together.`
  2. `Every leg is under 100%, so every leg you add shrinks that chance. Even a big favorite.`
  3. `Pricing vs payout: turn the [[combined-odds|combined odds]] into a [[break-even|break-even]] %. Then compare it with your chance that all legs hit.`
  4. `Below break-even = the payout is too small for the chance, however big it looks.`
  5. `Each leg's cut ([[juice|the vig]]) multiplies into the next. The chances here are made up; real ones are estimates that can be wrong.`
- example.title: `Made-up 3-leg ticket, $100, three different games: Team A to win −1000, Team C +3.5 −110, Over 47.5 −110. Say their fair chances are 89%, 50% and 50%.`
- example.lines:
  1. `Chance all 3 hit: 89% × 50% × 50% = 22.25%, about 22%. Roughly 2 tickets in 9.`
  2. `Payout: 1.10 × 1.909 × 1.909 = 4.009, about +301. $100 wins $300.91. Break-even: 1 ÷ 4.009 = 24.9%.`
  3. `Needs 24.9%, has about 22.3%: 2.7 points short. Average: about −$10.80 per $100. The cuts (2.1%, 4.5%, 4.5%) stacked to about 10.8%.`
  4. `The "safe" 89% leg: the two −110 legs alone were 25% at +264. Adding it cut the chance to 22.3% but raised what you get back only 10% ($364.46 → $400.91).`
- rule: `Multiply the chances. If that's under the break-even, the payout is too small.`
- quiz (answers 1, 0, 2):
  1. `Made-up: two legs from different games, with fair chances of 80% and 50%. What is the chance both hit?` — [`65%`, `40%`*, `130%`] — why `80% × 50% = 40%. Multiply; don't add or average.`
  2. `Made-up: a 2-leg ticket has a 25% chance. You add a leg with a 90% chance. Now what?` — [`22.5%`*, `Still 25%: a 90% leg barely counts`, `115%`] — why `25% × 90% = 22.5%. Every leg under 100% shrinks the chance.`
  3. `Made-up: your chance all legs hit is 22%. The payout's break-even is 25%. What does that tell you?` — [`It's a good ticket: the payout is big`, `Nothing: break-even doesn't apply to parlays`, `The payout is too small for the chance; on average you lose`*] — why `22% is under the 25% it needs. A big payout can still be too small.`

## Lesson 16 — `id: 'correlated-legs'`, title `Same-game and correlated legs`, minutes `3`
Math comment: made-up game, Team A wins 60%, wins by 7+ 40%; ties ignored, so Team B wins 1 − 0.60 = 40%. "A by 7+" and "A wins": multiply 0.40 × 0.60 = 0.24 = 24%; real = 40% (every 7+ win is a win, so both hit exactly when leg 1 hits). "A by 7+" and "B wins": multiply 0.40 × 0.40 = 0.16 = 16%; real = 0% (can't both happen). No other numbers; no statistic about real same-game parlays, real books' prices, or how much cut they hold.
- explain:
  1. `Two legs are [[correlation|correlated]] when one hitting changes the other's chance. Then simple multiplying is wrong.`
  2. `Legs can pull together (one hitting makes the other more likely) or apart (less likely).`
  3. `Same-game legs are often connected. Which way, and by how much, is hard to know without lots of data.`
  4. `Books know this. They price a same-game [[parlay|parlay]] as one bet with their own math and cut, and some combos aren't offered at all.`
  5. `Connected isn't a loophole. The app's parlay math assumes separate legs, so treat it as a rough guide for same-game tickets.`
- example.title: `Made-up game, Team A vs Team B. Say Team A wins 60% of the time and wins by 7+ points 40% of the time.`
- example.lines:
  1. `Pull together: "Team A wins by 7+" and "Team A wins". Simple math: 40% × 60% = 24%.`
  2. `But every 7+ win is a win. Both hit whenever the first one does: the real chance is 40%, not 24%.`
  3. `Pull apart: "Team A wins by 7+" and "Team B wins" (40%). Simple math: 40% × 40% = 16%. Real chance: 0%. They can't both happen.`
  4. `Real same-game legs sit somewhere between these two extremes. You can conclude the simple math is off; you can't tell by how much, or whether the book's price is fair.`
- rule: `Same-game legs aren't separate coin flips. Don't just multiply.`
- quiz (answers 1, 2, 0):
  1. `Made-up: Team A wins 60% of the time and wins by 7+ 40% of the time. Chance a ticket with both legs hits?` — [`24%`, `40%: every 7+ win is also a win`*, `100%`] — why `Both hit whenever the 7+ leg hits, so it's 40%, not 40% × 60%.`
  2. `Same made-up game: one leg is "Team A wins", the other is "Team B wins". Chance both hit?` — [`25%`, `50%`, `0%: they can't both happen`*] — why `One team's win is the other's loss. Multiplying would be wrong.`
  3. `Your two same-game legs seem to help each other. What can you conclude?` — [`The simple math is off, and the book prices the combo itself, so it isn't automatically a good deal`*, `You found a loophole the book missed`, `The parlay is a great deal`] — why `Books know legs connect and price same-game parlays as one bet.`

## Glossary
No new words. Links use existing keys only: `combined-odds`, `break-even`, `juice`, `correlation`, `parlay` (all exist in `app/src/glossary.js`). Existing entries are not edited. Builder: if any key is missing, flag it; don't invent one.

## E15b — "Add a leg" demo (inside lesson 15)
**Pure function** in `app/src/parlay.js` (export it; no DOM):
`legLadder(legs)` — `legs`: array of `{ odds, chance }` (American odds valid per `odds.isValidAmericanOdds`; `0 < chance < 1`), length 1..`MAX_LEGS`. Returns `{ ok: false, error }` for bad input, else `{ ok: true, steps: [...] }` with one step per prefix k = 1..n: `{ legs: k, chance: product of chances, decimal: product of toDecimal, american: toAmerican(decimal), breakEven: 1 ÷ decimal, avgPer100: (chance × decimal − 1) × 100 }`. Uses the existing `toDecimal` / `toAmerican` / `formatAmerican`; `calculateParlay` and `allLegsChance` are unchanged.

**Fixed made-up legs** (constant `CLASSROOM_LEGS` in `parlay.js`, each `{ label, odds, chance }`): 1 `Team A to win` −1000, 0.89 · 2 `Team C +3.5` −110, 0.50 · 3 `Over 47.5 (Team E vs Team F)` −110, 0.50 · 4 `Team G −3` −110, 0.50 · 5 `Under 41.5 (Team I vs Team J)` −110, 0.50 · 6 `Team K +6.5` −110, 0.50. All different games.

**Expected steps (hand-checked; tests pin these, rounded as shown):**

| Legs | Chance all hit | Combined decimal | Pays (American) | Break-even | Average per $100 |
|---|---|---|---|---|---|
| 1 | 89% | 1.10 | −1000 | 90.9% | −$2.10 (0.89 × 1.10 − 1 = −0.021) |
| 2 | 44.5% | 2.10 (1.10 × 21/11) | +110 | 47.6% | −$6.55 (0.445 × 2.10 − 1) |
| 3 | 22.25% → 22.3% | 4.00909 (441/110) | +300.91 | 24.9% | −$10.80 |
| 4 | 11.125% → 11.1% | 7.65372 (9261/1210) | +665.37 | 13.1% | −$14.85 (0.11125 × 7.65372 = 0.85148) |
| 5 | 5.5625% → 5.6% | 14.61165 (194481/13310) | +1,361.16 | 6.8% | −$18.72 (0.055625 × 14.61165 = 0.81277) |
| 6 | 2.78125% → 2.8% | 27.89496 (4084101/146410) | +2,689.50 | 3.6% | −$22.42 (0.0278125 × 27.89496 = 0.77583) |

Each added −110 leg multiplies the chance by 0.50 but the payout by only 1.909, so the average loss grows every step.

**Card** (below the example, before the rule, like `tool: 'ev'`): lesson 15 gets `tool: 'parlay-ladder'`; `checkLesson` in `app/src/lesson-view.js` accepts `'ev'` or `'parlay-ladder'`. Reuse the `.card .ev-tool` look (no new colors). Content, top to bottom:
- eyebrow `Try it: add a leg` · one line `Made-up legs from different games. Chances are made up.`
- the current legs as a short list: label · price · `chance 89%`.
- one result row (`aria-live="polite"`): `Chance all hit 22.3%` (big) · `Pays +300.91` · `Needs 24.9%` · `Average −$10.80 per $100`. At 1 leg the row reads `1 leg = a single bet`.
- two buttons: `Add a leg` (disabled at 6) and `Remove a leg` (disabled at 1). Starts at 3 legs (matches the example). No typing, no stake box, nothing saved, no network.
- `.ev-tool` buttons use the double-tap guard pattern already used for lesson cards. 390 px wide fits without sideways scroll. Dahlia (Designer) does a design review after build.

## Files to touch
- E15a: `app/src/lessons.js` (append 2 lessons), tests: `app/test/lessons.test.js`, `quiz-content.test.js`, `quiz-browser.test.js`, `advanced-lessons.test.js`, `line-movement-lessons.test.js`, `e12-tester.test.js`, `learn.test.js` (wherever counts/last-lesson are pinned), new `app/test/parlay-lessons.test.js`, new fixture `app/test/fixtures/lessons-before-e15.json` (copy of `LESSONS` 1–14 before the change).
- E15b: `app/src/parlay.js`, `app/src/lesson-view.js` (tool check + card), `app/src/styles.css` only if a class is truly needed, `app/test/parlay.test.js` (or new `parlay-ladder.test.js`), one browser test.

## Tests
- Counts 14 → 16; quiz slot total 42 → 48; "Lesson N of 14" → "of 16", "Done so far: N of 14" → "of 16". `NO_VIDEO` adds `parlay-chances`, `correlated-legs`. Last-lesson checks move to `correlated-legs`; lesson 14 now has "Next lesson" → 15; end-of-course note moves to lesson 16.
- `LESSONS.slice(0, 14)` deep-equals `lessons-before-e15.json`.
- Recompute from the math comments: 22.25%, 4.00909, +300.91, 24.9%, 2.7 points, −$10.80, ~10.8% cut (0.8920), 25% / +264.46 / −$8.88 without leg 1; quiz 40%, 22.5%; lesson 16: 24% vs 40%, 16% vs 0%. Every quiz `answer` points at the choice marked * above.
- Banned-substring check on all text of lessons 15–16 and `CLASSROOM_LEGS` labels; no sportsbook names (reuse the existing list in tests).
- E15b: `legLadder(CLASSROOM_LEGS)` matches the table (chance to 4 decimals, decimal to 4, american to 2, breakEven to 3, avgPer100 to 2); chance strictly decreases and avgPer100 strictly decreases step by step; bad inputs (`[]`, 11 legs, chance 0 or 1 or 1.2, odds 0 or −50) return `ok: false` with a plain message; `calculateParlay` results unchanged (existing tests still pass).

## Acceptance checks
1. When I open Learn > Start here, I see 16 lesson rows; rows 1–14 look exactly as before, and rows 15–16 read "Why parlays are hard · 3 min" and "Same-game and correlated legs · 3 min", with no video chip and no new heading.
2. When I open lesson 14, "Next lesson" goes to lesson 15 ("Lesson 15 of 16"); 15 goes to 16; lesson 16 has no "Next lesson" and shows the end-of-course note.
3. When I read lesson 15's example, I see 22.25% (about 22%), +301 / $300.91, break-even 24.9%, 2.7 points short and about −$10.80 per $100, and redoing each by hand from the math comment gives the same numbers.
4. When I take lesson 16's quiz (score 2 of 3), mark it done and reload, `bl.learn.v1` holds `lessons['correlated-legs'] = { done: true, quiz: { best: 2, total: 3 } }`, with other saved lessons and `myths` untouched; same for `parlay-chances`.
5. (E15b) When I open lesson 15, the "Try it: add a leg" card starts at 3 legs showing 22.3% / +300.91 / 24.9% / −$10.80; tapping "Add a leg" 3 times shows 11.1%, 5.6%, 2.8% and the average getting worse each time, then the button is disabled; "Remove a leg" down to 1 shows 89% and "1 leg = a single bet".
6. When I read lessons 15–16, the demo and the math comments, I find no real team, no sportsbook name, no promise words (incl. substrings), no statistic presented as real; nothing new is requested from the network; 390 px wide fits; the 1-800-GAMBLER footer is still there; `node --test` passes.

## Questions for Nebula (spec defaults are safe; build can go ahead with them)
- **Q1 (same as E9/E12 Q1): Mark lessons 11+ "Advanced"?** a) No label (default). b) Prefix "Advanced: …". c) Wait for an "Advanced" group (separate task).
- **Q2: Videos for 15–16?** a) None for now (default). b) Tia writes 1-minute scripts; you record later. c) Script only lesson 15 (parlays are your topic on camera).
- **Q3: Use our real week-13 practice parlay as the example?** It has the same shape (+297, needs 25.2%, market chance about 22.6%). a) No, made-up only (default; matches the lessons' "made-up only" rule). b) Add one extra line in lesson 15: "Our Slip's week-13 practice parlay had the same shape," no prices. c) Show its real numbers too (needs your OK to put real prices in a lesson).
- **Q4: Link from Our Slip to lesson 15?** a) No (default). b) Add a small "Why parlays are hard (lesson 15)" link under the team parlay card (separate small task, after E15a).
- **Q5: Keep the "Add a leg" demo?** a) Yes, fixed made-up legs only (default). b) Also let people type their own chances (bigger change; risks people treating guesses as real). c) Skip the demo; lessons only.
