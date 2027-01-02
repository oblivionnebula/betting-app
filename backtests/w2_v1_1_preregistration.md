# W2 "football read" v1.1: pre-registration (Quant, written 2026-12-01, BEFORE any v1.1 code or result existed)

Board task W2f. Parent rules: `backtests/w2_preregistration.md` (v1, commit 87a73a5). This file is committed
on its own, before any v1.1 code exists and before any v1.1 read, pick or backtest number has been computed,
so git history shows the rule came first. Nothing below may change after results are seen. A further
change = v1.2, with its own pre-registration.

What I looked at before writing this (inputs only, no v1.1 output): the week-13 rows of
`data/nflverse/games.csv` after tonight's W2e refresh (commit 130d69e; listed QB names), the Researcher's
`research/2026-week13-notes.json`, the code of `scripts/football_read.py`, `scripts/football_factors.py`,
`scripts/paper_log.py`, and the already-committed v1 week-13 read `data/football_read/2026-week13.json`
(made 2026-11-30, public in PR #16). No v1.1 read exists.

Zero EndzoneAPI / connector calls. Free nflverse data only. Practice only; no real-money use.

## 1. Exactly what changes from w2-v1 (and nothing else)

**One change: where the upcoming game's starting-QB id comes from.** v1 always uses nflverse's listed QB
(`home_qb_id` / `away_qb_id` in `games.csv`). v1.1 uses the QB named in a Researcher note instead, **only**
when that note qualifies (section 2) and names a different QB than nflverse lists.

The substituted QB id feeds exactly the two places v1 already uses the listed QB id for the game being read:
- factor 1 (Starting QB change): "this game's starter" vs usual starter;
- factor 7 (QB form, side and total): whose last 4 starts are measured.

Unchanged, word for word from v1: every factor, cut-off, look-back window, weight (1 vote each), the
Strong/Lean/No-pick thresholds (|net| ≥ 4 / 2–3 / 0–1), which factors count for side vs total, prices,
grading, payout math, and all history. In particular, the **usual starter** (factor 1) and every QB's
**past starts** (factor 7) still come from nflverse's listed QBs of *completed* games. v1.1 does not edit
history, even where a note disagrees with a completed game's listing.

## 2. What counts as a "sourced starting-QB note" (all must hold)

1. It is in `research/<season>-week<NN>-notes.json` for the same season and week (as v1's `load_notes`).
2. `type == "qb"` and `team` is one of the two teams in the game.
3. It has a `source_url` starting with `http://` or `https://` and non-empty `text`. No link → dropped
   (unsourced notes never count). Notes with a banned word are dropped, as in v1.
4. `conflicts_with_listed_qb == true` — the Researcher's own flag that this note is about who starts the
   upcoming game and disagrees with the list. Unflagged notes are never used to override, even if the QB
   they mention differs from nflverse (a note saying "X played last game" is not a claim about this game).
5. It has a structured `starter_name`: the QB the note's text says is starting (now, or in the team's most
   recent game when this game's starter isn't announced). Missing/empty → not used.
6. `starter_name` resolves to exactly one nflverse GSIS id: case-insensitive exact match (spaces collapsed)
   against every `home_qb_name` / `away_qb_name` in `games.csv` (any season, any team). Zero or 2+ ids →
   not used, reported as "unresolved name".

**Override rule.** For a team, take its qualifying notes. If none → nflverse listed QB (v1 behaviour).
If they name 2+ different ids → conflicting notes → nflverse listed QB, reported. If they name one id and it
equals nflverse's listed id → nflverse listed QB (no conflict any more). If it differs → **v1.1 uses the
note's QB** (id and name).

**Missing notes** (no notes file, wrong week, no qualifying note for a team) → nflverse listed QB.
So with no notes at all, v1.1 is v1 exactly.

`starter_name` is a new field. Going forward the Researcher fills it. For week 13 the Researcher's file has
no such field, so the Quant transcribes it, frozen here before any v1.1 code is run, for the four flagged
notes only (the field is added to the notes file in the next commit, nothing else in that file changes):

| Game | Team | Flagged note says (quote) | `starter_name` |
|---|---|---|---|
| 2026_13_BUF_NE | NE | "so Tommy DeVito is the New England Patriots' starter" | Tommy DeVito |
| 2026_13_LAC_TB | LAC | "would miss … Nov 29, 2026 game, with DJ Uiagalelei starting" | DJ Uiagalelei |
| 2026_13_PHI_ARI | ARI | "Josh Johnson made another start … in Week 12; Week 13's starter is not confirmed" | Josh Johnson |
| 2026_13_SF_NYG | SF | "with Mac Jones starting in his place" | Mac Jones |

Expected effect, stated before running: after tonight's refresh nflverse lists DJ Uiagalelei for LAC, so LAC
no longer conflicts (v1.1 = nflverse there). NE (Drake Maye listed), ARI (Carson Beck listed), SF (Brock
Purdy listed) should switch, if the names resolve. CLE: nflverse now lists Shedeur Sanders while the
Researcher's (unflagged) note says Deshaun Watson played the last game; by rule 4 this is **not** an override.
It will be reported for the Researcher to re-check. Honest caveat: ARI's and SF's notes themselves say week
13 is not confirmed. v1.1 swaps nflverse's guess for the most recent sourced starter; neither is certain.

## 3. Output (live read)

- Version string `w2-v1.1` on the read. Written to a NEW file `data/football_read/<season>-week<NN>-v1.1.json`.
  `data/football_read/2026-week13.json` (v1) and everything in `data/paper/` are not touched.
- Per game, per team, a `qb_source` record: which source was used (`nflverse` or `research_note`), the
  nflverse listed QB, the note's QB (if any), the note's source name and link, and the reason.
- Factor sentences name the QB actually used; a plain warning says when a note replaced the list.
- Default behaviour of `scripts/football_read.py` stays v1 (v1.1 only with an explicit version flag).

## 4. How it will be tested (and what can't be)

**The backtest limitation, plainly.** There are no Researcher notes for 2010–2025 (or 2026 weeks 1–12). For
completed games nflverse's listed QB *is* the actual starter, which is what v1's backtest already used. With
no notes, v1.1's rule falls back to nflverse for every historical game, so **a historical backtest of v1.1 is
identical to v1 by construction and cannot tell them apart.** Re-running it would not be a new test of edge,
and inventing past "notes" (e.g. from later knowledge) would be look-ahead. So:

- **No new edge test is counted.** The multiple-testing count stays at 33. v1's FAIL (all 6 tests) stands
  for v1.1's history. v1.1 is not "proven" and stays Practice; grades stay capped at B.
- What v1.1 actually does is make the *live* input closer to what the backtest assumed (the real starter),
  i.e. it is an input-fidelity fix, not a new idea expected to make money.

**Pre-registered checks (these are what will be reported):**
1. **Regression check (history).** On the current `games.csv` + play-by-play, run v1 and the v1.1 code path
   (no notes) on every game the v1 backtest reads (completed, regular season, not neutral site, 2010–2026),
   and confirm every factor
   lean, side net and total net is identical (count of games compared and count of mismatches; expected 0).
   Also report whether the TEST 2016–2025 totals still equal `backtests/w2_results.json` (nflverse may have
   revised old rows; if so, say how many bets differ — that would be a data change, not a v1.1 effect).
2. **Unit tests on fixed sample games** (synthetic data): override applied when flagged + sourced + resolved +
   different; ignored when no link, not flagged, no `starter_name`, unresolved/ambiguous name, two notes
   disagree, or note matches the list; only factors 1 and 7 can move; with no notes v1.1 == v1.
3. **Week 13 (2026) live read.** List every game where a QB source changed and every pick (who-wins, spread,
   total; side, strength, net) that differs between v1.1 and v1 **run on the same current data**, and also vs
   the v1 picks already logged on 2026-11-30 (those differ partly because the data refreshed). Why each
   changed, in plain words.
4. **Forward (the only real test).** v1.1 picks are paper-tracked as a separate track tagged `w2-v1.1`,
   before kickoff, never edited, graded like v1, with CLV. No judgement before 200+ graded out-of-sample
   bets per market; the bar is v1's pass bar, and the team rule (55%+ over 200+ bets) for calling anything
   "proven". v1 and v1.1 differ only on QB-conflict
   games (a few a week), so a v1-vs-v1.1 comparison will take seasons to mean anything. Reported, not
   claimed.

**Paper log tonight.** `scripts/paper_log.py` has a single `VERSION = "w2-v1"`, refuses reads of another
version, and de-duplicates on (game, market) without version — it does not support a second version
cleanly. So **v1.1 entries will not be appended tonight**; the report lists what would be logged. Adding a
version-aware log is a separate, reviewed task. The v1 log stays exactly as it is.
