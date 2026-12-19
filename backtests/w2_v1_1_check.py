"""W2 football read v1.1: the checks pre-registered in backtests/w2_v1_1_preregistration.md, section 4
(Quant, 2026-12-01). Rule commit 579ca30 came before this script.

1. History regression: v1 vs v1.1 (no notes exist for history) on every game the v1 backtest reads
   (completed, REG, not neutral site, 2010-2025 + 2026 weeks 1-12), through the live read_row path.
   Every factor lean, side net and total net must match. Also: do the TEST 2016-2025 totals of the 6 tests
   still equal backtests/w2_results.json on today's data?
2. Week 13 (2026): v1 and v1.1 on the SAME current data, with the Researcher's notes; every QB source and
   every pick that differs. Also vs the v1 picks already logged on 2026-11-30 (read only).
3. What v1.1 WOULD log (dry run). Nothing is appended to data/paper/ (paper_log.py is single-version).

Writes backtests/w2_v1_1_check.json only. The v1.1 read file itself is written by
`python3 scripts/football_read.py --version w2-v1.1 --week 13`. Free nflverse data; zero EndzoneAPI calls.
"""
import collections, json, os, sys

import pandas as pd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
sys.path.insert(0, os.path.join(ROOT, "backtests"))
import football_factors as ff  # noqa: E402
import football_read as fr  # noqa: E402
import qb_sources as qs  # noqa: E402
import paper_log as pl  # noqa: E402
import w2_football_read as bt  # noqa: E402

V1, V11 = ff.VERSION, qs.VERSION
TODAY = "2026-12-01"


def picks_of(g):
    p = g["picks"]
    return {mk: (p[mk]["pick"], p[mk]["strength"], p[mk]["net"]) for mk in ("who_wins", "spread", "total")}


def regression(inputs):
    games = inputs["games"]
    done = games[games.home_score.notna() & games.away_score.notna() & games.result.notna()]
    seasons = bt.LOOK + bt.TEST + [bt.WF_SEASON]
    univ = done[(done.game_type == "REG") & (done.location == "Home") & done.season.isin(seasons)]
    univ = univ[(univ.season < bt.WF_SEASON) | (univ.week <= bt.WF_MAX_WEEK)]
    mism, n = [], 0
    bets = {V1: collections.defaultdict(list), V11: collections.defaultdict(list)}
    for r in univ.itertuples(index=False):
        row = r._asdict()
        reads = {v: fr.read_row(row, inputs, None, None, v) for v in (V1, V11)}
        a, b = reads[V1]["_read"], reads[V11]["_read"]
        n += 1
        if a != b:
            mism.append(row["game_id"])
        if int(r.season) not in bt.TEST:
            continue
        for v, g in reads.items():
            rd = g["_read"]
            if rd["side_pick"]:
                s = "Strong" if abs(rd["side_net"]) >= 4 else "Lean"
                m = bt.grade_ml(r, rd["side_pick"], rd["side_net"], s)
                if m:
                    bets[v]["ml"].append(m)
                if pd.notna(r.spread_line):
                    bets[v]["spread"].append(bt.grade_spread(r, rd["side_pick"], rd["side_net"], s))
            if rd["total_pick"] and pd.notna(r.total_line):
                s = "Strong" if abs(rd["total_net"]) >= 4 else "Lean"
                bets[v]["total"].append(bt.grade_total(r, rd["total_pick"], rd["total_net"], s))
    stored = {t["test_name"]: t["test"] for t in json.load(open(os.path.join(ROOT, "backtests", "w2_results.json")))["tests"]}
    names = {("ml", False): "Who wins: Strong+Lean", ("ml", True): "Who wins: Strong only",
             ("spread", False): "Spread: Strong+Lean", ("spread", True): "Spread: Strong only",
             ("total", False): "Total: Strong+Lean", ("total", True): "Total: Strong only"}
    keys = ("n", "wins", "losses", "pushes", "profit")
    tests = {}
    for (mk, strong), name in names.items():
        row = {}
        for v in (V1, V11):
            bs = [b for b in bets[v][mk] if not strong or b["strength"] == "Strong"]
            s = bt.summarize(bs, mk)
            row[v] = {k: s.get(k) for k in keys} | dict(win_pct=s.get("win_pct"), breakeven=s.get("breakeven"))
        row["stored_w2_results"] = {k: stored[name].get(k) for k in keys} | dict(win_pct=stored[name].get("win_pct"))
        row["v1_equals_v1_1"] = row[V1] == row[V11]
        row["equals_stored"] = all(row[V11][k] == row["stored_w2_results"][k] for k in keys)
        tests[name] = row
    return dict(games_compared=n, mismatches=len(mism), mismatch_ids=mism[:50],
                by_season=univ.groupby("season").size().astype(int).to_dict(), test_totals=tests)


def week13(inputs):
    out = {V: fr.read_week(2026, 13, TODAY, inputs, version=V) for V in (V1, V11)}
    logged = collections.defaultdict(dict)
    for e in json.load(open(pl.PICKS))["entries"]:
        if e["season"] == 2026 and e["week"] == 13:
            logged[e["game_id"]][e["market"]] = (e["side"], e["strength"], e["net"])
    games = []
    v1 = {g["id"]: g for g in out[V1]["games"]}
    for g in out[V11]["games"]:
        a = v1[g["id"]]
        p1, p11 = picks_of(a), picks_of(g)
        lg = {mk: logged[g["id"]].get(mk) for mk in ("who_wins", "spread", "total")}
        lg = {mk: (None if v is None else ((v[0].lower() if isinstance(v[0], str) and mk == "total" else v[0]), v[1], v[2]))
              for mk, v in lg.items()}
        p11n = {mk: ((v[0].lower() if mk == "total" and v[0] else v[0]), v[1], v[2]) for mk, v in p11.items()}
        games.append(dict(
            id=g["id"], qb_source={t: {k: r[k] for k in ("used", "qb_name", "nflverse_qb_name", "note_qb_name",
                                                         "source_name", "reason")} for t, r in g["qb_source"].items()},
            v1_same_data=p1, v1_1=p11, logged_v1_2026_11_30=lg,
            changed_vs_v1_same_data=[mk for mk in p1 if p1[mk] != p11[mk]],
            changed_vs_logged_v1=[mk for mk in p11n if lg[mk] != p11n[mk]],
            factor_leans_changed={f["key"]: [fa["lean"], f["lean"]] for f, fa in zip(g["factors"], a["factors"])
                                  if f["lean"] != fa["lean"]},
            qb_warning=g["qb_warning"]))
    would = []
    for g in out[V11]["games"]:
        es, sk = pl.entries_for_game(g, "DRY-RUN")
        for e in es:
            if e["strength"] in pl.GRADED:
                would.append(dict(game_id=e["game_id"], market=e["market"], side=e["side"], line=e["line"],
                                  price=e["price"], strength=e["strength"], net=e["net"], version=V11))
    return dict(games=games, would_log_v1_1=would, n_would_log=len(would))


def main():
    inputs = fr.load_inputs(2026)
    res = dict(preregistration="backtests/w2_v1_1_preregistration.md (commit 579ca30)", run=TODAY,
               regression=regression(inputs), week13=week13(inputs))
    with open(os.path.join(ROOT, "backtests", "w2_v1_1_check.json"), "w") as f:
        json.dump(res, f, indent=1, default=lambda o: o.item() if hasattr(o, "item") else str(o))
    r = res["regression"]
    print(f"regression: {r['games_compared']} games, {r['mismatches']} mismatches")
    for k, v in r["test_totals"].items():
        print(f"  {k:24s} v1==v1.1 {v['v1_equals_v1_1']}  ==stored {v['equals_stored']}  v1.1 {v[V11]}  stored {v['stored_w2_results']}")
    for g in res["week13"]["games"]:
        src = {t: (r["used"], r["qb_name"]) for t, r in g["qb_source"].items()}
        print(g["id"], src, "| changed vs v1 same data:", g["changed_vs_v1_same_data"], "| vs logged:",
              g["changed_vs_logged_v1"], "| leans:", g["factor_leans_changed"])
        if g["changed_vs_v1_same_data"] or g["changed_vs_logged_v1"]:
            print("    v1 same data", g["v1_same_data"], "\n    v1.1        ", g["v1_1"], "\n    logged v1   ",
                  g["logged_v1_2026_11_30"])
    print("would log (v1.1, dry run):", res["week13"]["n_would_log"])


if __name__ == "__main__":
    main()
