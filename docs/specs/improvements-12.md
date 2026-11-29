# Spec: "12 Improvements" education roadmap

Source: Nebula's uploaded blueprint "12 Improvements" (2026-11-28). Core positioning, in her words: **"Teach people how to think like informed handicappers — not simply what to bet."**

Who uses it: beginners who know nothing about betting (DESIGN.md plain-language rule), and Nebula herself, who is learning out loud on camera.

## Ground rules for every task in this spec

- **Education and practice only.** No "bet this", no real money, no sportsbook links. Every example price is made up and labeled "Example" (fictional teams like the existing `RIV @ LAK` demo, or "Team A / Team B"). Never present a real BetMGM price in a lesson.
- **No invented facts.** A lesson or myth may only cite a statistic if it is already in `DECISIONS.md` (for example our own backtest results) with the same numbers. Otherwise use a worked, labeled hypothetical ("Say a coin lands heads 55% of the time...").
- **A probability is always an assumption.** Anywhere a user types or sees a win %, the screen says whose estimate it is and that it can be wrong.
- **Progress is per device.** Stored in `localStorage` under one key, `bl.learn.v1`, read and written inside `try/catch` (same pattern as `remember()` in `app/src/screens.js`). If storage is blocked (private mode, file:// quirks), the app still works and keeps progress in memory for that visit. No accounts, no server.
- **Reward learning, never betting volume.** Nothing counts practice tickets, stakes or wins toward progress or badges.
- **Reuse what exists.** Math comes from `app/src/odds.js` (`parseAmericanOdds`, `breakEven`, `profit`, `formatOdds`, `formatPct`, `formatMoney`) and `app/src/parlay.js` (`toDecimal`). Words link to the glossary with `<button class="term" data-term="...">`. Teaching boxes use the `.learn` "🧠 Learning moment" style (DESIGN.md). New `app/src/*.js` files must be added to `SCRIPTS` in `app/build.js`, and `app/index.html` rebuilt with `node app/build.js`.
- **Tests:** logic in plain JS modules tested with `node --test`; screen behavior in the existing browser tests. Keyboard-usable, 390px wide, touch targets 44px+.
- **Footer stays:** "21+ ... 1-800-GAMBLER" is untouched on every new screen.

### Shared lesson framework (built in E1, reused by every lesson)

A lesson is plain data (no HTML strings in content), in a new `app/src/lessons.js`:

```
{ id, title, minutes, explain: [paragraphs], example: { title, lines[] },
  exercise: { kind: 'odds-input' | 'pick-one' | 'slider', prompt, answer, explainRight, explainWrong },
  quiz: [ { q, choices[3-4], answer (index), why } ]  // 3 to 5 questions
}
```

Lesson screen, top to bottom: progress bar ("Lesson 1 of N"), Explanation, Example (labeled "Example — made-up prices"), Try it (exercise with instant feedback), Quiz (one question at a time; after each answer show right/wrong + the "why"), Finish (score "4 of 5", buttons "Next lesson" and "Back to Betting 101").

"Done" = quiz finished at any score (best score kept). Mastery thresholds and badges are **not** part of this; they wait on Nebula (see Questions).

---

## 1. Betting 101 Learning Center

**What exists:** Learn tab has segments Our Picks (hidden when no picks), Games, Props, News (hidden when empty). Teaching today is scattered: page intros ("What this page does"), the first-time tip on Props, `.learn` boxes, glossary bottom sheets (story / on this screen / rule / formula), break-even cheat sheet and odds/stake sliders on Calculators, the four-leg parlay example. No ordered lessons, no exercises, no quizzes, no progress.

**Gap:** an ordered beginner path with practice and a quiz per lesson, and a visible progress indicator.

**Spec:**
- New Learn segment **"Start here"**, placed first in the segment row, opening a **Betting 101** list: each lesson row shows title, minutes, and status (Not started / Done · best score).
- Curriculum (lesson order): 1 Reading American odds · 2 Moneyline, favorites and underdogs · 3 Spreads and totals · 4 Props · 5 Parlays · 6 Implied probability and the vig · 7 Bankroll basics · 8 Line shopping · 9 Handicapping basics · 10 Decimal and fractional odds (pending Q2) · Advanced: 11 Closing line value (CLV) · 12 Regression to the mean.
- Lesson 1 "Reading American odds", all on a $100 basis: −110 = risk $110 to win $100 (break-even 52.4%); +120 = risk $100 to win $120 (45.5%); −200 = risk $200 to win $100 (66.7%); +250 = risk $100 to win $250 (28.6%). Exercise: "Type the profit on $100 at +150" → $150, and "at −125" → $80. Quiz 4 questions.
- Lesson 2: moneyline = pick the winner; minus side is the favorite, plus side the underdog; a favorite winning more often doesn't make it the better bet (links to Mythbusters "favorites are safer"). Example: Team A −180 / Team B +155.
- Lesson 3: spread as a head start (Team B +3.5 can lose by 3 and still win the bet); totals as combined points vs a line like 44.5; whole-number lines can push. Exercise: final score 24–21, which of four example bets won / lost / pushed.

**Tasks:** E1 (framework + lesson 1), E2 (lessons 2–3), E7 (lessons 4–6), E8 (lessons 7–9), E9 (advanced 11–12), E10 (lesson 10, waiting on Q2).

## 2. Interactive Sportsbook Simulator

**What exists:** Calculators tab: odds/stake sliders with Must win / Payout readout and a sentence; break-even cheat sheet; parlay builder. The % corner calculator does one price at a time. Games tab shows consensus lines with "Chance it hits" (no-vig market probability) and "Edge: not proven yet". Nothing compares two prices for the same bet or asks "which is better value at my estimate?"

**Gap:** a side-by-side price comparison with an assumed probability and an explained answer.

**Spec (v1, E5):** New Calculators card **"Compare two prices"** (name pending Q5). Inputs: bet type (Moneyline / Spread / Total, label only in v1), Price at Book A, Price at Book B (fictional book names only), and "Your estimated chance it wins" (%) with the note "This is your guess, not a fact." Output for each price: profit on $100, break-even %, and estimated value per $100 = p × profit − (1 − p) × stake. Verdict sentence: "At your 55% guess, +105 is the better price: it needs only 48.8% to break even." If both are below break-even: "At your guess, neither price clears break-even." Always add: "If your guess is wrong, this answer changes." Invalid odds use the existing `ODDS_ERROR` message.

**Later (E11, backlog):** line-change effect: same bet at a different number (e.g. −2.5 vs −3.5) and a "what happens if the final margin is exactly 3" explainer; pick a spread or total from a fictional game board.

## 3. Expected Value Classroom

**What exists:** glossary "Estimated edge" (projection minus break-even), "Break-even" with Nebula's coin-flip story and the 10-bet example, "Projection"; "Edge: not proven yet" on picks. No EV calculator, no simulation, no "good decision can lose" teaching.

**Spec (E3):** Learn > Start here gets an **"Expected value"** lesson (uses the E1 framework) covering: break-even vs your estimate; +EV / −EV; "a winning bet can be a bad decision, and a losing bet can be a good one"; why one result proves nothing. Its exercise is an **EV calculator**: odds, stake, "your estimated win %" → EV per bet and per 100 bets, with the uncertainty line "Your % is an estimate. If you're off by 3 points, the EV becomes $X to $Y" (show EV at estimate −3 and +3 points). **Simulate** buttons: 100 / 500 / 1,000 bets, plays them with the user's % and shows final profit, win %, and the worst losing streak; a "Run again" shows a different outcome to make variance visible. Simulation uses a seeded random generator in a pure function so tests are repeatable. Quiz 4 questions.

## 4. Line Movement Academy

**What exists:** glossary "Line", "Consensus line"; News page intro tip "the line usually moves fast once news breaks"; DECISIONS notes on line movement in backtests. No lesson.

**Spec (E12, backlog):** one lesson: opening vs closing line, steam, reverse line movement, public betting %, news and limits; worked fictional example: Team A opens −2.5 and closes −4.5. "What you can conclude" (the price to get Team A got worse; the market now rates Team A higher) vs "what you can't" (why it moved, who bet it, that Team A will cover). Also teaches line move vs price move (49.5 → 51.5 vs −110 → −130 at 49.5, from BRIEF §4).

## 5. Expanded Glossary

**What exists:** `app/src/glossary.js`, 44 terms, each with short / story / screen / rule (some with table, example, formula). Glossary tab has search; Ask box matches questions to terms. Existing: Juice (vig) (aliases include "hold"), Break-even (alias "implied probability"), Estimated edge, Push, Unit, ROI, Correlation / same-game, Bankroll, Projection.

**Gap:** missing terms (hold as its own entry, handle, implied probability as its own entry, expected value, CLV, steam, middle, hedging, variance); no technical definition, misconception, or related-terms fields.

**Spec (E6):** add optional fields `technical`, `misconception`, `related` (array of glossary keys) to entries; the bottom sheet shows them under "The exact meaning", "Common mix-up", and "Related words" (tappable). Add new entries: hold, handle, implied-probability, ev, clv, steam, middle, hedging, variance; move "hold" and "implied probability" out of the aliases of juice and break-even so each opens its own entry. Fill the new fields for those 9 plus the existing vig (juice), correlated parlays (correlation), push, unit, ROI (14 terms total). Existing story / rule text, especially Nebula's approved break-even, hit rate and Pass text, is not changed.

**Later (E13, backlog):** search across the whole learning library (lessons, myths, glossary) from the Glossary search box.

## 6. Player Prop University

**What exists:** Props segment with Best Props cards (grade, evidence score, why / watch out, hit rate vs break-even, "Why .5?" breakdown), "What's a prop?" learn box, prop glossary terms.

**Spec (E14, backlog), NFL module:** lessons on recent averages vs sample size (5 games is small), usage and role (targets, snaps, carries), matchup, injuries (a teammate out changes workload), home/away, with fictional players only. MMA/UFC module waits on Nebula (Q6).

## 7. Parlay Probability Classroom

**What exists:** parlay builder (combined odds, break-even, payout, all-legs warning, same-game correlation warning), four-leg example, glossary Parlay / Leg / Correlation / Combined odds.

**Spec (E15, backlog):** lesson: multiplying chances (two 52.4% legs = about 27.4%), why each added leg makes it harder, independent vs correlated legs, and how the payout compares to the true combined chance (pricing vs payout). Exercise uses the existing parlay math.

## 8. Bankroll Management Academy

**What exists:** glossary Bankroll, Unit (1–2% formula); footer with 1-800-GAMBLER. No staking lessons or simulation.

**Spec (E16, backlog, waiting on Q4 for responsible-gambling wording):** lesson on unit, flat betting, % of bankroll, drawdowns and variance, risk of ruin, chasing losses; staking simulation comparing flat 1% vs chasing (doubling after a loss) over the same seeded results.

## 9. Research Classroom

**What exists:** Progress > Results (graded practice picks), Backtest (every tested rule, including failures), Tickets; hidden Lab (`#lab`) with by-season results and goal bars; MODEL_PROVEN false everywhere.

**Spec (E17, backlog):** label every record on Results / Backtest / Lab as **Backtest** (past data), **Hypothetical** (made-up example) or **Live paper pick** (logged before kickoff); add short `.learn` explainers on sample size, out-of-sample testing, overfitting ("adding filters until a number looks good"), ROI/units, odds ranges and CLV, all quoting only our own numbers from DECISIONS.md.

## 10. Handicapping Classroom

**What exists:** pick cards show the team's reasoning (Why / Watch out); "Edge: not proven yet".

**Spec (E18, backlog):** lesson on a repeatable process: write your own estimate before looking at the price, compare to the market's break-even, list what would change your mind, and say how unsure you are. Exercise: given a fictional game and notes, enter your estimate, then see the price.

## 11. Betting Mythbusters

**What exists:** nothing.

**Spec (E4):** Learn > Start here gets **Mythbusters**: 7 cards, each a statement with "True" / "False" buttons; after tapping, reveal the answer and a 2–3 sentence explanation with a glossary link. Statements: (1) Favorites are safer bets. (2) Hot streaks mean a team or player will keep winning. (3) The public always loses. (4) A team that has lost a lot is "due" to win. (5) A trend that has hit lately proves there's value. (6) A winning record means you're making money. (7) Sharp bettors are always right. All seven are False or "Not quite". Explanations use break-even math or labeled hypotheticals, and may cite our own backtest numbers from DECISIONS.md. Answered cards are remembered in `bl.learn.v1` and show "7 of 7 answered".

## 12. Personalized Learning Dashboard

**What exists:** Progress tab is about pick results, not learning. E1–E4 store lesson and myth progress.

**Spec (E19, waiting on Q1/Q3):** lessons done, quiz scores, "mastered" / "needs practice", next lesson, and badges for learning milestones only.

## Other items from the doc's build order

- **Homepage / navigation refresh** (E20, waiting on Q1): what a first-time visitor sees first.
- **Daily IQ challenge** (E21, waiting on Q7).
- **Profiles / progress** (E22, waiting on Q7): no accounts today; per-device storage only.
- **AI tutor** = existing board task T13: needs Nebula's OK (cost per question, needs a server so no key is in the app).

---

## Acceptance checks for the first 6 tasks

1. When I open Learn, I see "Start here" first in the segment row, and tapping it shows Betting 101 with lesson 1 "Reading American odds" marked Not started.
2. When I finish lesson 1's quiz with 3 of 4 right, the list shows "Done · 3/4", and it is still there after I reload the page. With storage blocked, the lesson still works and nothing crashes.
3. When I type −110, $100 stake and 55% in the EV calculator, I see an expected value of about +$5.00 per bet, and tapping "Simulate 1,000" shows a final profit, win % and worst losing streak, plus the line that my % is a guess.
4. When I tap "False" on "Favorites are safer bets", I see the explanation and the card stays answered after reload.
5. When I compare −110 and +105 at a 50% estimate, I see break-evens of 52.4% and 48.8% and a verdict that +105 is the better price at my guess, with "If your guess is wrong, this answer changes."
6. When I search the Glossary for "CLV", "steam" or "hold", I get their own entries, each showing the exact meaning, a common mix-up, and tappable related words.

## Questions for Nebula

1. **What should a first-time visitor see first?** (a) Learn > Start here (Betting 101); (b) keep today's behavior (Our Picks when there are picks, else Games) with a "New? Start here" banner; (c) Start here only until lesson 1 is done, then today's behavior.
2. **Decimal and fractional odds?** (a) one short lesson near the end; (b) skip, US apps use American odds only; (c) a one-line mention inside lesson 1.
3. **When is a lesson "mastered"?** (a) 80%+ on its quiz; (b) 100%; (c) no mastery label, just scores.
4. **Responsible-gambling wording in the Bankroll lessons:** (a) reuse the footer text and 1-800-GAMBLER; (b) add a short "set a limit before you start" box; (c) Nebula writes it in her own voice.
5. **Name for the price-compare tool:** (a) "Sportsbook Simulator"; (b) "Price Checker"; (c) "Compare two prices". (Concern: "Sportsbook" may suggest real betting.)
6. **MMA/UFC module:** (a) later, after NFL is done; (b) not planned; (c) start when Nebula has UFC content to film.
7. **Daily IQ challenge and profiles:** (a) per-device only, no accounts; (b) skip for now; (c) accounts later (needs a server and privacy decisions).
