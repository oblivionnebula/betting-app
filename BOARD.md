# Task Board

Priority order, top first. Source: `BRIEF.md` (For the Streets – Betting Lab blueprint, incl. §8 additions).

## Waiting on Nebula
- [ ] **Prototype baseline** — `betting-lab-v14.html` is not in the repo. If Nebula attaches it, preserve an untouched copy under `prototype/` and inspect it before changing the interface. Until then, build from BRIEF.md. (See DECISIONS.md.)
- [ ] **E10 — Betting 101 lesson 10: decimal & fractional odds** — needs Q2 in `docs/specs/improvements-12.md`.
- (E16 Bankroll Academy moved to Ready, 2026-11-28 — Nebula asked for it tonight.)
- [ ] **E19 — Learning dashboard** (blueprint #12): lessons done, quiz scores, mastered/needs practice, next lesson, learning-only badges. Needs Q1 + Q3.
- [ ] **E20 — Homepage/navigation refresh**: what first-time visitors see. Needs Q1.
- [ ] **E21 — Daily IQ challenge** and **E22 — Profiles/progress**: needs Q7 (per-device vs accounts).
- [ ] **E23 — MMA/UFC prop module**: later; needs Q6.
- [ ] **AI tutor** = T13 below: needs Nebula's OK (cost per question; must run on a server, no key in the app).

## Ready
**Education roadmap (blueprint "12 Improvements", 2026-11-28).** Spec: `docs/specs/improvements-12.md` — read its "Ground rules" and "Shared lesson framework" first. Practice/education only, made-up example prices, progress in `localStorage` key `bl.learn.v1` inside try/catch, no accounts.
**TONIGHT #1 (Nebula, 2026-11-28 ~6:15am) — "WOW" DESIGN EXPLORATION, before everything else below.** Nebula: "Why is there no movement? It looks super plain corporate. I want 'wow, this is really thought out and aesthetically so pleasing' — something like Apple, a very well thought-out experience. Give me 10 different variations."
D1. [x] **10 design concepts** — **In review (night 2026-11-29, PR #11).** Gallery `design/concepts/index.html` (also a private preview page). Waiting on Nebula to pick one or a mix. Original task: **10 design concepts (Designer leads, Builder helps)** — build `design/concepts/index.html`: ONE self-contained gallery file (no internet, fonts bundled like the app) showing 10 named concepts side by side, each as a live, tappable phone-frame prototype (390×844) of the SAME three moments so they compare fairly: (a) app opening / Learning Center home with the FTS logo, (b) an Our Picks card (Chance it hits + chance chips + "Our practice pick"), (c) a game card where you tap a pick and it goes into the Bet Slip. Real content from the app (NE @ LAC, $100 wins…), made-up prices labelled.
   - Each concept must MOVE with intent: e.g. spring physics, shared-element transitions (card → detail), staggered reveals, scroll-driven effects, a satisfying "add to slip" moment, number count-ups, haptic-feeling button presses, depth/blur layers, a signature loading/intro moment for the logo. Smooth 60fps (transform/opacity only), honors `prefers-reduced-motion`.
   - Make the 10 genuinely different directions, each with a 1-line name + 2-line rationale on its card, for example: Apple-calm (glass, depth, springs); Vegas-night neon (lime glow done tastefully); Editorial/magazine (huge type, Barlow); Trading-terminal (Bloomberg-like data density, tickers); Playful/gamified (chips, confetti on lesson done); Brutalist street (poster type, hard cuts); Soft 3D/clay; Monochrome + one lime accent ultra-minimal; Card-stack/swipe (Tinder-like picks); Cinematic (full-bleed motion, video-like transitions). Keep brand anchors (FTS flask logo, lime #A3FF12, black) in every concept unless a concept explicitly explores a variation; no real team logos/photos; practice-only wording, 21+.
   - Quality bar: the Designer reviews each concept against "would this make someone say wow on a phone?" and cuts/redoes weak ones. Screenshot each concept (390 wide) into `design/concepts/shots/`.
   - Do NOT change the app itself tonight for this task — concepts only; Nebula picks one (or mixes) in the morning, then it gets built into the app.
   - In the morning report: one line per concept + how to open the gallery (download `design/concepts/index.html` from the PR and open it in a browser). If the Artifact tool is available, also publish the gallery as a private preview page and put its link in the report.
After D1, continue with the list below as time allows.

**TONIGHT #2 (Nebula, 2026-11-28 ~6am): the phone app comes first, the website later.** Build and check every task at phone width (360–390px) first; desktop layout is a later pass. Goal for tonight: empty the menu's "Coming soon" list. Do these in order (up to the usual 3, more if time allows):
E26. [x] **Menu: open what's already built** — **In review (2026-11-29, PR #11).** — in the ≡ menu, "Expected Value Classroom" opens Betting 101 lesson 10 (EV calculator) and "Sportsbook Simulator" opens the Compare two prices card on Calculators; remove their "Soon" chips. Small change; do it first.
E4. [x] **Mythbusters** — **In review (2026-11-29, PR #11).** See below; when built, the menu item opens it and its "Soon" chip goes.
E16. [ ] **Bankroll Academy** (moved up from Waiting on Nebula by Nebula's "work on this tonight"): spec in `docs/specs/improvements-12.md` #8. For responsible-gambling wording, reuse the app's existing approved footer text ("21+… Gambling problem? Call 1-800-GAMBLER") until Nebula answers Q4; list it in the report as a question. Menu item opens it; "Soon" chip goes.
E12. [ ] **Line Movement Academy** (moved up): spec #4 below. Menu item opens it; "Soon" chip goes.
E24. [ ] **(TOP — Nebula 2026-11-28) Optional quiz + bullet-point lessons** — rewrite each Betting 101 lesson's explanation as 3–5 short bullets (same facts, fewer words; keep each lesson's Rule); add an optional "Quick quiz" (2–3 questions, one-line bullet "why") at the end of each lesson, skippable, best score saved in `bl.learn.v1`; "Mark as done" still works without the quiz.
E4. [x] **Mythbusters** — **In review (2026-11-29, PR #11).** 7 cards with True/False taps, answer as 2–3 bullets (unblocked by Nebula's quiz decision). (Also listed under TONIGHT above.)
E1. [x] **Betting 101 framework + lesson 1** — Done (merged, PR #9).
E2. [x] **Betting 101 lessons 2–3** — **In review (PR #10, night/2026-11-28c).** Built in Nebula's live session together with lessons 4–9 (E7, E8) in the new no-quiz format.
E3. [x] **EV Classroom** — **In review (PR #10).** "Expected value" is lesson 10 in Betting 101 (no-quiz format) with EV calculator (±3-point range) and seeded Simulate 100/500/1,000 + Run again. Acceptance check 3 passes.
E5. [x] **Price compare v1** — **In review (PR #10).** "Compare two prices" card on Calculators (name still pending Q5). Acceptance check 5 passes.
E6. [x] **Glossary upgrade** — **In review (PR #10).** 9 new words; exact meaning / common mix-up / related words on 14 terms; hold and implied probability have their own entries. Acceptance check 6 passes.
E27. [ ] **Start here intro wording** — the intro still says "No quizzes, just one rule"; update it to match Nebula's optional-quiz decision (2026-11-28). Do together with E24.
T19. [ ] **Menu 'current page' after Back** — after "Back to Betting 101" (or leaving Parlay) the ≡ menu still highlights the last menu item. Small fix.
E9. [ ] **Betting 101 advanced lessons 11–12** — CLV; regression to the mean (moved up from backlog; no-quiz format).
T18. [ ] **Fix flaky reload tests** — browser tests that reload the page lose saved progress when the app is opened as a file in the headless test browser (Tester, 2026-11-28: 3 of 8 runs; 0 of 15 when served from a local web server). Load the app from a local test server in those tests. Test-only change; the app's saving works.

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
- [ ] **E11 — Price compare v2**: line-change effect (same bet at −2.5 vs −3.5), pick spread/total from a fictional board.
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
