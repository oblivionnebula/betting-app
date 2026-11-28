# Round 2 pre-registration (Quant, written 2026-11-28, BEFORE any result was computed)

Source of the ideas: `research/model-research-round2-2026-11-28.md` (Researcher). This file freezes
each rule so there are **no open knobs**. It is committed on its own, before `backtests/round2.py`
exists, so git history shows the rules came first. Nothing below may be changed after results are seen.
If the code has a bug (code does not do what this file says), the code is fixed and the fix is
disclosed in the report; the rule itself never changes.

Zero EndzoneAPI / connector calls. Free nflverse data only: `data/nflverse/games.csv` (already in the
repo), plus nflverse play-by-play (`pbp/play_by_play_<season>.csv.gz`) and team weekly stats
(`stats_team/stats_team_week_<season>.csv`) from the same GitHub releases address used by
`scripts/fetch_nflverse.py`. Downloads are cached locally and not committed (too large).

Rule #6 (rain under) is **skipped**: it needs the Open-Meteo archive, which Nebula has not approved.

## Common rules (apply to every hypothesis)

- **Games:** regular season only (`game_type == REG`), neutral-site games excluded (`location == Home` only).
- **Teams:** relocated teams mapped OAK→LV, SD→LAC, STL→LA everywhere (games, team stats, pbp).
- **Lines:** nflverse closing consensus lines. `spread_line` > 0 means the home team is favored by that
  many points; `result` = home score − away score. Home covers if `result > spread_line`; equal = push.
  Over wins if `home_score + away_score > total_line`; equal = push.
- **Prices:** every rule here is a spread (ATS) or total bet, never a moneyline. Use the actual nflverse
  closing price for the side bet (`home_spread_odds` / `away_spread_odds` / `over_odds`) when it is
  present; otherwise −110. Break-even for a bet = the price's implied probability (−110 → 52.38%).
  A rule's break-even = the average break-even of its graded (non-push) bets.
- **Stake:** risk $100 per bet. A win pays 100×100/|odds| for negative odds, or the odds for positive odds.
  Pushes = $0, reported, excluded from win %.
- **Conflicts:** if a rule says to bet both sides of the same game, skip the game. If both teams qualify
  but point to the same side, it is one bet.
- **Information:** only data available before kickoff (prior games, prior seasons, closing line).
  The listed starting QB in `games.csv` is treated as known at kickoff (starters are announced/inactive
  lists are public before kickoff).
- **Windows:** "look" 1999–2015 (described only; also the fit window for #5), **TEST 2016–2025**
  (the graded window), **walk-forward 2026 Weeks 1–12** (completed games only).
- **Closing-line value:** all bets are placed at the closing line, so CLV is zero by construction and
  cannot be measured with this data. Reported as "n/a".

## Frozen rules

**R1 — Season-to-season overreaction.** For each season S, each team's average ATS margin over its
season S−1 regular-season games (ATS margin = own final margin + own closing spread, i.e. home:
`result − spread_line`, away: `spread_line − result`). Rank all 32 teams (ties broken alphabetically by
team code). In Weeks 1–4 of season S: bet **against** the top-4 teams and **on** the bottom-4 teams, ATS.

**R2 — Big-win fade.** Bet ATS **against** any team whose previous regular-season game in the same
season was a win by 21 or more points. (Week 1 never qualifies.)

**R3 — Extreme totals over.** Cutoffs = 10th and 90th percentiles (numpy default, linear interpolation)
of the **previous** season's regular-season closing `total_line`. Bet the **over** when this game's
closing total is ≤ the 10th-percentile cutoff or ≥ the 90th-percentile cutoff.

**R4 — New starting QB, as an underdog.** A team's starter (`home_qb_id` / `away_qb_id`) differs from its
starter in its previous regular-season game of the same season, **and** the team closes as an underdog
(strictly getting points; pick'em does not count). Bet **on** that team ATS. (Week 1 never qualifies.)

**R5 — EPA rating vs the closing line.**
- Plays: nflverse pbp, `play_type` in {pass, run}, `epa` not missing, `qb_kneel == 0`, `qb_spike == 0`.
- Team rating before a game = (sum of offensive EPA / offensive plays) − (sum of EPA allowed / defensive
  plays), pooled over the team's **previous 16 games** (regular season and playoffs, crossing seasons).
  A team needs 16 prior games in the pbp data (from 1999 on), otherwise no rating and no bet.
- Predicted home margin = a + b × (home rating − away rating). a and b are fit **once** by ordinary least
  squares on 1999–2015 regular-season, non-neutral games with both ratings, target = `result`.
- Bet the **home** team ATS if predicted margin − `spread_line` ≥ 3.0; bet the **away** team ATS if
  `spread_line` − predicted margin ≥ 3.0.

**R7 — Turnover-luck regression.** From Week 6 on. Each team's season-to-date turnover margin per game
from its prior regular-season games of the same season only. Giveaways in a game =
`passing_interceptions + sack_fumbles_lost + rushing_fumbles_lost + receiving_fumbles_lost`
(nflverse team weekly stats); takeaways = the opponent's giveaways in that same game; margin =
takeaways − giveaways. When the two teams' per-game margins differ by **1.0 or more**, bet ATS **on the
team with the lower margin**.

## Multiple-testing correction

Tests to date: 20 before this round + 7 in round 2 (#1–#7, counting #6 even though it is skipped, to be
conservative) = **27**. Family-wise Bonferroni threshold: **one-sided p < 0.05 / 27 = 0.00185**.
p-value = exact one-sided binomial test of wins out of graded (non-push) TEST bets against the rule's
break-even.

## Pass bar (ALL must hold, TEST 2016–2025)

1. Win rate above break-even with one-sided p < 0.00185.
2. Profit positive (at $100/bet, stated prices) in **at least 6 of the 10** test seasons.
3. Not driven by one season: with the most profitable test season removed, the win rate is still above
   break-even.

Reported but not part of the pass/fail verdict: 1999–2015 direction (describe only), 2026 walk-forward
record (fewer than 10 bets = "too few"), share of TEST profit from the best season, 95% Wilson range.

A PASS still does not make a pick "proven" for real money; the app stays practice-only until Nebula decides.
A FAIL means "not proven", not "disproven": the Researcher's power table shows every rule here can only
detect true win rates around 58–63%.
