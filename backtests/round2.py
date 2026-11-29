"""Round 2 model search (Quant, 2026-11-28).

RULES ARE FROZEN in backtests/round2_preregistration.md (committed before this script existed).
This script only implements them. Do not edit rules here after seeing results.

R1 season overreaction | R2 big-win fade | R3 extreme totals over | R4 new-QB underdog
R5 EPA rating vs close (fit 1999-2015) | R7 turnover-luck regression.  (R6 rain skipped: not approved.)
Common: REG only, non-neutral, OAK->LV SD->LAC STL->LA, closing lines, actual closing price else -110,
risk $100/bet, pushes excluded from win %, conflicting sides in one game -> skip.
TEST 2016-2025 | look 1999-2015 (describe) | walk-forward 2026 wk 1-12.
Pass: one-sided exact binomial p < 0.05/27 = 0.00185 vs break-even AND >=6/10 seasons profitable AND
win % still above break-even with best season removed.

Data: data/nflverse/games.csv + nflverse pbp / team weekly stats cached in data/nflverse/cache/
(downloaded from github.com/nflverse/nflverse-data releases if missing). Zero EndzoneAPI calls.
Usage: python3 backtests/round2.py
"""
import json, math, os, urllib.request
import numpy as np
import pandas as pd
from scipy.stats import binom

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, "data", "nflverse", "cache")
BASE = "https://github.com/nflverse/nflverse-data/releases/download"
MAP = {"OAK": "LV", "SD": "LAC", "STL": "LA"}
ALPHA = 0.05 / 27
TEST = list(range(2016, 2026))
LOOK = list(range(1999, 2016))
WF_SEASON, WF_MAX_WEEK = 2026, 12


def fix(t):
    return MAP.get(t, t)


def cached(name, url):
    p = os.path.join(CACHE, name)
    if not os.path.exists(p):
        os.makedirs(CACHE, exist_ok=True)
        urllib.request.urlretrieve(url, p)
    return p


# ---------------------------------------------------------------- games
g_all = pd.read_csv(os.path.join(ROOT, "data", "nflverse", "games.csv"), low_memory=False)
for c in ["home_team", "away_team"]:
    g_all[c] = g_all[c].map(fix)
reg = g_all[(g_all.game_type == "REG")].copy()
reg = reg.sort_values(["season", "week", "gameday", "gametime", "game_id"]).reset_index(drop=True)
done = reg[reg.result.notna()].copy()  # completed games (for history)
# bettable universe: REG, non-neutral, completed, has spread & total, within windows
bet_games = done[(done.location == "Home") & done.spread_line.notna() & done.total_line.notna()]
bet_games = bet_games[(bet_games.season <= 2025) | ((bet_games.season == WF_SEASON) & (bet_games.week <= WF_MAX_WEEK))]


def price(odds):
    return -110.0 if pd.isna(odds) or odds == 0 else float(odds)


def payout(odds):  # profit on a $100 win
    return 100 * 100 / -odds if odds < 0 else odds


def be(odds):
    return -odds / (-odds + 100) if odds < 0 else 100 / (odds + 100)


def grade_side(row, side):
    """side: 'home','away' (ATS) or 'over'. Returns dict."""
    if side == "over":
        pts = row.home_score + row.away_score
        diff = pts - row.total_line
        odds = price(row.over_odds)
    else:
        diff = (row.result - row.spread_line) if side == "home" else (row.spread_line - row.result)
        odds = price(row.home_spread_odds if side == "home" else row.away_spread_odds)
    out = "W" if diff > 0 else ("L" if diff < 0 else "P")
    prof = payout(odds) if out == "W" else (-100.0 if out == "L" else 0.0)
    return dict(game_id=row.game_id, season=int(row.season), week=int(row.week), side=side,
                team=(row.home_team if side == "home" else row.away_team if side == "away" else "OVER"),
                line=float(row.total_line if side == "over" else row.spread_line), odds=odds,
                outcome=out, profit=round(prof, 2), be=be(odds))


def resolve(row, votes):
    """votes: list of 'home'/'away'. Conflicting -> skip; same -> one bet."""
    s = set(votes)
    if len(s) != 1:
        return None
    return grade_side(row, s.pop())


# ---------------------------------------------------------------- R1
def r1():
    bets = []
    for S in sorted(bet_games.season.unique()):
        prev = done[(done.season == S - 1) & done.spread_line.notna()]
        if prev.empty:
            continue
        m = pd.concat([
            pd.DataFrame({"team": prev.home_team, "ats": prev.result - prev.spread_line}),
            pd.DataFrame({"team": prev.away_team, "ats": prev.spread_line - prev.result})])
        avg = m.groupby("team").ats.mean().reset_index()
        avg = avg.sort_values(["ats", "team"], ascending=[False, True])  # ties -> alphabetical
        top = set(avg.team.iloc[:4])
        avg_b = avg.sort_values(["ats", "team"], ascending=[True, True])
        bottom = set(avg_b.team.iloc[:4])
        for _, r in bet_games[(bet_games.season == S) & (bet_games.week <= 4)].iterrows():
            v = []
            for side, team, opp in [("home", r.home_team, "away"), ("away", r.away_team, "home")]:
                if team in top:
                    v.append(opp)
                if team in bottom:
                    v.append(side)
            if v:
                b = resolve(r, v)
                if b:
                    bets.append(b)
    return bets


# ---------------------------------------------------------------- team-game long table (prior games)
def team_long(df):
    h = pd.DataFrame({"game_id": df.game_id, "season": df.season, "week": df.week, "team": df.home_team,
                      "margin": df.result, "qb": df.home_qb_id, "is_home": True})
    a = pd.DataFrame({"game_id": df.game_id, "season": df.season, "week": df.week, "team": df.away_team,
                      "margin": -df.result, "qb": df.away_qb_id, "is_home": False})
    return pd.concat([h, a]).sort_values(["season", "week"]).reset_index(drop=True)


TL = team_long(reg)  # includes not-yet-played games (margin NaN) so "previous game" is by schedule
TL["prev_margin"] = TL.groupby(["season", "team"]).margin.shift(1)
TL["prev_qb"] = TL.groupby(["season", "team"]).qb.shift(1)
TLi = TL.set_index(["game_id", "team"])


def r2():
    bets = []
    for _, r in bet_games.iterrows():
        v = []
        for side, team, opp in [("home", r.home_team, "away"), ("away", r.away_team, "home")]:
            pm = TLi.loc[(r.game_id, team), "prev_margin"]
            if pd.notna(pm) and pm >= 21:
                v.append(opp)
        if v:
            b = resolve(r, v)
            if b:
                bets.append(b)
    return bets


def r3():
    bets = []
    for S in sorted(bet_games.season.unique()):
        prev = reg[(reg.season == S - 1) & reg.total_line.notna()].total_line.values
        if len(prev) == 0:
            continue
        lo, hi = np.percentile(prev, 10), np.percentile(prev, 90)
        for _, r in bet_games[bet_games.season == S].iterrows():
            if r.total_line <= lo or r.total_line >= hi:
                bets.append(grade_side(r, "over"))
    return bets


def r4():
    bets = []
    for _, r in bet_games.iterrows():
        v = []
        for side, team in [("home", r.home_team), ("away", r.away_team)]:
            row = TLi.loc[(r.game_id, team)]
            dog = (r.spread_line < 0) if side == "home" else (r.spread_line > 0)
            if pd.notna(row.prev_qb) and pd.notna(row.qb) and row.qb != row.prev_qb and dog:
                v.append(side)
        if v:
            b = resolve(r, v)
            if b:
                bets.append(b)
    return bets


# ---------------------------------------------------------------- R5 EPA
def load_pbp():
    cols = ["game_id", "season", "posteam", "defteam", "play_type", "epa", "qb_kneel", "qb_spike"]
    parts = []
    for y in range(1999, WF_SEASON + 1):
        p = cached(f"play_by_play_{y}.csv.gz", f"{BASE}/pbp/play_by_play_{y}.csv.gz")
        d = pd.read_csv(p, usecols=cols, low_memory=False)
        d = d[d.play_type.isin(["pass", "run"]) & d.epa.notna() & (d.qb_kneel.fillna(0) == 0)
              & (d.qb_spike.fillna(0) == 0)]
        parts.append(d)
    d = pd.concat(parts)
    d["posteam"] = d.posteam.map(fix)
    d["defteam"] = d.defteam.map(fix)
    off = d.groupby(["game_id", "posteam"]).epa.agg(["sum", "count"]).rename(columns={"sum": "oe", "count": "on"})
    de = d.groupby(["game_id", "defteam"]).epa.agg(["sum", "count"]).rename(columns={"sum": "de", "count": "dn"})
    off.index.names = ["game_id", "team"]
    de.index.names = ["game_id", "team"]
    return off.join(de, how="outer").fillna(0).reset_index()


def r5():
    tg = load_pbp()
    # chronological order of all games (REG + POST) by gameday
    order = g_all[["game_id", "gameday", "season", "week"]].drop_duplicates()
    tg = tg.merge(order, on="game_id", how="left").sort_values(["gameday", "game_id"])
    rating = {}
    for team, d in tg.groupby("team"):
        d = d.reset_index(drop=True)
        cs = d[["oe", "on", "de", "dn"]].cumsum()
        for i in range(len(d)):
            if i >= 16:  # previous 16 games: rows i-16 .. i-1
                s = cs.iloc[i - 1] - (cs.iloc[i - 17] if i >= 17 else 0)
                rating[(d.game_id[i], team)] = s["oe"] / s["on"] - s["de"] / s["dn"]
    # 2026 games not yet in pbp (unplayed) would need ratings too, but we only bet completed games.
    gg = bet_games.copy()
    gg["hr"] = [rating.get((a, b)) for a, b in zip(gg.game_id, gg.home_team)]
    gg["ar"] = [rating.get((a, b)) for a, b in zip(gg.game_id, gg.away_team)]
    gg = gg[gg.hr.notna() & gg.ar.notna()].copy()
    gg["diff"] = gg.hr - gg.ar
    fit = gg[gg.season.isin(LOOK)]
    b, a = np.polyfit(fit["diff"].values, fit.result.values, 1)
    gg["pred"] = a + b * gg["diff"]
    bets = []
    for _, r in gg.iterrows():
        e = r.pred - r.spread_line
        if e >= 3.0:
            bets.append(grade_side(r, "home"))
        elif e <= -3.0:
            bets.append(grade_side(r, "away"))
    return bets, dict(a=float(a), b=float(b), fit_games=int(len(fit)))


# ---------------------------------------------------------------- R7 turnovers
def r7():
    parts = []
    for y in range(1999, WF_SEASON + 1):
        p = cached(f"stats_team_week_{y}.csv", f"{BASE}/stats_team/stats_team_week_{y}.csv")
        parts.append(pd.read_csv(p, low_memory=False))
    st = pd.concat(parts)
    st = st[st.season_type == "REG"].copy()
    st["team"] = st.team.map(fix)
    st["opponent_team"] = st.opponent_team.map(fix)
    gv = ["passing_interceptions", "sack_fumbles_lost", "rushing_fumbles_lost", "receiving_fumbles_lost"]
    st["give"] = st[gv].fillna(0).sum(axis=1)
    opp = st[["season", "week", "team", "give"]].rename(columns={"team": "opponent_team", "give": "take"})
    st = st.merge(opp, on=["season", "week", "opponent_team"], how="left")
    st["tom"] = st["take"] - st["give"]
    st = st.sort_values(["season", "week"])
    st["cum"] = st.groupby(["season", "team"]).tom.cumsum() - st.tom  # prior games only
    st["n"] = st.groupby(["season", "team"]).cumcount()
    st["pg"] = st["cum"] / st["n"].replace(0, np.nan)
    key = {(int(s), int(w), t): v for s, w, t, v in zip(st.season, st.week, st.team, st.pg)}
    bets = []
    for _, r in bet_games[bet_games.week >= 6].iterrows():
        h = key.get((int(r.season), int(r.week), r.home_team))
        a = key.get((int(r.season), int(r.week), r.away_team))
        if h is None or a is None or pd.isna(h) or pd.isna(a):
            continue
        if abs(h - a) >= 1.0 - 1e-9:
            bets.append(grade_side(r, "home" if h < a else "away"))
    return bets


# ---------------------------------------------------------------- grading
def wilson(w, n, z=1.96):
    if n == 0:
        return (None, None)
    p = w / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return (round(c - h, 4), round(c + h, 4))


def summarize(bets):
    df = pd.DataFrame(bets)
    if df.empty:
        return dict(n=0)
    g = df[df.outcome != "P"]
    w, l, p = int((df.outcome == "W").sum()), int((df.outcome == "L").sum()), int((df.outcome == "P").sum())
    n = w + l
    bev = float(g.be.mean()) if n else None
    pval = float(binom.sf(w - 1, n, bev)) if n else None
    return dict(n=len(df), wins=w, losses=l, pushes=p, win_pct=round(w / n, 4) if n else None,
                breakeven=round(bev, 4) if bev else None, profit=round(float(df.profit.sum()), 2),
                roi=round(float(df.profit.sum()) / (100 * len(df)), 4), p_one_sided=pval,
                ci95=wilson(w, n))


def evaluate(name, bets, extra=None):
    df = pd.DataFrame(bets)
    test = df[df.season.isin(TEST)]
    look = df[df.season.isin(LOOK)]
    wf = df[(df.season == WF_SEASON) & (df.week <= WF_MAX_WEEK)]
    s_test = summarize(test.to_dict("records"))
    by = {}
    for S in TEST:
        by[S] = summarize(test[test.season == S].to_dict("records"))
    seasons_pos = sum(1 for S in TEST if by[S].get("n", 0) and by[S]["profit"] > 0)
    prof = {S: (by[S]["profit"] if by[S].get("n", 0) else 0.0) for S in TEST}
    best = max(prof, key=prof.get)
    rem = summarize(test[test.season != best].to_dict("records"))
    best_share = (prof[best] / s_test["profit"]) if s_test["profit"] > 0 else None
    c1 = s_test["p_one_sided"] is not None and s_test["p_one_sided"] < ALPHA and s_test["win_pct"] > s_test["breakeven"]
    c2 = seasons_pos >= 6
    c3 = rem.get("n", 0) > 0 and rem["win_pct"] > rem["breakeven"]
    s_wf = summarize(wf.to_dict("records"))
    return dict(rule=name, test=s_test, by_season=by, seasons_positive=seasons_pos, best_season=best,
                best_season_share_of_profit=round(best_share, 3) if best_share is not None else None,
                test_without_best_season=rem, look_1999_2015=summarize(look.to_dict("records")),
                walkforward_2026_wk1_12=s_wf, wf_note=("too few (<10 bets)" if s_wf.get("n", 0) < 10 else ""),
                checks=dict(p_below_alpha=bool(c1), six_of_ten_positive=bool(c2), above_be_without_best=bool(c3)),
                verdict="PASS" if (c1 and c2 and c3) else "FAIL", clv="n/a (bets at closing line)",
                extra=extra or {}, bets=df.to_dict("records"))


if __name__ == "__main__":
    out = {"alpha": ALPHA, "tests_counted": 27, "generated": "2026-11-28", "rules": []}
    out["rules"].append(evaluate("R1 season overreaction", r1()))
    out["rules"].append(evaluate("R2 big-win fade", r2()))
    out["rules"].append(evaluate("R3 extreme totals over", r3()))
    out["rules"].append(evaluate("R4 new-QB underdog", r4()))
    b5, x5 = r5()
    out["rules"].append(evaluate("R5 EPA rating vs close", b5, x5))
    out["rules"].append(evaluate("R7 turnover-luck regression", r7()))
    with open(os.path.join(ROOT, "backtests", "round2_results.json"), "w") as f:
        json.dump(out, f, indent=1, default=lambda o: o.item() if hasattr(o, "item") else str(o))
    for r in out["rules"]:
        t, w = r["test"], r["walkforward_2026_wk1_12"]
        print(f"{r['rule']:30s} n={t['n']} {t['wins']}-{t['losses']}-{t['pushes']} win={t['win_pct']} "
              f"be={t['breakeven']} roi={t['roi']} p={t['p_one_sided']:.4g} pos={r['seasons_positive']}/10 "
              f"noBest={r['test_without_best_season'].get('win_pct')} share={r['best_season_share_of_profit']} "
              f"look={r['look_1999_2015'].get('win_pct')}/{r['look_1999_2015'].get('n')} "
              f"wf={w.get('wins')}-{w.get('losses')}-{w.get('pushes')} {r['verdict']}")
    print("R5 fit", out["rules"][4]["extra"])
