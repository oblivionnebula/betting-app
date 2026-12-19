"""W2 football read v1 backtest (Quant, 2026-11-30).

RULES ARE FROZEN in backtests/w2_preregistration.md (commit 87a73a5, made before this script existed).
This script only implements them; factor code is shared with the live app in scripts/football_factors.py.
Do not edit rules here after seeing results. A rule change = a new version with its own pre-registration.

Bets: side read (factors 1,2,3,4,5,6,7,9) -> who-wins (closing moneyline) + spread (closing spread);
      total read (factors 5,7,10,11,12,13) -> Over/Under (closing total). |net|>=2 graded; Strong = |net|>=4.
6 tests: {who-wins, spread, total} x {Strong+Lean, Strong only}. 33 tests counted -> one-sided p < 0.05/33.
Pass (TEST 2016-2025): p below bar (+ who-wins profit > 0), >= 6/10 seasons profitable, win % above
break-even with best season removed. Look 2010-2015 described; walk-forward 2026 = completed games.

Data: data/nflverse/games.csv + nflverse pbp 2009-2026 cached in data/nflverse/cache/ (downloaded from
github.com/nflverse/nflverse-data releases if missing), data/stadiums.json. Zero EndzoneAPI calls.
Usage: python3 backtests/w2_football_read.py
"""
import json, math, os, sys, urllib.request
import numpy as np
import pandas as pd
from scipy.stats import binom, norm

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import football_factors as ff  # noqa: E402

CACHE = os.path.join(ROOT, "data", "nflverse", "cache")
BASE = "https://github.com/nflverse/nflverse-data/releases/download"
TESTS_COUNTED = 33
ALPHA = 0.05 / TESTS_COUNTED
TEST = list(range(2016, 2026))
LOOK = list(range(2010, 2016))
WF_SEASON, WF_MAX_WEEK = 2026, 12
PBP_FIRST = 2009


def cached(name, url):
    p = os.path.join(CACHE, name)
    if not os.path.exists(p):
        os.makedirs(CACHE, exist_ok=True)
        urllib.request.urlretrieve(url, p)
    return p


# ---------------------------------------------------------------- prices / grading (as round 2)
def price(odds):
    return -110.0 if pd.isna(odds) or odds == 0 else float(odds)


def payout(odds):
    return 100 * 100 / -odds if odds < 0 else odds


def be(odds):
    return -odds / (-odds + 100) if odds < 0 else 100 / (odds + 100)


def _bet(r, market, side, team, line, odds, diff, net, strength):
    out = "W" if diff > 0 else ("L" if diff < 0 else "P")
    prof = payout(odds) if out == "W" else (-100.0 if out == "L" else 0.0)
    return dict(game_id=r.game_id, season=int(r.season), week=int(r.week), market=market, side=side, team=team,
                line=(None if line is None else float(line)), odds=float(odds), outcome=out,
                profit=round(prof, 2), be=be(odds), net=int(net), strength=strength)


def grade_spread(r, side, net=0, strength=""):
    diff = (r.result - r.spread_line) if side == "home" else (r.spread_line - r.result)
    odds = price(r.home_spread_odds if side == "home" else r.away_spread_odds)
    return _bet(r, "spread", side, r.home_team if side == "home" else r.away_team, r.spread_line, odds, diff,
                net, strength)


def grade_ml(r, side, net=0, strength=""):
    ml = r.home_moneyline if side == "home" else r.away_moneyline
    if pd.isna(ml) or ml == 0:
        return None
    diff = r.result if side == "home" else -r.result
    return _bet(r, "ml", side, r.home_team if side == "home" else r.away_team, None, float(ml), diff, net,
                strength)


def grade_total(r, side, net=0, strength=""):
    pts = r.home_score + r.away_score
    diff = (pts - r.total_line) if side == "over" else (r.total_line - pts)
    odds = price(r.over_odds if side == "over" else r.under_odds)
    return _bet(r, "total", side, side.upper(), r.total_line, odds, diff, net, strength)


# ---------------------------------------------------------------- stats
def wilson(w, n, z=1.96):
    if n == 0:
        return (None, None)
    p = w / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return (round(c - h, 4), round(c + h, 4))


def summarize(bets, market):
    df = pd.DataFrame(bets)
    if df.empty:
        return dict(n=0)
    g = df[df.outcome != "P"]
    w, l, p = int((df.outcome == "W").sum()), int((df.outcome == "L").sum()), int((df.outcome == "P").sum())
    n = w + l
    bev = float(g.be.mean()) if n else None
    pval, z, exp_w = None, None, None
    if n:
        if market == "ml":  # Poisson-binomial, one-sided normal approximation
            ps = g.be.values
            exp_w = float(ps.sum())
            sd = math.sqrt(float((ps * (1 - ps)).sum()))
            z = (w - exp_w) / sd if sd > 0 else None
            pval = float(norm.sf(z)) if z is not None else None
        else:  # exact one-sided binomial vs average break-even
            pval = float(binom.sf(w - 1, n, bev))
    return dict(n=len(df), wins=w, losses=l, pushes=p, win_pct=round(w / n, 4) if n else None,
                breakeven=round(bev, 4) if bev else None, profit=round(float(df.profit.sum()), 2),
                roi=round(float(df.profit.sum()) / (100 * len(df)), 4), p_one_sided=pval,
                expected_wins=(round(exp_w, 2) if exp_w is not None else None),
                z=(round(z, 3) if z is not None else None), ci95=wilson(w, n))


def evaluate(name, market, bets, extra=None):
    df = pd.DataFrame(bets)
    if df.empty:
        df = pd.DataFrame(columns=["season", "week", "outcome", "profit", "be"])
    test = df[df.season.isin(TEST)]
    look = df[df.season.isin(LOOK)]
    wf = df[df.season == WF_SEASON]
    s_test = summarize(test.to_dict("records"), market)
    by = {S: summarize(test[test.season == S].to_dict("records"), market) for S in TEST}
    seasons_pos = sum(1 for S in TEST if by[S].get("n", 0) and by[S]["profit"] > 0)
    prof = {S: (by[S]["profit"] if by[S].get("n", 0) else 0.0) for S in TEST}
    best = max(prof, key=prof.get)
    rem = summarize(test[test.season != best].to_dict("records"), market)
    best_share = (prof[best] / s_test["profit"]) if s_test.get("n") and s_test["profit"] > 0 else None
    c1 = (s_test.get("n", 0) > 0 and s_test["p_one_sided"] is not None and s_test["p_one_sided"] < ALPHA
          and s_test["win_pct"] > s_test["breakeven"])
    if market == "ml":
        c1 = c1 and s_test["profit"] > 0
    c2 = seasons_pos >= 6
    c3 = rem.get("n", 0) > 0 and rem["win_pct"] > rem["breakeven"]
    s_wf = summarize(wf.to_dict("records"), market)
    return dict(test_name=name, market=market, test=s_test, by_season=by, seasons_positive=seasons_pos,
                best_season=best, best_season_share_of_profit=(round(best_share, 3) if best_share is not None else None),
                test_without_best_season=rem, look_2010_2015=summarize(look.to_dict("records"), market),
                walkforward_2026=s_wf, wf_note=("too few (<10 bets)" if s_wf.get("n", 0) < 10 else ""),
                checks=dict(p_below_alpha=bool(c1), six_of_ten_positive=bool(c2), above_be_without_best=bool(c3)),
                verdict="PASS" if (c1 and c2 and c3) else "FAIL", clv="n/a (bets at closing line)",
                extra=extra or {}, bets=df.to_dict("records"))


# ---------------------------------------------------------------- main
def main():
    games = ff.prepare_games(pd.read_csv(os.path.join(ROOT, "data", "nflverse", "games.csv"), low_memory=False))
    stadiums = json.load(open(os.path.join(ROOT, "data", "stadiums.json")))
    parts = []
    for y in range(PBP_FIRST, WF_SEASON + 1):
        parts.append(ff.load_pbp_csv(cached(f"play_by_play_{y}.csv.gz", f"{BASE}/pbp/play_by_play_{y}.csv.gz")))
    pbp = pd.concat(parts, ignore_index=True)
    del parts
    tg = ff.build_team_games(games, pbp)
    qs = ff.build_qb_starts(games, pbp)
    hist = ff.build_history(tg, qs)
    seasons = LOOK + TEST + [WF_SEASON]
    L = {S: ff.league_baselines(games, pbp, S) for S in seasons}

    done = games[games.home_score.notna() & games.away_score.notna() & games.result.notna()]
    univ = done[(done.game_type == "REG") & (done.location == "Home") & done.season.isin(seasons)].copy()
    univ = univ[(univ.season < WF_SEASON) | (univ.week <= WF_MAX_WEEK)]
    # every graded game needs a spread line for spread bets and a total line for total bets (checked per bet)
    rank_cache = {}
    reads, ml, sp, tot = [], [], [], []
    no_pick = {"side": {}, "total": {}}
    diag = {}  # per-factor diagnostics: key -> list of bets
    for r in univ.itertuples(index=False):
        day = r.gameday
        if day not in rank_cache:
            rank_cache[day] = ff.defense_ranks(hist, day)
        rd = ff.read_game(r._asdict(), hist, L[int(r.season)], stadiums, ranks=rank_cache[day])
        S = int(r.season)
        reads.append(dict(game_id=r.game_id, season=S, week=int(r.week), side_net=rd["side_net"],
                          total_net=rd["total_net"], leans={f["key"]: f["lean"] for f in rd["factors"]}))
        if rd["side_pick"]:
            b = grade_ml(r, rd["side_pick"], rd["side_net"], rd["side_strength"])
            if b:
                ml.append(b)
            if pd.notna(r.spread_line):
                sp.append(grade_spread(r, rd["side_pick"], rd["side_net"], rd["side_strength"]))
        else:
            no_pick["side"][S] = no_pick["side"].get(S, 0) + 1
        if rd["total_pick"] and pd.notna(r.total_line):
            tot.append(grade_total(r, rd["total_pick"], rd["total_net"], rd["total_strength"]))
        elif not rd["total_pick"]:
            no_pick["total"][S] = no_pick["total"].get(S, 0) + 1
        for f in rd["factors"]:
            if f["lean"] == 0:
                continue
            if f["market"] == "side":
                if pd.notna(r.spread_line):
                    diag.setdefault(f["key"] + " (spread)", []).append(
                        grade_spread(r, "home" if f["lean"] > 0 else "away"))
            elif pd.notna(r.total_line):
                diag.setdefault(f["key"] + " (total)", []).append(
                    grade_total(r, "over" if f["lean"] > 0 else "under"))

    strong = lambda bs: [b for b in bs if b["strength"] == "Strong"]
    tests = [evaluate("Who wins: Strong+Lean", "ml", ml), evaluate("Who wins: Strong only", "ml", strong(ml)),
             evaluate("Spread: Strong+Lean", "spread", sp), evaluate("Spread: Strong only", "spread", strong(sp)),
             evaluate("Total: Strong+Lean", "total", tot), evaluate("Total: Strong only", "total", strong(tot))]

    def diag_sum(bs):
        df = pd.DataFrame(bs)
        t = df[df.season.isin(TEST)]
        s = summarize(t.to_dict("records"), "spread")
        s.pop("p_one_sided", None)
        s.pop("expected_wins", None)
        s.pop("z", None)
        return s
    diagnostics = {k: diag_sum(v) for k, v in sorted(diag.items())}

    rd_df = pd.DataFrame(reads)
    games_count = {
        "test_games_read": int(rd_df.season.isin(TEST).sum()),
        "look_games_read": int(rd_df.season.isin(LOOK).sum()),
        "wf_2026_games_read": int((rd_df.season == WF_SEASON).sum()),
        "wf_2026_last_completed": (univ[univ.season == WF_SEASON].sort_values("gameday").iloc[-1][["week", "gameday", "game_id"]].astype(str).to_dict()
                                   if (univ.season == WF_SEASON).any() else None),
        "no_pick_side_test": int(sum(v for k, v in no_pick["side"].items() if k in TEST)),
        "no_pick_total_test": int(sum(v for k, v in no_pick["total"].items() if k in TEST)),
        "no_pick_by_season": no_pick,
        "side_net_distribution_test": {int(k): int(v) for k, v in rd_df[rd_df.season.isin(TEST)].side_net.value_counts().sort_index().items()},
        "total_net_distribution_test": {int(k): int(v) for k, v in rd_df[rd_df.season.isin(TEST)].total_net.value_counts().sort_index().items()},
        "factor_lean_rate_test": {k: round(float((rd_df[rd_df.season.isin(TEST)].leans.map(lambda d: d[k]) != 0).mean()), 4)
                                  for k in reads[0]["leans"]},
    }
    out = dict(version=ff.VERSION, preregistration="backtests/w2_preregistration.md (commit 87a73a5)",
               alpha=ALPHA, tests_counted=TESTS_COUNTED, generated="2026-11-30",
               baselines={str(k): v for k, v in L.items()}, counts=games_count, tests=tests,
               factor_diagnostics_NOT_TESTS=diagnostics)
    with open(os.path.join(ROOT, "backtests", "w2_results.json"), "w") as f:
        json.dump(out, f, indent=1, default=lambda o: o.item() if hasattr(o, "item") else str(o))

    for t in tests:
        s, w, lk = t["test"], t["walkforward_2026"], t["look_2010_2015"]
        print(f"{t['test_name']:24s} n={s.get('n')} {s.get('wins')}-{s.get('losses')}-{s.get('pushes')} "
              f"win={s.get('win_pct')} be={s.get('breakeven')} profit={s.get('profit')} roi={s.get('roi')} "
              f"p={s.get('p_one_sided')} pos={t['seasons_positive']}/10 noBest={t['test_without_best_season'].get('win_pct')}"
              f"/{t['test_without_best_season'].get('breakeven')} share={t['best_season_share_of_profit']} "
              f"look={lk.get('wins')}-{lk.get('losses')} {lk.get('win_pct')} roi={lk.get('roi')} "
              f"wf={w.get('wins')}-{w.get('losses')}-{w.get('pushes')} roi={w.get('roi')} {t['verdict']}")
    print(json.dumps({k: v for k, v in games_count.items() if k != "no_pick_by_season"}, indent=0))
    for k, v in diagnostics.items():
        print(f"DIAG {k:28s} n={v.get('n')} {v.get('wins')}-{v.get('losses')} win={v.get('win_pct')} be={v.get('breakeven')} roi={v.get('roi')}")
    print("baselines", {k: {kk: (round(vv, 4) if isinstance(vv, float) else vv) for kk, vv in v.items()} for k, v in L.items()})


if __name__ == "__main__":
    main()
