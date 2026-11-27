# Task Board

Priority order, top first. Source: `BRIEF.md` (For the Streets – Betting Lab blueprint).

## Waiting on Nebula
- [ ] **Prototype baseline** — `betting-lab-v14.html` is not in the repo. If Nebula attaches it, preserve an untouched copy under `prototype/` and inspect it before changing the interface. Until then, build from BRIEF.md. (See DECISIONS.md.)
- [ ] **EndzoneAPI connection check** — only when Nebula explicitly asks: exactly one `list_teams` call with `division: "AFC West"`, report the result or exact error, stop. No other EndzoneAPI calls until then.

## Ready
1. [ ] **T1 — First demo slice (BRIEF §7):** load a snapshot → see Best Props → inspect price & evidence → copy a takeaway. Simplest web stack with a working preview and tests; mobile-first; keyboard-usable. Includes:
   - JSON snapshot schema (metadata, games, markets, evidence, analysis) documented with a working sample file
   - Demo scenarios: (a) well-supported candidate, (b) stale/missing price → **Pass**, (c) whole-number line with a historical push
   - Validated JSON paste/import; invalid import shows a specific error and keeps the last valid dashboard state
   - Break-even math tests: -110 ≈ 52.38%, +120 ≈ 45.45%; push handling explained
   - Checks: alternate book never labeled BetMGM; demo never labeled live; no projection → no made-up edge; historical hit rate never shown as win probability
   - Narrow mobile viewport + keyboard checks
   - Document the freshness (stale) rule for Nebula's review
   - Stack suggestion (planner may refine): a static site with no build step (plain HTML/CSS/JS) so Nebula can try it by downloading `index.html` from GitHub and opening it in her browser — no Terminal. Logic in plain JS modules tested with Node's built-in test runner (`node --test`).

## Backlog (after T1, in order)
2. [ ] **T2 — Matchup & player screens** (BRIEF §6): verified kickoff, last five completed games, season context, opponent, usage; passing, RBs, QB rushing; "why this stat matters" per market.
3. [ ] **T3 — Learn & practice** (BRIEF §6): spreads, moneylines, totals, props, American odds, break-even, pushes, line movement (line vs price moves); practice slip; four-leg educational parlay showing correlation and all-legs risk. Simulated only.
4. [ ] **T4 — Backtesting** (BRIEF §6): explicit market, threshold, timeframe, sample size, missing games, pushes, method; only data available before the decision; uncertainty shown; reproducible.
5. [ ] **T5 — Live research pilot** (BRIEF §6): only after Nebula verifies EndzoneAPI sign-in — one game, one market; confirm BetMGM coverage, freshness, credit cost, data rights; recommend connector-to-JSON vs server-side.
6. [ ] **T6 — Game-day snapshots** (BRIEF §2): day-before and game-day research snapshots, after T5 decides the data path.

## In progress

## Blocked

## Done
- [x] Blueprint added to `BRIEF.md` (2026-11-27)
