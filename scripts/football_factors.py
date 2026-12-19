"""W2 football read v1: shared factor code (Quant, 2026-11-30).

RULES ARE FROZEN in backtests/w2_preregistration.md (commit 87a73a5). This module only implements them.
Used by BOTH backtests/w2_football_read.py (backtest) and scripts/football_read.py (live, W2b), so the app
shows exactly what was tested. Do not change a rule here; a rule change is a new version (v2) with its own
pre-registration. Free nflverse data only; zero EndzoneAPI / connector calls. Needs pandas + numpy.

STABLE API (names and return shapes will not change in v1)
---------------------------------------------------------
Data preparation (run once; inputs are plain DataFrames, nothing is downloaded here):
  fix_team(code) -> str                         OAK->LV, SD->LAC, STL->LA (others unchanged)
  prepare_games(games_df) -> DataFrame          games.csv with teams mapped, gametime filled, sorted
  load_pbp_csv(path) -> DataFrame               reads ONE nflverse play_by_play_<season>.csv.gz, only PBP_COLS
  build_team_games(games, pbp) -> DataFrame     one row per (completed game, team): pf, pa, listed QB, EPA/yards
                                                sums, red-zone trips/TDs, giveaways/takeaways, has_pbp
  build_qb_starts(games, pbp) -> DataFrame      one row per (completed game, listed starting QB): dropback EPA sum/count
  league_baselines(games, pbp, season) -> dict  {'L_epa','L_rz','L_db'} from season-1 REG games
  build_history(team_games, qb_starts) -> dict  fast per-team / per-QB lookup object (pass it to the functions below)

Per-game inputs (everything strictly before `gameday`, 'YYYY-MM-DD'):
  team_context(history, team, gameday) -> dict  off_epa, def_epa, off_ypp, def_ypp, rz_off, rz_def, pf, pa (G10),
                                                to_margin (prev 8), pd5 (prev 5), prev_qbs (prev 4, oldest first)
  qb_form(history, qb_id, gameday) -> dict      {'db_epa': float|None, 'starts': n, 'dropbacks': n}
  defense_ranks(history, gameday, teams) -> {team: rank}   rank 1 = lowest def_epa (best); ties alphabetical

Factors (pure; numbers in, lean out). Each returns a dict:
  {'id': int, 'key': str, 'name': str, 'market': 'side'|'total', 'lean': +1|-1|0, 'value': float|None,
   'inputs': {...numbers used...}}
  side lean: +1 = home, -1 = away;  total lean: +1 = Over, -1 = Under;  0 = no lean (incl. missing input)
  f1_qb_change(home_prev_qbs, away_prev_qbs, home_qb, away_qb)
  f2_epa_matchup(h, a)                 h, a = team_context dicts
  f3_yards_per_play(h, a)
  f4_turnovers(h, a)
  f5_red_zone_side(h, a)
  f5_red_zone_total(h, a, L_rz)
  f6_recent_form(h, a)
  f7_qb_form_side(h_db, a_db)          EPA per dropback (None = missing)
  f7_qb_form_total(h_db, a_db, L_db)
  f9_rest_travel(home, away, season, home_rest, away_rest, stadiums)   stadiums = parsed data/stadiums.json
  f10_scoring_pace(h, a, total_line)
  f11_epa_total(h, a, L_epa)
  f12_wind(roof, wind)
  f13_defense_strength(h_rank, a_rank)
  (factor 8, non-QB injuries, is context only and has no function: it never counts.)

Combining:
  combine(factors) -> dict  {'side_net','side_pick' ('home'|'away'|None),'side_strength' ('Strong'|'Lean'|'No pick'),
                             'total_net','total_pick' ('over'|'under'|None),'total_strength'}
  strength(net) -> 'Strong' (|net|>=4) | 'Lean' (2-3) | 'No pick' (0-1)
  read_game(game, history, baselines, stadiums, ranks=None) -> dict
        game: mapping with home_team, away_team, season, gameday, home_qb_id, away_qb_id, home_rest,
              away_rest, total_line, roof, wind (missing values may be None/NaN)
        returns {'version','factors': [14 factor dicts in order 1,2,3,4,5s,5t,6,7s,7t,9,10,11,12,13],
                 **combine(...), 'home': team_context, 'away': team_context, 'home_qb': qb_form, 'away_qb': qb_form}

Live use (W2b), in order: games = prepare_games(read games.csv); pbp = concat(load_pbp_csv(p) for each season
file 2009..now); tg = build_team_games(games, pbp); qs = build_qb_starts(games, pbp);
hist = build_history(tg, qs); L = league_baselines(games, pbp, season); stadiums = json.load(stadiums.json);
then read_game(row, hist, L, stadiums) for each upcoming row. Live wind = Open-Meteo forecast put in row['wind'].
Note: `history` must include every completed game before the one being read (REG and POST).
"""
import math

import numpy as np
import pandas as pd

VERSION = "w2-v1"
MAP = {"OAK": "LV", "SD": "LAC", "STL": "LA"}
PBP_COLS = ["game_id", "posteam", "defteam", "play_type", "epa", "qb_kneel", "qb_spike", "yards_gained",
            "fixed_drive", "fixed_drive_result", "yardline_100", "interception", "fumble_lost",
            "fumbled_1_team", "qb_dropback", "passer_id"]
EPS = 1e-9  # "x >= cut" is tested as x >= cut - 1e-9 so float noise (0.04999999) cannot flip an exact tie

SIDE_FACTORS = ("qb_change", "epa_matchup", "yards_per_play", "turnovers", "red_zone_side", "recent_form",
                "qb_form_side", "rest_travel")                                   # 1,2,3,4,5,6,7,9
TOTAL_FACTORS = ("red_zone_total", "qb_form_total", "scoring_pace", "epa_total", "wind", "defense_strength")
#                                                                                # 5,7,10,11,12,13

TZ = {**{t: 0 for t in "ATL BAL BUF CAR CIN CLE DET IND JAX MIA NE NYG NYJ PHI PIT TB WAS".split()},
      **{t: 1 for t in "CHI DAL GB HOU KC MIN NO TEN".split()},
      **{t: 2 for t in "ARI DEN".split()},
      **{t: 3 for t in "LA LAC LV SEA SF".split()}}
OAKLAND = (37.7516, -122.2005)
SAN_DIEGO = (32.7831, -117.1196)


def fix_team(t):
    return MAP.get(t, t) if isinstance(t, str) else t


def _ge(x, cut):
    return x >= cut - EPS


def _le(x, cut):
    return x <= cut + EPS


def _ok(*xs):
    return all(x is not None and not (isinstance(x, float) and math.isnan(x)) for x in xs)


def _f(i, key, name, market, lean, value, **inputs):
    return dict(id=i, key=key, name=name, market=market, lean=int(lean),
                value=(None if value is None else float(value)), inputs=inputs)


# ================================================================ data preparation
def prepare_games(games):
    g = games.copy()
    for c in ("home_team", "away_team"):
        g[c] = g[c].map(fix_team)
    g["gametime"] = g["gametime"].fillna("").astype(str)
    g["gameday"] = g["gameday"].astype(str)
    return g.sort_values(["gameday", "gametime", "game_id"]).reset_index(drop=True)


def load_pbp_csv(path):
    d = pd.read_csv(path, usecols=PBP_COLS, low_memory=False)
    for c in ("posteam", "defteam", "fumbled_1_team"):
        d[c] = d[c].map(fix_team)
    return d


def _plays(pbp):
    """Plays (P): pass/run, EPA present, no kneel, no spike."""
    return pbp[pbp.play_type.isin(["pass", "run"]) & pbp.epa.notna()
               & (pbp.qb_kneel.fillna(0) == 0) & (pbp.qb_spike.fillna(0) == 0)]


def _rz_drives(pbp):
    """One row per red-zone trip: (game_id, fixed_drive, team) with td flag."""
    d = pbp[pbp.posteam.notna() & (pbp.yardline_100 <= 20)]
    d = d[["game_id", "fixed_drive", "posteam", "fixed_drive_result"]].drop_duplicates(
        ["game_id", "fixed_drive", "posteam"])
    return pd.DataFrame({"game_id": d.game_id.values, "team": d.posteam.values,
                         "td": (d.fixed_drive_result == "Touchdown").astype(int).values})


def build_team_games(games, pbp):
    """One row per (completed game, team), any game type / location."""
    g = games[games.home_score.notna() & games.away_score.notna()]
    base = pd.concat([
        pd.DataFrame({"game_id": g.game_id, "team": g.home_team, "opp": g.away_team, "season": g.season,
                      "game_type": g.game_type, "gameday": g.gameday, "gametime": g.gametime,
                      "pf": g.home_score, "pa": g.away_score, "qb": g.home_qb_id}),
        pd.DataFrame({"game_id": g.game_id, "team": g.away_team, "opp": g.home_team, "season": g.season,
                      "game_type": g.game_type, "gameday": g.gameday, "gametime": g.gametime,
                      "pf": g.away_score, "pa": g.home_score, "qb": g.away_qb_id})])
    P = _plays(pbp)
    off = P.groupby(["game_id", "posteam"]).agg(off_epa_sum=("epa", "sum"), off_n=("epa", "size"),
                                                off_yds_sum=("yards_gained", "sum"))
    off.index.names = ["game_id", "team"]
    de = P.groupby(["game_id", "defteam"]).agg(def_epa_sum=("epa", "sum"), def_n=("epa", "size"),
                                               def_yds_sum=("yards_gained", "sum"))
    de.index.names = ["game_id", "team"]
    rz = _rz_drives(pbp).groupby(["game_id", "team"]).td.agg(rz_trips="size", rz_td="sum")
    give_i = pbp[(pbp.interception == 1) & pbp.posteam.notna()].groupby(["game_id", "posteam"]).size()
    give_i.index.names = ["game_id", "team"]
    give_f = pbp[(pbp.fumble_lost == 1) & pbp.fumbled_1_team.notna()].groupby(["game_id", "fumbled_1_team"]).size()
    give_f.index.names = ["game_id", "team"]
    t = base.set_index(["game_id", "team"]).join(off).join(de).join(rz)
    t["give"] = give_i.reindex(t.index).fillna(0).values + give_f.reindex(t.index).fillna(0).values
    t = t.reset_index()
    t["has_pbp"] = t.off_n.notna() | t.def_n.notna()
    for c in ("off_epa_sum", "off_n", "off_yds_sum", "def_epa_sum", "def_n", "def_yds_sum", "rz_trips", "rz_td"):
        t[c] = t[c].fillna(0.0)
    # opponent's red-zone trips/TDs and opponent's giveaways (= our takeaways) in the same game
    o = t[["game_id", "team", "rz_trips", "rz_td", "give"]].rename(
        columns={"team": "opp", "rz_trips": "opp_rz_trips", "rz_td": "opp_rz_td", "give": "take"})
    t = t.merge(o, on=["game_id", "opp"], how="left")
    return t.sort_values(["gameday", "gametime", "game_id"]).reset_index(drop=True)


def build_qb_starts(games, pbp):
    """One row per (completed game since 2009, listed starter): dropback EPA credited by passer_id."""
    g = games[games.home_score.notna() & games.away_score.notna() & (games.season >= 2009)]
    s = pd.concat([
        pd.DataFrame({"game_id": g.game_id, "qb": g.home_qb_id, "gameday": g.gameday, "gametime": g.gametime}),
        pd.DataFrame({"game_id": g.game_id, "qb": g.away_qb_id, "gameday": g.gameday, "gametime": g.gametime})])
    s = s[s.qb.notna()]
    db = pbp[(pbp.qb_dropback == 1) & pbp.epa.notna() & pbp.passer_id.notna()]
    a = db.groupby(["game_id", "passer_id"]).epa.agg(db_sum="sum", db_n="size")
    a.index.names = ["game_id", "qb"]
    s = s.set_index(["game_id", "qb"]).join(a).reset_index()
    s["db_sum"] = s.db_sum.fillna(0.0)
    s["db_n"] = s.db_n.fillna(0).astype(int)
    return s.sort_values(["gameday", "gametime", "game_id"]).reset_index(drop=True)


def league_baselines(games, pbp, season):
    """L_epa, L_rz, L_db for `season`, from season-1 regular-season games."""
    ids = set(games[(games.season == season - 1) & (games.game_type == "REG")].game_id)
    p = pbp[pbp.game_id.isin(ids)]
    P = _plays(p)
    rz = _rz_drives(p)
    db = p[(p.qb_dropback == 1) & p.epa.notna()]
    return dict(season=int(season),
                L_epa=float(P.epa.mean()) if len(P) else None,
                L_rz=float(rz.td.mean()) if len(rz) else None,
                L_db=float(db.epa.mean()) if len(db) else None)


def build_history(team_games, qb_starts):
    teams = {}
    for team, d in team_games.groupby("team"):
        d = d.sort_values(["gameday", "gametime", "game_id"]).reset_index(drop=True)
        teams[team] = dict(day=d.gameday.values.astype(str), df=d,
                           arr={c: d[c].values.astype(float) for c in
                                ("pf", "pa", "off_epa_sum", "off_n", "off_yds_sum", "def_epa_sum", "def_n",
                                 "def_yds_sum", "rz_trips", "rz_td", "opp_rz_trips", "opp_rz_td", "give", "take")},
                           has_pbp=d.has_pbp.values.astype(bool),
                           qb=[(q if isinstance(q, str) else None) for q in d.qb.values])
    qbs = {}
    for qb, d in qb_starts.groupby("qb"):
        d = d.sort_values(["gameday", "gametime", "game_id"]).reset_index(drop=True)
        qbs[qb] = dict(day=d.gameday.values.astype(str), db_sum=d.db_sum.values, db_n=d.db_n.values)
    return dict(teams=teams, qbs=qbs)


# ================================================================ per-game inputs
def team_context(history, team, gameday):
    """Rolling numbers from the team's games with gameday strictly before `gameday`."""
    out = dict(team=team, off_epa=None, def_epa=None, off_ypp=None, def_ypp=None, rz_off=None, rz_def=None,
               rz_trips=0, opp_rz_trips=0, pf=None, pa=None, to_margin=None, pd5=None, prev_qbs=[],
               games_g10=0)
    h = history["teams"].get(team)
    if h is None:
        return out
    k = int(np.searchsorted(h["day"], str(gameday), side="left"))  # rows [0, k) are strictly earlier
    if k == 0:
        return out
    A = h["arr"]
    out["prev_qbs"] = list(h["qb"][max(0, k - 4):k])  # listed starters, previous 4 completed games
    # pf / pa: previous 10 games (scores), pd5: previous 5 games
    i10 = slice(max(0, k - 10), k)
    out["pf"] = float(A["pf"][i10].mean())
    out["pa"] = float(A["pa"][i10].mean())
    i5 = slice(max(0, k - 5), k)
    out["pd5"] = float((A["pf"][i5] - A["pa"][i5]).mean())
    # pbp-based: previous 10 / 8 games that have pbp rows
    idx = np.nonzero(h["has_pbp"][:k])[0]
    w10 = idx[-10:]
    if len(w10):
        out["games_g10"] = int(len(w10))
        on, dn = A["off_n"][w10].sum(), A["def_n"][w10].sum()
        if on > 0:
            out["off_epa"] = float(A["off_epa_sum"][w10].sum() / on)
            out["off_ypp"] = float(A["off_yds_sum"][w10].sum() / on)
        if dn > 0:
            out["def_epa"] = float(A["def_epa_sum"][w10].sum() / dn)
            out["def_ypp"] = float(A["def_yds_sum"][w10].sum() / dn)
        tr, otr = A["rz_trips"][w10].sum(), A["opp_rz_trips"][w10].sum()
        out["rz_trips"], out["opp_rz_trips"] = int(tr), int(otr)
        if tr >= 10:
            out["rz_off"] = float(A["rz_td"][w10].sum() / tr)
        if otr >= 10:
            out["rz_def"] = float(A["opp_rz_td"][w10].sum() / otr)
    w8 = idx[-8:]
    if len(w8):
        out["to_margin"] = float((A["take"][w8] - A["give"][w8]).mean())
    return out


def qb_form(history, qb_id, gameday, n=4):
    out = dict(qb=qb_id, db_epa=None, starts=0, dropbacks=0)
    if not _ok(qb_id):
        return out
    q = history["qbs"].get(qb_id)
    if q is None:
        return out
    k = int(np.searchsorted(q["day"], str(gameday), side="left"))
    s = slice(max(0, k - n), k)
    out["starts"] = int(k - max(0, k - n))
    out["dropbacks"] = int(q["db_n"][s].sum())
    if out["starts"] >= 2 and out["dropbacks"] > 0:
        out["db_epa"] = float(q["db_sum"][s].sum() / out["dropbacks"])
    return out


def defense_ranks(history, gameday, teams=None):
    """Rank teams by def_epa (own previous 10 pbp games before gameday). 1 = best (lowest)."""
    teams = teams or sorted(history["teams"])
    vals = []
    for t in teams:
        c = team_context(history, t, gameday)
        if c["def_epa"] is not None:
            vals.append((c["def_epa"], t))
    vals.sort()  # ties -> alphabetical team code
    return {t: i + 1 for i, (_, t) in enumerate(vals)}


# ================================================================ factors
def usual_starter(prev_qbs):
    """Most frequent id in the previous 4 starters (ties -> most recent). None if no ids."""
    ids = [q for q in prev_qbs if _ok(q)]
    if not ids:
        return None
    cnt = {}
    for q in ids:
        cnt[q] = cnt.get(q, 0) + 1
    top = max(cnt.values())
    for q in reversed(ids):  # most recent first
        if cnt[q] == top:
            return q


def f1_qb_change(home_prev_qbs, away_prev_qbs, home_qb, away_qb):
    hu, au = usual_starter(home_prev_qbs), usual_starter(away_prev_qbs)
    lean = 0
    if _ok(hu, au, home_qb, away_qb):
        hc, ac = home_qb != hu, away_qb != au
        if hc and not ac:
            lean = -1
        elif ac and not hc:
            lean = +1
    return _f(1, "qb_change", "Starting QB", "side", lean, None, home_usual=hu, away_usual=au,
              home_qb=home_qb, away_qb=away_qb)


def f2_epa_matchup(h, a):
    lean, v = 0, None
    if _ok(h["off_epa"], h["def_epa"], a["off_epa"], a["def_epa"]):
        v = (h["off_epa"] - h["def_epa"]) - (a["off_epa"] - a["def_epa"])
        lean = 1 if _ge(v, 0.05) else (-1 if _le(v, -0.05) else 0)
    return _f(2, "epa_matchup", "EPA matchup", "side", lean, v, home_off=h["off_epa"], home_def=h["def_epa"],
              away_off=a["off_epa"], away_def=a["def_epa"])


def f3_yards_per_play(h, a):
    lean, v = 0, None
    if _ok(h["off_ypp"], h["def_ypp"], a["off_ypp"], a["def_ypp"]):
        v = (h["off_ypp"] - h["def_ypp"]) - (a["off_ypp"] - a["def_ypp"])
        lean = 1 if _ge(v, 0.40) else (-1 if _le(v, -0.40) else 0)
    return _f(3, "yards_per_play", "Yards per play", "side", lean, v, home_off=h["off_ypp"],
              home_def=h["def_ypp"], away_off=a["off_ypp"], away_def=a["def_ypp"])


def f4_turnovers(h, a):
    lean, v = 0, None
    if _ok(h["to_margin"], a["to_margin"]):
        v = h["to_margin"] - a["to_margin"]
        lean = 1 if _ge(v, 0.5) else (-1 if _le(v, -0.5) else 0)
    return _f(4, "turnovers", "Turnovers", "side", lean, v, home_margin=h["to_margin"], away_margin=a["to_margin"])


def f5_red_zone_side(h, a):
    lean, v = 0, None
    if _ok(h["rz_off"], h["rz_def"], a["rz_off"], a["rz_def"]):
        v = (h["rz_off"] + a["rz_def"]) - (a["rz_off"] + h["rz_def"])
        lean = 1 if _ge(v, 0.10) else (-1 if _le(v, -0.10) else 0)
    return _f(5, "red_zone_side", "Red zone", "side", lean, v, home_off=h["rz_off"], home_def=h["rz_def"],
              away_off=a["rz_off"], away_def=a["rz_def"])


def f5_red_zone_total(h, a, L_rz):
    lean, v = 0, None
    if _ok(h["rz_off"], h["rz_def"], a["rz_off"], a["rz_def"], L_rz):
        v = (h["rz_off"] + a["rz_def"] + a["rz_off"] + h["rz_def"]) / 4 - L_rz
        lean = 1 if _ge(v, 0.05) else (-1 if _le(v, -0.05) else 0)
    return _f(5, "red_zone_total", "Red zone", "total", lean, v, home_off=h["rz_off"], home_def=h["rz_def"],
              away_off=a["rz_off"], away_def=a["rz_def"], league=L_rz)


def f6_recent_form(h, a):
    lean, v = 0, None
    if _ok(h["pd5"], a["pd5"]):
        v = h["pd5"] - a["pd5"]
        lean = 1 if _ge(v, 5.0) else (-1 if _le(v, -5.0) else 0)
    return _f(6, "recent_form", "Recent form", "side", lean, v, home_pd5=h["pd5"], away_pd5=a["pd5"])


def f7_qb_form_side(h_db, a_db):
    lean, v = 0, None
    if _ok(h_db, a_db):
        v = h_db - a_db
        lean = 1 if _ge(v, 0.10) else (-1 if _le(v, -0.10) else 0)
    return _f(7, "qb_form_side", "QB form", "side", lean, v, home_db=h_db, away_db=a_db)


def f7_qb_form_total(h_db, a_db, L_db):
    lean = 0
    if _ok(h_db, a_db, L_db):
        if _ge(h_db, L_db + 0.10) and _ge(a_db, L_db + 0.10):
            lean = 1
        elif _le(h_db, L_db - 0.10) and _le(a_db, L_db - 0.10):
            lean = -1
    return _f(7, "qb_form_total", "QB form", "total", lean, None, home_db=h_db, away_db=a_db, league=L_db)


def home_base(team, season, stadiums):
    if team == "LV" and 2016 <= int(season) <= 2019:
        return OAKLAND
    if team == "LAC" and int(season) == 2016:
        return SAN_DIEGO
    s = stadiums.get(team)
    return None if s is None else (float(s["lat"]), float(s["lon"]))


def miles(p, q):
    la1, lo1, la2, lo2 = map(math.radians, (p[0], p[1], q[0], q[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * 3958.8 * math.asin(math.sqrt(h))


def f9_rest_travel(home, away, season, home_rest, away_rest, stadiums):
    travel, dist, gap = 0, None, None
    hb, ab = home_base(home, season, stadiums), home_base(away, season, stadiums)
    if hb and ab:
        dist = miles(ab, hb)
    if home in TZ and away in TZ:
        gap = abs(TZ[home] - TZ[away])
    if (gap is not None and gap >= 3) or (dist is not None and _ge(dist, 1500)):
        travel = 1
    rest = 0
    if _ok(home_rest, away_rest):
        if away_rest <= 5 and home_rest >= 6:
            rest = 1
        elif home_rest <= 5 and away_rest >= 6:
            rest = -1
    s9 = travel + rest
    lean = 1 if s9 >= 1 else (-1 if s9 <= -1 else 0)
    return _f(9, "rest_travel", "Rest & travel", "side", lean, s9, miles=dist, zones=gap, travel=travel,
              rest=rest, home_rest=home_rest, away_rest=away_rest)


def f10_scoring_pace(h, a, total_line):
    lean, v, p = 0, None, None
    if _ok(h["pf"], h["pa"], a["pf"], a["pa"], total_line):
        p = (h["pf"] + a["pa"]) / 2 + (a["pf"] + h["pa"]) / 2
        v = p - total_line
        lean = 1 if _ge(v, 3.0) else (-1 if _le(v, -3.0) else 0)
    return _f(10, "scoring_pace", "Scoring pace", "total", lean, v, expected_points=p, total_line=total_line,
              home_pf=h["pf"], home_pa=h["pa"], away_pf=a["pf"], away_pa=a["pa"])


def f11_epa_total(h, a, L_epa):
    lean, v = 0, None
    if _ok(h["off_epa"], h["def_epa"], a["off_epa"], a["def_epa"], L_epa):
        v = (h["off_epa"] + a["def_epa"] + a["off_epa"] + h["def_epa"]) / 4 - L_epa
        lean = 1 if _ge(v, 0.03) else (-1 if _le(v, -0.03) else 0)
    return _f(11, "epa_total", "Offense vs defense (EPA)", "total", lean, v, league=L_epa)


def f12_wind(roof, wind):
    lean = 0
    indoor = isinstance(roof, str) and roof in ("dome", "closed")
    if not indoor and _ok(wind) and _ge(float(wind), 15):
        lean = -1
    return _f(12, "wind", "Weather (wind)", "total", lean, (float(wind) if _ok(wind) else None), roof=roof)


def f13_defense_strength(h_rank, a_rank):
    lean = 0
    if _ok(h_rank, a_rank):
        if h_rank <= 10 and a_rank <= 10:
            lean = -1
        elif h_rank >= 23 and a_rank >= 23:
            lean = 1
    return _f(13, "defense_strength", "Defense strength", "total", lean, None, home_rank=h_rank, away_rank=a_rank)


# ================================================================ combine
def strength(net):
    n = abs(int(net))
    return "Strong" if n >= 4 else ("Lean" if n >= 2 else "No pick")


def combine(factors):
    side = sum(f["lean"] for f in factors if f["key"] in SIDE_FACTORS)
    tot = sum(f["lean"] for f in factors if f["key"] in TOTAL_FACTORS)
    ss, ts = strength(side), strength(tot)
    return dict(side_net=int(side), side_strength=ss,
                side_pick=(None if ss == "No pick" else ("home" if side > 0 else "away")),
                total_net=int(tot), total_strength=ts,
                total_pick=(None if ts == "No pick" else ("over" if tot > 0 else "under")))


def _val(game, k):
    v = game.get(k) if hasattr(game, "get") else getattr(game, k, None)
    if v is None:
        return None
    try:
        if pd.isna(v):
            return None
    except (TypeError, ValueError):
        pass
    return v


def read_game(game, history, baselines, stadiums, ranks=None):
    """Full v1 read for one game. `game` = games.csv row (dict, pandas Series or namedtuple).
    `ranks` = defense_ranks(history, gameday) (computed here if None; pass it in to reuse per gameday)."""
    home, away = fix_team(_val(game, "home_team")), fix_team(_val(game, "away_team"))
    day = str(_val(game, "gameday"))
    h, a = team_context(history, home, day), team_context(history, away, day)
    if ranks is None:
        ranks = defense_ranks(history, day)
    hq = qb_form(history, _val(game, "home_qb_id"), day)
    aq = qb_form(history, _val(game, "away_qb_id"), day)
    L = baselines or {}
    fs = [
        f1_qb_change(h["prev_qbs"], a["prev_qbs"], _val(game, "home_qb_id"), _val(game, "away_qb_id")),
        f2_epa_matchup(h, a),
        f3_yards_per_play(h, a),
        f4_turnovers(h, a),
        f5_red_zone_side(h, a),
        f5_red_zone_total(h, a, L.get("L_rz")),
        f6_recent_form(h, a),
        f7_qb_form_side(hq["db_epa"], aq["db_epa"]),
        f7_qb_form_total(hq["db_epa"], aq["db_epa"], L.get("L_db")),
        f9_rest_travel(home, away, int(_val(game, "season")), _val(game, "home_rest"), _val(game, "away_rest"),
                       stadiums),
        f10_scoring_pace(h, a, _val(game, "total_line")),
        f11_epa_total(h, a, L.get("L_epa")),
        f12_wind(_val(game, "roof"), _val(game, "wind")),
        f13_defense_strength(ranks.get(home), ranks.get(away)),
    ]
    return dict(version=VERSION, factors=fs, **combine(fs), home=h, away=a, home_qb=hq, away_qb=aq)
