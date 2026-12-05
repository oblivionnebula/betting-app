# Task Board

Priority order, top first. Source: `BRIEF.md` (For the Streets – Betting Lab blueprint, incl. §8 additions).

## Waiting on Nebula
- [ ] **Prototype baseline** — `betting-lab-v14.html` is not in the repo. If Nebula attaches it, preserve an untouched copy under `prototype/` and inspect it before changing the interface. Until then, build from BRIEF.md. (See DECISIONS.md.)
- [ ] **E10 — Betting 101 lesson 10: decimal & fractional odds** — needs Q2 in `docs/specs/improvements-12.md`.
- [ ] **E16 — Bankroll Management Academy** (blueprint #8): unit, flat betting, % bankroll, drawdowns/variance, risk of ruin, chasing losses; seeded staking simulation (flat 1% vs chasing). Needs Q4 (responsible-gambling wording).
- [ ] **E19 — Learning dashboard** (blueprint #12): lessons done, quiz scores, mastered/needs practice, next lesson, learning-only badges. Needs Q1 + Q3.
- [ ] **E20 — Homepage/navigation refresh**: what first-time visitors see. Needs Q1.
- [ ] **E21 — Daily IQ challenge** and **E22 — Profiles/progress**: needs Q7 (per-device vs accounts).
- [ ] **E23 — MMA/UFC prop module**: later; needs Q6.
- [ ] **AI tutor** = T13 below: needs Nebula's OK (cost per question; must run on a server, no key in the app).

## Ready
W2. **(TOP — Nebula 2026-11-29) Football-first picks** — spec `docs/specs/w2-football-picks.md`. Picks come from a football read (QB, offense vs defense, turnovers, red zone, form, injuries, rest/travel, weather), market price shown beside it.
  - W2a. [x] **In review (PR #16, night 2026-11-30).** Pre-registered (commit 87a73a5) then backtested 2016–2025: all 6 tests FAIL, all lose money (`backtests/w2_report.md`). Stays Practice.
  - W2b. [x] **In review (PR #16).** `scripts/football_read.py` → `data/football_read/2026-week13.json` (14 games), sourced QB/injury notes `research/2026-week13-notes.json` (text only, no votes), `qb_warning` on NE/LAC/ARI/SF.
  - W2c. [x] **In review (PR #16).** Append-only paper log `data/paper/football-picks.json` — week 13 logged before kickoff (31 bets + 11 No pick), grading + running record numbers (record goes on screen in W2d).
  - W2e. [x] **In review (PR #16, night 2026-12-01).** nflverse refreshed through Mon Nov 30, app data rebuilt, week-12 reason tests moved to a frozen Nov 29 fixture, `docs/weekly-refresh.md` how-to. Paper log untouched.
  - W2h. [ ] **(Thu Dec 3 → Tue Dec 8) Grade week 13** — after Monday Dec 7's final: follow `docs/weekly-refresh.md` (refresh, rebuild, `python3 scripts/paper_log.py grade`). Ready on Dec 8.
  - W2f. [x] **In review (PR #16).** w2-v1.1 pre-registered first (579ca30), then built: sourced, flagged QB notes replace the listed QB. Week 13: SF, ARI, NE reads move by one vote; no pick changes team or strength. History identical to v1 (no notes in the past). New file `data/football_read/2026-week13-v1.1.json`; nothing added to the log (log handles one version only).
  - W2i. [x] **In review (PR #16, night 2026-12-02).** v1.2 pre-registered first (f03d0c6), then built (`scripts/actual_qb.py`): history uses the QB with the most dropbacks (294 of 9,618 team-games differ). All 6 tests FAIL, stays Practice (`backtests/w2_v1_2_report.md`). Week 13: no pick changes vs v1.1 (`data/football_read/2026-week13-v1.2.json`); not added to the paper log (log handles one version).
  - W2j. [x] **In review (PR #16).** CLE week 13 starter = Shedeur Sanders (Browns official, Nov 30), matches nflverse, no override. Watson played week 12, out for season.
  - W2k. [x] **In review (PR #16).** Fetch-log by-hand caveat copied into paper-log run notes; Results card now computed and dated ("Game lines: week 12": spread 4–2, total 4–5, ML 6–4, +$74), hidden when no graded week; duplicate noPy merged.
  - W2l. [x] **In review (PR #16, night 2026-12-03).** One shared rule in Python (`banned_in`) and JS (`plain.bannedIn`): promise words (lock/locks/guarantee/guaranteed/free money) always blocked except inside an exact real QB full name from games.csv. Notes guard uses it; week-13 read output byte-identical. Follow-up: when v1.2 data reaches the app, pass the QB names into `plain.bannedIn` (the app has no run-time word check yet).
  - W2g. [x] **In review (PR #16).** Tamper test checks every committed version (not only the latest), per-run line-source record + `data/nflverse/fetch_log.json`, times without a time zone refused, CLV counts of moved/unchanged lines.
  - W2d. [ ] (Designer → Builder + Teacher) Football read on Our Picks cards. Waiting on Nebula (Q1/Q2 in reports/2026-11-30.md, still unanswered). Also decide: track v1.1 as its own practice log? (Q in reports/2026-12-01.md)
W1. [x] **"Why this pick" in football terms** — **In review (PR, night/2026-11-29-3).** Needed 3 review rounds (QB wording); Manager allowed a one-line final fix because Nebula was live. — on every Our Picks card (Most likely + model picks) add 3–5 short bullets saying WHY in football words, built only from free nflverse data (`data/nflverse/games.csv`): records, last-5 results (W/L + score), points scored/allowed per game, home/away record; model picks also say what the model expects and the team-strength numbers behind it. Never invented; no "lock"/guarantees; one line that reasons are not proof.
**Education roadmap (blueprint "12 Improvements", 2026-11-28).** Spec: `docs/specs/improvements-12.md` — read its "Ground rules" and "Shared lesson framework" first. Practice/education only, made-up example prices, progress in `localStorage` key `bl.learn.v1` inside try/catch, no accounts.
E24. [x] **In review (PR #16, night 2026-12-03).** 30 questions (3 per lesson), one-line why, best score in `bl.learn.v1` as `lessons[id].quiz`, Done independent of quiz, double-tap guard. — **(TOP — Nebula 2026-11-28) Optional quiz + bullet-point lessons** — rewrite each Betting 101 lesson's explanation as 3–5 short bullets (same facts, fewer words; keep each lesson's Rule); add an optional "Quick quiz" (2–3 questions, one-line bullet "why") at the end of each lesson, skippable, best score saved in `bl.learn.v1`; "Mark as done" still works without the quiz.
E4. [x] **Built in PR #11 (`night/board-2026-11-28`), not merged — don't rebuild.** **Mythbusters** — 7 cards with True/False taps, answer as 2–3 bullets (unblocked by Nebula's quiz decision).
E1. [x] **Betting 101 framework + lesson 1** — Done (merged, PR #9).
E2. [x] **Betting 101 lessons 2–3** — **In review (PR #10, night/2026-11-28c).** Built in Nebula's live session together with lessons 4–9 (E7, E8) in the new no-quiz format.
E3. [x] **EV Classroom** — **In review (PR #10).** "Expected value" is lesson 10 in Betting 101 (no-quiz format) with EV calculator (±3-point range) and seeded Simulate 100/500/1,000 + Run again. Acceptance check 3 passes.
E5. [x] **Price compare v1** — **In review (PR #10).** "Compare two prices" card on Calculators (name still pending Q5). Acceptance check 5 passes.
E6. [x] **Glossary upgrade** — **In review (PR #10).** 9 new words; exact meaning / common mix-up / related words on 14 terms; hold and implied probability have their own entries. Acceptance check 6 passes.
E9. [x] **In review (PR #16, night 2026-12-04).** Spec `docs/specs/e9-advanced-lessons.md`. Lessons 11 Closing line value (CLV) and 12 Regression to the mean, each with bullets, made-up example, Rule, optional 3-question quiz; added after lesson 10, no "Advanced" label (pending Nebula). 299/299 tests.
T18. [x] **In review (PR #16, night 2026-12-03).** Reload tests load the app from a local test server (`app/test/serve.js`); 279/279 ×8, 290/290 ×5. — **Fix flaky reload tests** — browser tests that reload the page lose saved progress when the app is opened as a file in the headless test browser (Tester, 2026-11-28: 3 of 8 runs; 0 of 15 when served from a local web server). Load the app from a local test server in those tests. Test-only change; the app's saving works. Still flaky 2026-12-01: `intros.test.js:85` and lessons "survives reload" fail ~1 in 3 runs.
T23. [x] **In review (PR #16, night 2026-12-04).** Guard also covers lesson rows/cards (`[data-lesson-open]`, `[data-lesson-link]`) and "Try the calculator" (`ui.js`), because the second tap lands on the newly drawn list. — **Small: double-tap on "Back to Betting 101"** opens a lesson underneath (pre-existing, Tester 2026-12-03: 16–23 of 25 positions; no progress changes). Add `[data-lesson-back]` to the `e.detail > 1` guard in `app/src/lesson-view.js`.
T24. [x] **In review (PR #16, night 2026-12-04).** Allowed hosts: api.open-meteo.com, site.api.espn.com. — **Small test gap:** `browser.test.js` doesn't check which outside hosts the page contacts (Tester 2026-12-03). Add the same host guard the slip test uses.
T25. [ ] **Small wording (Reviewer 2026-12-04):** lesson 11 quiz Q2 "Which price you took beat the close?" → "Which of these prices would have beaten the close?" Also remove the stale lesson-10 note in the `COMING_SOON` comment in `app/src/lessons.js`.
E11. [ ] **Price compare v2: "Same bet, two lines"** — spec `docs/specs/e11-price-compare-v2.md`. New Calculators card under "Compare two prices": two lines + two made-up prices (spread / Over / Under) → final-score table showing where they win, push or lose (−2.5 wins, −3 pushes, −3.5 loses at a 3-point margin), break-even % per price, no "better bet" verdict. Defaults for Q1–Q3 in the spec; build can go ahead.
T26. [ ] **(Teacher) Glossary CLV example vs lesson 11** — the glossary `clv` entry compares break-even % with the vig left in (3.3 points); lesson 11 takes the vig out. Make them consistent so beginners don't see two methods.

00. [ ] **NEW PRIORITY (Nebula, 2026-11-27 2:52am): game lines first, props later.** Order: (1) T2 Game lines board — spread, total, moneyline for every game with break-even %, '?' terms and automatic weather; (2) T15 game-line backtests (FREE — nflverse has closing spread/total/moneyline + final scores for every game since 1999, no credits); (3) T1 Best Props after that.
0. [ ] **(superseded order) Tonight's focus (Nebula, 2026-11-27 2:10am):** start building the real app for football. Do T1, then T6 (parlay builder calculator), then T2 (game lines). Use the REAL schedule in `data/snapshots/2026-11-27-schedule.json` (27 games, Fri Nov 27 → Thu Dec 10, consensus lines) for game lines and game pickers; keep demo props until real props are pulled. Label consensus lines "Consensus", never BetMGM.
1. [ ] **T1 — First demo slice (BRIEF §7):** — show Grade + Evidence score + Why/Watch out on each card (DESIGN.md "Grades on every pick"); can load the real graded file `data/snapshots/2026_12_DEN_PIT-graded-receiving.json` as a second sample. load a snapshot → see Best Props → inspect price & evidence → copy a takeaway. Simplest web stack with a working preview and tests; mobile-first; keyboard-usable. Includes:
   - JSON snapshot schema (metadata, games, markets, evidence, analysis) documented with a working sample file — design the schema so later tasks can add weather, game lines, and last-5 over/under results without breaking it
   - Demo scenarios: (a) well-supported candidate, (b) stale/missing price → **Pass**, (c) whole-number line with a historical push
   - Validated JSON paste/import; invalid import shows a specific error and keeps the last valid dashboard state
   - Break-even math tests: -110 ≈ 52.38%, +120 ≈ 45.45%; push handling explained
   - Checks: alternate book never labeled BetMGM; demo never labeled live; no projection → no made-up edge; historical hit rate never shown as win probability
   - **"?" help bubbles** (BRIEF §8) on the Best Props card terms: line, American odds, break-even, push, Pass. Format: everyday example → what it means here → one-line rule. Build it as a reusable component every later screen uses.
   - Follow `DESIGN.md` (colors, type, layout, "?" sheet pattern), including: break-even % next to every price, corner help (`?` Ask/Words + `%` calculator) on every screen, underlined hover/tap terms (no ? icons except Break-even and Pass), the first-time tip, and the approved break-even / hit rate / Pass explanations
   - Narrow mobile viewport + keyboard checks
   - Document the freshness (stale) rule for Nebula's review
   - Stack suggestion (planner may refine): a static site with no build step (plain HTML/CSS/JS) so Nebula can try it by downloading `index.html` from GitHub and opening it in her browser — no Terminal. Logic in plain JS modules tested with Node's built-in test runner (`node --test`).

## Backlog — education roadmap (after E1–E6, blueprint order; spec `docs/specs/improvements-12.md`)
- [x] **E7, E8 — Betting 101 lessons 4–9** — built in PR #10 (no-quiz format), in review.
- [x] **E11 — Price compare v2** — moved to Ready (spec `docs/specs/e11-price-compare-v2.md`).
- [ ] **E11b — Pick a line from a made-up game board** (after E11): 3 fictional games; tapping a spread/total fills Line A + price in "Same bet, two lines". Outline at the bottom of the E11 spec; needs a Designer screen spec first.
- [ ] **E12 — Line Movement Academy** (#4): open/close, steam, reverse line movement, public %, news/limits; fictional −2.5 → −4.5: what you can / can't conclude; line move vs price move.
- [ ] **E13 — Glossary: search the whole learning library** (#5): lessons, myths and words from one search box.
- [ ] **E14 — Player Prop University, NFL module** (#6): averages with sample size, usage/role, matchup, injuries, home/away; fictional players.
- [ ] **E15 — Parlay Probability Classroom** (#7): combining chances, more legs = harder, independent vs correlated, pricing vs payout.
- [ ] **E17 — Research Classroom** (#9): label every Results/Backtest/Lab record Backtest / Hypothetical / Live paper pick; explainers on sample size, out-of-sample, overfitting, ROI/units, odds ranges, CLV (our own DECISIONS numbers only).
- [ ] **E18 — Handicapping Classroom** (#10): your estimate before the price, compare to break-even, what would change your mind, uncertainty.
- (E10, E16, E19–E23 and AI tutor are under **Waiting on Nebula**.)

## Backlog (after T1, in order)
- [ ] **T17 — Full-season game-line research model (free, nflverse play-by-play)**: build team efficiency (EPA per play offense/defense, success rate, turnover luck, red zone, pace, pressure) and injury/QB adjustments; PRE-REGISTER rules; train on 2018–2024, test untouched on 2025–2026 (out-of-sample). Target is a realistic, PROVEN edge (55%+ over 200+ out-of-sample bets), NOT a 70% hit rate — never keep adding filters until a number looks good (that's overfitting). Report every rule tried, including failures.
- [ ] **T15 — Game-line backtests (free)**: using `data/nflverse/games.csv` (closing spread/total/moneyline + scores, 1999→now), test simple pre-registered rules for spread, total and moneyline with walk-forward, break-even vs actual price, 95% range, by-season stability. Include weather (wind/temp) where present. Show results on the Backtest screen.
- [ ] **T16 — Automatic weather**: `data/stadiums.json` (lat/lon/roof for all 32 + international venues) and an Open-Meteo fetcher in the app (see DESIGN.md "Weather is automatic").
- [ ] **T14 — First forward test: DEN @ PIT** — graded picks (receiving yards) logged in `data/snapshots/2026_12_DEN_PIT-graded-receiving.json` BEFORE kickoff (made 2:45am PT). Grade them after the final with free nflverse stats (no credits).
  (original note: (Fri Nov 27)** — real props saved in `data/snapshots/2026-11-27-DEN_PIT-props.json` (542 prices, 7 books, 48 BetMGM lines). Before kickoff (12pm PT) the app records which props it would flag; after the final, grade each vs the exact BetMGM line (Won/Lost/Tie). Grading needs final player stats (EndzoneAPI ~5 credits; Nebula approves). Feed results into the Results screen.
2. [ ] **T2 — Game lines board (BRIEF §8):** BetMGM-style list of games with moneyline, spread, and over/under; tap a game to open its matchup. "?" on each bet type. Demo data until live data is verified.
3. [ ] **T3 — Matchup & player screens** — DATA: use free nflverse files in `data/nflverse/` (run `python3 scripts/fetch_nflverse.py 2026` to refresh) for last-5 games, targets, season stats, spreads/totals, roof/weather; no credits needed. (BRIEF §6, §8): verified kickoff, **weather**, last five completed games **including results vs the over/under**, season stats, opponent, usage; passing, RBs, QB rushing; "why this stat matters" per market; percentages and probabilities clearly labeled (historical rate ≠ win probability).
4. [ ] **T4 — Learn & practice** (BRIEF §6): spreads, moneylines, totals, props, American odds, break-even, pushes, line movement (line vs price moves); practice slip. Simulated only.
5. [ ] **T5 — Backtesting** (BRIEF §6, §8): markets in Nebula's order — 1) RB rushing yards, 2) QB passing yards, 3) WR receptions, 4) game totals (over/under); explicit threshold, timeframe, sample size, missing games, pushes, method; only data available before the decision; uncertainty shown; reproducible. Build and test on demo/fixture data first; real historical lines only after the EndzoneAPI check and with a credit estimate approved by Nebula. Then expand market by market toward "every prop".
6. [ ] **T6 — Parlay builder & calculator** (tonight, after T1): pick 2+ legs → combined odds, payout for any stake, combined break-even %, plain-English "all legs must win" warning, same-game correlation warning; then the finder (BRIEF §4, §6, §8): combine candidate legs; show total payout per $ risked, combined break-even, all-legs-must-hit risk, and correlation warnings. Rank by value against price and evidence, not payout alone (the biggest payout is usually the least likely). Educational; never places bets. Includes the four-leg educational example.
7. [ ] **T7 — Live research pilot** (BRIEF §6): only after Nebula verifies EndzoneAPI sign-in — one game, one market; confirm BetMGM coverage, weather, freshness, credit cost, data rights; recommend connector-to-JSON vs server-side.
8. [ ] **T10 — Results / track record** (BRIEF §9): every Best Props pick (and Pass) graded against the exact line and price shown; hit/miss/push record, hit rate, units at listed prices.
9. [ ] **T11 — Practice journal** (BRIEF §9): play-money bets with a "why I made this bet" note before kickoff, live odds/payout and live score, auto-settle at final (paper trading). Live data needs an approved credit estimate.
10. [ ] **T12 — Weekly parlay tracker** (BRIEF §9): log Nebula's weekly $50–100 parlay (she places any real bet herself; the app only records it): legs, stake, payout, legs hit, season net. Honest season summary.
11. [ ] **T8 — Game-day snapshots** (BRIEF §2): day-before and game-day research snapshots, after T7 decides the data path.
12. [ ] **T13 — AI helper (Ask)** (DESIGN.md): upgrade the glossary-matching Ask box to a real AI that explains anything on screen in the everyday-story format. Needs Nebula's approval: an AI service costs money per question and must run on a server so no key is ever in the app.
13. [ ] **T9 — Explainer videos** (BRIEF §8): let each "?" link to a short video. Later; needs Nebula's videos or a plan for making them.

## In progress

## Blocked

## Done
- [x] Blueprint added to `BRIEF.md` (2026-11-27)
- [x] Nebula's additions added as BRIEF §8 (2026-11-27)
- [x] EndzoneAPI connection verified (2026-11-27)
- [x] Look & feel concept v1 → `DESIGN.md` (2026-11-27)
