# W2 — Football-first picks (spec, Planner 2026-11-29)

**Nebula's words (2026-11-29):** "We're not just going for the odds or the probability of it happening. I want us to really think in football terms: could this happen because XYZ happened?"

## What it does
For every upcoming game, Our Picks builds a **football read**: a short list of football factors, each leaning toward one side with a one-line reason. The side most factors favor is the football pick, with a strength (Strong / Lean / No pick). The market price stays visible next to it, with a plain note saying whether the market agrees. Covers **who wins**, **spread** and **total**.
Who uses it: Nebula, to pick and to explain picks on camera. Builds on W1 (`scripts/pick_reasons.py`), which already writes football bullets from `games.csv`.

## 1. Football factors (each gives a lean: side A, side B, or none)
Who-wins and spread use factors 1–9. Total uses 10–13 plus 5, 7, 8.

| # | Factor | Lean rule (Quant freezes exact cut-offs) | Data | Available today? |
|---|---|---|---|---|
| 1 | Starting QB | One team starts a backup or new QB → lean to the other team | games.csv `*_qb_name` vs usual starter (W1 already does this); Researcher confirms with a source | Yes (confirm in news) |
| 2 | Offense vs defense (EPA per play) | Team A offense EPA/play minus Team B defense EPA allowed, both ways; bigger edge gets the lean | nflverse play-by-play (cached in `data/nflverse/cache/` by `backtests/round2.py`) | Yes |
| 3 | Yards per play, both sides | Same pattern as #2 | play-by-play | Yes |
| 4 | Turnovers | Turnover margin per game, last 8 games | play-by-play / player stats | Yes |
| 5 | Red zone | Touchdown rate inside the 20, offense vs defense | play-by-play | Yes |
| 6 | Recent form | Point differential, last 5 games | games.csv | Yes |
| 7 | QB form | QB EPA per dropback / yards per attempt, last 4 starts | `stats_player_week_2026.csv.gz` | Yes |
| 8 | Key injuries (non-QB) | 2+ starters Out on one side's offense line, top receivers, or defense → lean away | nflverse `injuries_2026.csv` (same free GitHub address) + Researcher notes with links | **New free file** |
| 9 | Rest, travel, home | Short week (≤5 days) vs normal rest; 3+ time zones or 1,500+ miles of travel; home field | games.csv `*_rest`, `location`; distance from `data/stadiums.json` | Rest/home yes; travel **new calc, free** |
| 10 | Scoring pace | Both teams' points scored + allowed, and plays per game, vs league average | games.csv, play-by-play | Yes |
| 11 | Offense vs defense for points | Each offense's EPA vs the other defense, summed | play-by-play | Yes |
| 12 | Weather | Wind ≥15 mph or heavy rain/snow → Under; indoor → none | Open-Meteo forecast (already approved in app) + `data/stadiums.json` roof | Yes for upcoming games; **past weather only ~27% filled** (see backtest note) |
| 13 | Defense strength | Both defenses top-10 in EPA allowed → Under; both bottom-10 → Over | play-by-play | Yes |

No paid data, no EndzoneAPI credits. News and injuries come from the Researcher with a source link per item; an unsourced item is dropped.

## 2. The football read (shown per game)
- Each factor line: lean + one football sentence from real numbers, e.g. "Browns' defense allows 4.8 yards a play, 3rd best in the NFL." / "Raiders start their backup QB, Aidan O'Connell." Factors with no lean are hidden (count shown: "4 factors even").
- **Pick** = side with more factor leans. **Strength** from the net count (factors for minus against). Starting point for Quant to confirm and freeze: **Strong** = net 4+, **Lean** = net 2–3, **No pick** = net 0–1. Every factor counts 1 (equal weights) unless Quant pre-registers otherwise **before** running any test.
- **Spread:** the football pick covers only if the read is Strong or Lean; the card says plainly "they need to win by more than X". **Total:** Over/Under from factors 10–13 (+5, 7, 8) vs the line.
- **Market check** (always visible): market price + no-vig chance, then one of: "The market agrees" / "The market disagrees: it favors the Raiders." Both stay on the card.
- **"Could this happen because…"**: 1–2 "How this pick wins" bullets (built from the top supporting factors, e.g. "If Cleveland's defense keeps teams under 5 yards a play, a backup QB struggles to score.") and 1 "How it loses" bullet (built from the strongest opposing factor; if none, a stated common risk such as turnovers or the line already covering it). Templates only; no invented facts.
- Words: no "lock", "guaranteed", "free money". The page's top line keeps "Practice picks. Not proven yet."

## 3. Honesty guardrails (from DECISIONS 2026-11-27/28)
- Every past football-style model lost to the market (game-line v1; round 1; round 2 incl. EPA rating 50.8% vs 51.9% needed). This read may lose too; we say so.
- **Pre-registered:** Quant writes the factor rules, cut-offs and strength thresholds in `backtests/w2_preregistration.md` and commits it **before** any result is seen. No changes to make past results look better; any later change = a new version, tested fresh.
- **Backtest 2016–2025** of the frozen read (spread, total, who-wins) at closing prices, same bar as round 2. Until it passes, the picks are labeled **"Practice"**. Weather factor is skipped in the backtest where past weather is missing (the Open-Meteo archive still needs Nebula's OK); that's stated in the report.
- **Paper-tracked from night one:** every football pick (and No pick) is saved with timestamp, line and price **before kickoff**, graded after the final from free nflverse scores, and a **running record** (W–L–Push, win %, money per $100, closing-line value) shows on Our Picks.

## 4. Acceptance checks
1. When I open Our Picks for an upcoming game, I see a football pick (or "No pick") for who wins, spread and total, each with a strength and 3+ factor lines in plain football words with real numbers.
2. When I look under any football pick, I see the market price and whether the market agrees or disagrees, and both sides stay on screen.
3. When I tap a pick, I see 1–2 "How this pick wins" bullets and 1 "How it loses" bullet, all pointing to factors shown on the card.
4. When a game has a starting-QB change or a sourced injury, I see it as a factor line with a source link; when a fact has no source, it isn't shown.
5. When a game finishes, the next data refresh grades the pick and I see the running record change on Our Picks; picks saved after kickoff are rejected by the test suite.
6. When I search the Our Picks screen, I never see "lock" or "guaranteed", and I see "Practice" on football picks until Quant's backtest passes.

## 5. Roles
Quant (pre-registration, backtest, grading rules) · Researcher (injuries/QB news with sources, nflverse injuries file) · Builder (scripts + screen) · Designer (card layout matching Nebula's square-tile Our Picks, 2026-11-29) · Teacher (plain words + hover meanings for EPA, yards per play, red zone, short week) · Tester · Reviewer.

## 6. Tasks (build order) — size: about 3–4 nights total
- **W2a (Quant, M) — Ready.** Write and commit `backtests/w2_preregistration.md` (factors, cut-offs, thresholds, equal weights), then backtest 2016–2025 with `backtests/w2_football_read.py`; report like `round2_report.md`, every result incl. failures.
- **W2b (Builder + Researcher, M) — Ready after W2a's pre-registration is committed.** `scripts/football_read.py`: computes factors 1–13 for upcoming games from free data; add nflverse `injuries_<season>.csv` to `fetch_nflverse.py`; travel from `data/stadiums.json`; Researcher's sourced notes in a dated `research/` JSON. Unit tests on fixed sample games.
- **W2c (Builder + Quant, S) — Ready after W2b.** Paper log `data/paper/football-picks.json` (written before kickoff, never edited after), grading after finals, running record numbers in app data.
- **W2d (Designer → Builder + Teacher, M) — Waiting on Nebula (Q1).** Football read on Our Picks cards: factor lines, strength, market check, win/lose scenarios, running record, hover meanings.

## Questions for Nebula
**Q1. Where do football picks go on Our Picks?**
 a) They **replace** "Our model's picks" (old model retired; "Most likely" stays beside it). *(Planner's suggestion: v1 already lost to the market.)*
 b) Three sets side by side: Most likely, Our model's, Football picks.
 c) Football picks become the main lime "OUR PICK" box, and "Most likely" moves to a small line under it.
