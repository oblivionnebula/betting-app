# W2 football read v1.1: QB input correction, results (Quant, 2026-12-01)

Rule frozen first in `backtests/w2_v1_1_preregistration.md` (commit 579ca30, committed on its own before any
v1.1 code or result). Code: `scripts/qb_sources.py` + `scripts/football_read.py --version w2-v1.1`.
Checks: `backtests/w2_v1_1_check.py` → `backtests/w2_v1_1_check.json`. New read:
`data/football_read/2026-week13-v1.1.json`. The v1 read (`2026-week13.json`) and `data/paper/` are untouched.
Free nflverse data only. Zero EndzoneAPI or connector calls.

## Plain-English summary (for Nebula)

- **What changed:** only *which quarterback the read assumes will start*. If the Researcher found a news story
  (with a link) saying a different QB starts than the nflverse list, v1.1 uses the news story's QB. Nothing
  else changed: same 13 questions, same cut-offs, same Strong/Lean/No pick rules.
- **Week 13:** three games used the news QB: **49ers (Mac Jones, not Brock Purdy)**, **Patriots (Tommy DeVito,
  not Drake Maye)** and **Cardinals (Josh Johnson, not Carson Beck)**. In all three **the pick stayed the same
  team at the same strength**. Only the vote count moved by one (table below).
- **Chargers:** no longer a conflict. After tonight's data refresh nflverse itself lists DJ Uiagalelei.
- **Past seasons:** v1.1 gives exactly the same picks as v1 (4,285 games, 0 differences). That's expected.
  There are no Researcher notes for past games, so this can't be a new test of whether the picks win.
  v1's result stands: **all 6 tests failed**. Still Practice, grades capped at B, no real money.
- **Paper log:** nothing was added tonight (reason below). v1's 42 logged entries are exactly as they were.

## Week 13: picks that changed, v1 → v1.1 (same data, same night)

| Game | QB used by v1.1 (source) | nflverse lists | Who wins / spread, v1 → v1.1 | Total | Why |
|---|---|---|---|---|---|
| SF @ NYG | Mac Jones (ClutchPoints) | Brock Purdy | SF Strong, net −5 → SF Strong, net −4 | Over Lean +2 (same) | Jones isn't SF's usual starter (Purdy started 3 of the last 4), so the "QB change" question now votes Giants. |
| PHI @ ARI | Josh Johnson (Sportsnaut) | Carson Beck | PHI Lean, net −3 → PHI Lean, net −2 | Over Lean +2 (same) | Johnson *is* ARI's usual starter lately, so the QB-change vote against Arizona goes away. |
| BUF @ NE | Tommy DeVito (Boston Globe) | Drake Maye | BUF Lean, net −2 → BUF Lean, net −3 | No pick (same) | DeVito isn't NE's usual starter *by nflverse's list*, so the QB-change question now votes Bills. |

The other 11 games: same QBs, same picks. The QB-form question (factor 7) didn't change a vote in any game.
Every pick still shows the market price beside it, and every v1.1 card warns that news can be wrong or
change before kickoff. ARI's and SF's own sources say week 13 isn't confirmed.

**Compared with the v1 picks logged on Nov 30:** 6 more games differ, but **because of tonight's data
refresh, not v1.1** (week 12's Sunday and Monday results were added). The big one: **CAR @ MIN flipped from
Vikings (Lean) to Panthers (Lean)**. JAX @ CHI total went from Under Lean to No pick, CIN, LAC @ TB, DET @ ATL
and HOU @ PIT moved by one vote. v1 run on today's data gives the same picks as v1.1 there.

## History regression (pre-registered check 1)

| Check | Result |
|---|---|
| Games compared (v1 vs v1.1, no notes), 2010–2025 + 2026 weeks 1–12, regular season, not neutral site | 4,285 |
| Games with any different factor vote, side net or total net | **0** |
| TEST 2016–2025 totals, all 6 tests, v1.1 vs stored `w2_results.json` | **identical** (e.g. spread S+L 926–937–45, −$6,024.90; who-wins S+L 1256–645–6, −$4,410.60) |

| Test (TEST 2016–25) | Bets | W–L–P | Win % | Break-even | Profit at $100 | Verdict (unchanged from v1) |
|---|---|---|---|---|---|---|
| Who wins S+L | 1,907 | 1256–645–6 | 66.1% | 67.6% | −$4,411 | FAIL |
| Who wins Strong | 1,025 | 714–308–3 | 69.9% | 72.5% | −$4,600 | FAIL |
| Spread S+L | 1,908 | 926–937–45 | 49.7% | 51.3% | −$6,025 | FAIL |
| Spread Strong | 1,026 | 493–507–26 | 49.3% | 51.2% | −$3,679 | FAIL |
| Total S+L | 750 | 354–388–8 | 47.7% | 51.6% | −$5,521 | FAIL |
| Total Strong | 43 | 18–24–1 | 42.9% | 51.5% | −$689 | FAIL |

95% ranges, p-values and by-season tables are unchanged; see `backtests/w2_report.md`. CLV: n/a (closing line).
No new test was counted (still 33). v1.1 can only be judged going forward, and it differs from v1 in only a
few games a week, so a v1-vs-v1.1 comparison will take seasons to mean anything.

## Extra diagnostic (NOT pre-registered; nothing was changed because of it)

The pre-registration assumed that for finished games, nflverse's listed QB is the real starter. I checked
how often the listed QB is **not** the QB with the most dropbacks in that game. This is an upper limit,
because a starter who gets hurt early also counts. **2016–2025: 172 of 5,278 team-games (3.3%). 2026 so far:
19 of 358 (5.3%).** These include **NE weeks 10 and 12: nflverse lists Drake Maye, but play-by-play shows
Tommy DeVito threw almost every pass.** So the assumption is mostly true, not exactly. For NE it matters:
nflverse's history makes Maye look like the usual starter. If DeVito has really started since mid-November,
he *is* the usual starter, and the BUF vote would be wrong. v1.1 does not fix history (frozen rule). A
history fix (e.g. usual starter = the QB with the most dropbacks) would be a new version, v1.2, with its own
pre-registration.

## Open items

- **CLE:** nflverse now lists Shedeur Sanders. The Researcher's note (not flagged) says Deshaun Watson played
  week 12. By rule, unflagged notes never override, so v1.1 uses Sanders. **The Researcher should re-check
  CLE's week-13 starter** and flag the note (with `starter_name`) if it conflicts.
- **LAC:** the flag on the Herbert note is now stale (nflverse lists Uiagalelei). Harmless: same QB, nflverse used.
- **`starter_name`:** for week 13 the Quant copied it into the 4 flagged notes, exactly as written in the
  pre-registration table. From now on the Researcher fills it in.

## Paper log: not appended

`scripts/paper_log.py` handles one version only. It refuses reads that aren't `w2-v1`, and it de-duplicates
on (game, market) without the version. So v1.1 entries would be blocked or would mix with v1's. Per the
pre-registration, **nothing was appended.** Dry run of what v1.1 *would* log (all kickoffs are still in the
future; first is Dec 4 01:15 UTC): **30 bets** (13 who-wins, 13 spread, 4 totals). Prices are the current
nflverse consensus. Full list in `backtests/w2_v1_1_check.json` → `week13.would_log_v1_1`. To start the v1.1
paper track, the log needs a reviewed, version-aware change (key = game, market, version) first.
