"""W2 football read v1.2: the "actual QB" of completed games, from play-by-play (Quant, 2026-12-02).

RULE IS FROZEN in backtests/w2_v1_2_preregistration.md (commit f03d0c6, made before this file existed).
The ONLY change from w2-v1.1: for COMPLETED games, history uses the QB who actually played (most qualifying
dropbacks in nflverse play-by-play) instead of nflverse's listed QB. It feeds exactly two inputs:
  factor 1: the usual starter (most frequent id in the team's previous 4 games; ties -> most recent),
  factor 7: each QB's past starts (the games in which he is the actual QB; dropback EPA credited as before).
The game being READ still uses the listed QB (or a qualifying v1.1 note, scripts/qb_sources.py). Using the
play-by-play QB of the game being read would be look-ahead, so it is never done. Every factor, cut-off, window,
weight and threshold is v1's (scripts/football_factors.py, untouched).

Actual QB of a completed team-game (pre-registration section 2), season >= 2009, both scores present:
  1. rows of that game with posteam == team, qb_dropback == 1, epa not missing, passer_id not missing;
  2. actual QB = the passer_id with the most such rows;
  3. tie for the most: listed QB among the tied ids -> listed; otherwise the tied id that sorts first as text;
  4. no pbp rows for the game / zero qualifying dropbacks for the team -> the listed QB (missing -> no id);
  5. no position check.
Games before 2009 have no play-by-play: they keep the listed QB (as v1).

Free nflverse data only (the same play-by-play v1 already downloads); zero EndzoneAPI / connector calls.
"""
import numpy as np
import pandas as pd

import football_factors as ff

VERSION = "w2-v1.2"
PREREG = "backtests/w2_v1_2_preregistration.md"
PBP_FIRST = 2009

# reason codes in the table (used = the id that history uses)
PBP = "pbp"                  # one passer had the most dropbacks
TIE_LISTED = "tie_listed"    # tie for the most, listed QB among them -> listed
TIE_TEXT = "tie_first_text"  # tie for the most, listed QB not among them -> first id as text
NO_PBP = "missing_pbp"       # the game has no play-by-play rows (e.g. not published yet) -> listed
ZERO_DB = "zero_dropbacks"   # the game has pbp but this team has no qualifying dropback -> listed
PRE_PBP = "before_2009"      # no play-by-play exists for the season -> listed
REASON_WORDS = {PBP: "play-by-play (most dropbacks)", TIE_LISTED: "tie in dropbacks, listed QB kept",
                TIE_TEXT: "tie in dropbacks without the listed QB, first id used",
                NO_PBP: "no play-by-play for this game yet, listed QB used",
                ZERO_DB: "no qualifying dropbacks in play-by-play, listed QB used",
                PRE_PBP: "before 2009 (no play-by-play), listed QB used"}


def _id(x):
    return x if isinstance(x, str) and x != "" else None


def pick_actual(counts, listed):
    """(actual id, reason) from {passer_id: qualifying dropbacks} and the listed id. Rules 2-4."""
    listed = _id(listed)
    counts = {k: int(v) for k, v in (counts or {}).items() if _id(k) and int(v) > 0}
    if not counts:
        return listed, ZERO_DB
    top = max(counts.values())
    tied = sorted(k for k, v in counts.items() if v == top)
    if len(tied) == 1:
        return tied[0], PBP
    if listed in tied:
        return listed, TIE_LISTED
    return tied[0], TIE_TEXT


def actual_qb_table(games, pbp):
    """One row per (completed game, team), every season in games.csv (games already through ff.prepare_games):
    game_id, season, team, gameday, gametime, listed, actual, reason, db_actual, db_listed, n_passers_tied."""
    g = games[games.home_score.notna() & games.away_score.notna()]
    base = pd.concat([
        pd.DataFrame({"game_id": g.game_id, "season": g.season, "team": g.home_team, "gameday": g.gameday,
                      "gametime": g.gametime, "listed": g.home_qb_id}),
        pd.DataFrame({"game_id": g.game_id, "season": g.season, "team": g.away_team, "gameday": g.gameday,
                      "gametime": g.gametime, "listed": g.away_qb_id})], ignore_index=True)
    db = pbp[(pbp.qb_dropback == 1) & pbp.epa.notna() & pbp.passer_id.notna() & pbp.posteam.notna()]
    cnt = db.groupby(["game_id", "posteam", "passer_id"]).size()
    per_team = {}
    for (gid, team, pid), n in cnt.items():
        per_team.setdefault((gid, team), {})[pid] = int(n)
    with_pbp = set(pbp.game_id.unique())
    rows = []
    for r in base.itertuples(index=False):
        listed = _id(r.listed)
        if int(r.season) < PBP_FIRST:
            actual, reason, c = listed, PRE_PBP, {}
        elif r.game_id not in with_pbp:
            actual, reason, c = listed, NO_PBP, {}
        else:
            c = per_team.get((r.game_id, r.team), {})
            actual, reason = pick_actual(c, listed)
        top = max(c.values()) if c else 0
        rows.append(dict(game_id=r.game_id, season=int(r.season), team=r.team, gameday=r.gameday,
                         gametime=r.gametime, listed=listed, actual=actual, reason=reason,
                         db_actual=int(c.get(actual, 0)) if actual else 0,
                         db_listed=int(c.get(listed, 0)) if listed else 0,
                         n_passers_tied=sum(1 for v in c.values() if v == top) if c else 0))
    t = pd.DataFrame(rows)
    return t.sort_values(["gameday", "gametime", "game_id", "team"]).reset_index(drop=True)


def build_team_games(games, pbp, table):
    """v1's ff.build_team_games with the `qb` column = actual QB (listed kept as `listed_qb`, plus `qb_reason`)."""
    tg = ff.build_team_games(games, pbp)
    m = table.set_index(["game_id", "team"])
    key = pd.MultiIndex.from_arrays([tg.game_id, tg.team])
    tg["listed_qb"] = tg["qb"]
    tg["qb"] = m["actual"].reindex(key).values
    tg["qb_reason"] = m["reason"].reindex(key).values
    return tg


def build_qb_starts(games, pbp, table):
    """v1's ff.build_qb_starts, but one row per (completed game since 2009, ACTUAL QB). Dropback EPA is credited
    exactly as v1 (qb_dropback == 1, epa present, by passer_id in that game)."""
    t = table[(table.season >= PBP_FIRST) & table.actual.notna()]
    s = pd.DataFrame({"game_id": t.game_id.values, "qb": t.actual.values, "gameday": t.gameday.values,
                      "gametime": t.gametime.values})
    db = pbp[(pbp.qb_dropback == 1) & pbp.epa.notna() & pbp.passer_id.notna()]
    a = db.groupby(["game_id", "passer_id"]).epa.agg(db_sum="sum", db_n="size")
    a.index.names = ["game_id", "qb"]
    s = s.set_index(["game_id", "qb"]).join(a).reset_index()
    s["db_sum"] = s.db_sum.fillna(0.0)
    s["db_n"] = s.db_n.fillna(0).astype(int)
    return s.sort_values(["gameday", "gametime", "game_id"]).reset_index(drop=True)


def build_history(games, pbp, table=None):
    """(v1.2 history for ff functions, actual-QB table)."""
    table = actual_qb_table(games, pbp) if table is None else table
    return ff.build_history(build_team_games(games, pbp, table), build_qb_starts(games, pbp, table)), table


def prev_games(history, team, gameday, n=4):
    """The team's previous n completed games before `gameday` (oldest first): listed vs actual vs used, reason.
    Same window as ff.team_context's prev_qbs (strictly earlier gameday)."""
    h = history["teams"].get(team)
    if h is None:
        return []
    k = int(np.searchsorted(h["day"], str(gameday), side="left"))
    d = h["df"].iloc[max(0, k - n):k]
    out = []
    for r in d.itertuples(index=False):
        listed, used = _id(getattr(r, "listed_qb", None)), _id(r.qb)
        reason = getattr(r, "qb_reason", None)
        from_pbp = reason in (PBP, TIE_LISTED, TIE_TEXT)
        out.append(dict(game_id=r.game_id, gameday=str(r.gameday), listed_qb_id=listed,
                        actual_qb_id=used if from_pbp else None, used_qb_id=used,
                        used="actual" if from_pbp else "listed",
                        reason=reason, reason_words=REASON_WORDS.get(reason), differs=listed != used))
    return out
