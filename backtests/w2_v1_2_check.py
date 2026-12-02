"""W2 football read v1.2: the tests and checks pre-registered in backtests/w2_v1_2_preregistration.md
(Quant, 2026-12-02). Rule commit f03d0c6 came before this script and before scripts/actual_qb.py.

Rule (copied, not changed): for COMPLETED games, history uses the "actual QB" (most qualifying dropbacks in
nflverse play-by-play; ties -> listed if tied, else first id as text; no pbp / zero dropbacks -> listed) for
factor 1's usual starter and factor 7's past starts. The game being read keeps the listed QB (no notes exist for
history). Everything else is v1. Same 6 tests, windows, prices, grading and pass bar as v1; tests counted now
33 + 6 = 39, so one-sided p must be < 0.05/39 = 0.00128.

Tests (TEST 2016-2025 graded; LOOK 2010-2015 described; walk-forward 2026 = every completed 2026 REG game):
  {who-wins, spread, total} x {Strong+Lean, Strong only}, v1.2 and v1 re-run side by side.
Checks: 1 input change size; 2 v1 vs v1.2 side by side (+ v1 re-run vs stored w2_results.json);
  3 unit tests live in backtests/test_w2_v1_2.py; 4 week-13 live read v1.1 vs v1.2 on the same data;
  5 what v1.2 would log (dry run; nothing is appended to data/paper/).
Also: live = backtest (scripts/football_read.py --version w2-v1.2 path gives the same leans as this script).

Writes backtests/w2_v1_2_results.json (6 tests, with bets) and backtests/w2_v1_2_check.json (checks).
The week-13 v1.2 read file is written by `python3 scripts/football_read.py --version w2-v1.2 --week 13`.
Free nflverse data (play-by-play cached in data/nflverse/cache/, git-ignored); zero EndzoneAPI calls.
Usage: python3 backtests/w2_v1_2_check.py
"""
import collections, json, os, sys

import pandas as pd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
sys.path.insert(0, os.path.join(ROOT, "backtests"))
import football_factors as ff  # noqa: E402
import football_read as fr  # noqa: E402
import qb_sources as qs  # noqa: E402
import actual_qb as aq  # noqa: E402
import paper_log as pl  # noqa: E402  (read only: entries_for_game for the dry run; nothing is written)
import w2_football_read as bt  # noqa: E402

V1, V11, V12 = ff.VERSION, qs.VERSION, aq.VERSION
TODAY = "2026-12-02"
TESTS_COUNTED = 33 + 6
ALPHA_V12 = 0.05 / TESTS_COUNTED
ALPHA_V1 = 0.05 / 33
WF = bt.WF_SEASON
SEASONS = bt.LOOK + bt.TEST + [WF]
NAMES = [("Who wins: Strong+Lean", "ml", False), ("Who wins: Strong only", "ml", True),
         ("Spread: Strong+Lean", "spread", False), ("Spread: Strong only", "spread", True),
         ("Total: Strong+Lean", "total", False), ("Total: Strong only", "total", True)]
KEYS = ("n", "wins", "losses", "pushes", "win_pct", "breakeven", "profit", "roi", "p_one_sided", "ci95")


def J(o):
    return o.item() if hasattr(o, "item") else str(o)


def load():
    games = ff.prepare_games(pd.read_csv(os.path.join(ROOT, "data", "nflverse", "games.csv"), low_memory=False))
    pbp = pd.concat([ff.load_pbp_csv(bt.cached(f"play_by_play_{y}.csv.gz", f"{bt.BASE}/pbp/play_by_play_{y}.csv.gz"))
                     for y in range(bt.PBP_FIRST, WF + 1)], ignore_index=True)
    hist1 = ff.build_history(ff.build_team_games(games, pbp), ff.build_qb_starts(games, pbp))
    hist12, table = aq.build_history(games, pbp)
    L = {S: ff.league_baselines(games, pbp, S) for S in SEASONS}
    pbp_games = set(pbp.game_id.unique())
    del pbp
    return games, hist1, hist12, table, L, pbp_games


# ---------------------------------------------------------------- check 1a: the input itself
def input_change(games, table):
    t = table[table.season >= aq.PBP_FIRST].copy()
    listed_ever = set(games.home_qb_id.dropna()) | set(games.away_qb_id.dropna())
    t["differs"] = t.listed.fillna("") != t.actual.fillna("")
    t["never_listed"] = t.actual.notna() & ~t.actual.isin(listed_ever)
    by = {}
    for S, d in t.groupby("season"):
        by[int(S)] = dict(team_games=int(len(d)), actual_differs=int(d.differs.sum()),
                          tie_listed_kept=int((d.reason == aq.TIE_LISTED).sum()),
                          tie_without_listed=int((d.reason == aq.TIE_TEXT).sum()),
                          missing_pbp_fallback=int((d.reason == aq.NO_PBP).sum()),
                          zero_dropbacks_fallback=int((d.reason == aq.ZERO_DB).sum()),
                          listed_missing=int(d.listed.isna().sum()), no_id=int(d.actual.isna().sum()),
                          actual_never_listed=int(d.never_listed.sum()))
    tot = {k: int(sum(v[k] for v in by.values())) for k in next(iter(by.values()))}
    test = {k: int(sum(by[S][k] for S in bt.TEST if S in by)) for k in tot}
    diffs = t[t.differs]
    ex = diffs[diffs.season == WF][["game_id", "team", "listed", "actual", "reason", "db_listed", "db_actual"]]
    nl = t[t.never_listed][["game_id", "team", "listed", "actual", "db_actual"]]
    ties = t[t.reason == aq.TIE_TEXT][["game_id", "team", "listed", "actual", "db_actual"]]
    return dict(by_season=by, total_2009_2026=tot, test_2016_2025=test,
                differs_2026=ex.to_dict("records"), never_listed_rows=nl.to_dict("records"),
                tie_without_listed_rows=ties.to_dict("records"))


# ---------------------------------------------------------------- backtest, v1 and v1.2 on the same loop
def backtest(games, hist1, hist12, L, stadiums):
    done = games[games.home_score.notna() & games.away_score.notna() & games.result.notna()]
    univ = done[(done.game_type == "REG") & (done.location == "Home") & done.season.isin(SEASONS)].copy()
    bets = {v: dict(ml=[], spread=[], total=[]) for v in (V1, V12)}
    no_pick = {v: {"side": collections.Counter(), "total": collections.Counter()} for v in (V1, V12)}
    rk = {V1: {}, V12: {}}
    reads, rank_mismatch = [], 0
    for r in univ.itertuples(index=False):
        row, day, S = r._asdict(), r.gameday, int(r.season)
        rd = {}
        for v, h in ((V1, hist1), (V12, hist12)):
            if day not in rk[v]:
                rk[v][day] = ff.defense_ranks(h, day)
            rd[v] = ff.read_game(row, h, L[S], stadiums, ranks=rk[v][day])
        if rk[V1][day] != rk[V12][day]:
            rank_mismatch += 1
        for v in (V1, V12):
            x = rd[v]
            if x["side_pick"]:
                b = bt.grade_ml(r, x["side_pick"], x["side_net"], x["side_strength"])
                if b:
                    bets[v]["ml"].append(b)
                if pd.notna(r.spread_line):
                    bets[v]["spread"].append(bt.grade_spread(r, x["side_pick"], x["side_net"], x["side_strength"]))
            else:
                no_pick[v]["side"][S] += 1
            if x["total_pick"] and pd.notna(r.total_line):
                bets[v]["total"].append(bt.grade_total(r, x["total_pick"], x["total_net"], x["total_strength"]))
            elif not x["total_pick"]:
                no_pick[v]["total"][S] += 1
        a, b = rd[V1], rd[V12]
        la = {f["key"]: f["lean"] for f in a["factors"]}
        lb = {f["key"]: f["lean"] for f in b["factors"]}
        va = {f["key"]: (f["value"], f["inputs"]) for f in a["factors"]}
        vb = {f["key"]: (f["value"], f["inputs"]) for f in b["factors"]}
        reads.append(dict(game_id=r.game_id, season=S, week=int(r.week),
                          lean_changed=[k for k in la if la[k] != lb[k]],
                          other_input_changed=[k for k in va if k not in ("qb_change", "qb_form_side", "qb_form_total")
                                               and repr(va[k]) != repr(vb[k])],
                          f1_usual_changed=(a["factors"][0]["inputs"]["home_usual"], a["factors"][0]["inputs"]["away_usual"])
                          != (b["factors"][0]["inputs"]["home_usual"], b["factors"][0]["inputs"]["away_usual"]),
                          f7_input_changed=(a["home_qb"], a["away_qb"]) != (b["home_qb"], b["away_qb"]),
                          side=((a["side_pick"], a["side_strength"]), (b["side_pick"], b["side_strength"])),
                          total=((a["total_pick"], a["total_strength"]), (b["total_pick"], b["total_strength"])),
                          nets=((a["side_net"], a["total_net"]), (b["side_net"], b["total_net"]))))
    return univ, bets, no_pick, reads, rank_mismatch


def evaluate_all(bets, alpha):
    out = []
    for name, mk, strong in NAMES:
        bs = [b for b in bets[mk] if not strong or b["strength"] == "Strong"]
        bt.ALPHA = alpha  # bt.evaluate reads its module-level bar; set it explicitly for each version
        out.append(bt.evaluate(name, mk, bs))
    bt.ALPHA = ALPHA_V1
    return out


def read_change_summary(reads, univ):
    rd = pd.DataFrame(reads)
    rd["f1"] = rd.lean_changed.map(lambda x: "qb_change" in x)
    rd["f7s"] = rd.lean_changed.map(lambda x: "qb_form_side" in x)
    rd["f7t"] = rd.lean_changed.map(lambda x: "qb_form_total" in x)
    rd["other_lean"] = rd.lean_changed.map(lambda x: bool(set(x) - {"qb_change", "qb_form_side", "qb_form_total"}))
    rd["other_input"] = rd.other_input_changed.map(bool)
    rd["side_diff"] = rd.side.map(lambda x: x[0] != x[1])
    rd["side_pick_diff"] = rd.side.map(lambda x: x[0][0] != x[1][0])
    rd["total_diff"] = rd.total.map(lambda x: x[0] != x[1])
    rd["total_pick_diff"] = rd.total.map(lambda x: x[0][0] != x[1][0])
    rd["net_diff"] = rd.nets.map(lambda x: x[0] != x[1])
    cols = ["f1_usual_changed", "f7_input_changed", "f1", "f7s", "f7t", "other_lean", "other_input", "net_diff",
            "side_diff", "side_pick_diff", "total_diff", "total_pick_diff"]

    def agg(d):
        return dict(games_read=int(len(d)), **{c: int(d[c].sum()) for c in cols})
    by = {int(S): agg(d) for S, d in rd.groupby("season")}
    windows = dict(look_2010_2015=agg(rd[rd.season.isin(bt.LOOK)]), test_2016_2025=agg(rd[rd.season.isin(bt.TEST)]),
                   wf_2026=agg(rd[rd.season == WF]), all_2010_2026=agg(rd))
    side_ex = rd[rd.side_diff & (rd.season == WF)][["game_id", "side", "nets"]].to_dict("records")
    tot_ex = rd[rd.total_diff & (rd.season == WF)][["game_id", "total", "nets"]].to_dict("records")
    return dict(meaning=dict(
        f1_usual_changed="the usual starter of either team differs (input to factor 1)",
        f7_input_changed="either QB's last-4-start form (starts, dropbacks, EPA) differs (input to factor 7)",
        f1="factor 1 lean differs", f7s="factor 7 side lean differs", f7t="factor 7 total lean differs",
        other_lean="any other factor lean differs (must be 0)", other_input="any other factor input differs (must be 0)",
        side_diff="side pick or strength differs (who-wins and spread use the same read)",
        side_pick_diff="side pick team differs (incl. pick <-> no pick)", total_diff="total pick or strength differs",
        total_pick_diff="total pick differs (incl. pick <-> no pick)"),
        windows=windows, by_season=by, wf_2026_side_changes=side_ex, wf_2026_total_changes=tot_ex)


def stored_vs_rerun(v1_tests):
    stored = {t["test_name"]: t for t in json.load(open(os.path.join(ROOT, "backtests", "w2_results.json")))["tests"]}
    out = {}
    for t in v1_tests:
        s = stored[t["test_name"]]
        key = lambda b: (b["game_id"], b["side"], b["outcome"], float(b["odds"]), b["line"], b["strength"])  # noqa: E731
        sb = {key(b) for b in s["bets"] if int(b["season"]) in bt.TEST}
        rb = {key(b) for b in t["bets"] if int(b["season"]) in bt.TEST}
        rerun = json.loads(json.dumps({k: t["test"].get(k) for k in KEYS}, default=J))  # tuples -> lists, as stored
        out[t["test_name"]] = dict(stored={k: s["test"].get(k) for k in KEYS}, rerun=rerun,
                                   identical=all(s["test"].get(k) == rerun[k] for k in KEYS),
                                   bets_only_in_stored=len(sb - rb), bets_only_in_rerun=len(rb - sb))
    return out


# ---------------------------------------------------------------- live = backtest (2026 games)
def live_equals_backtest(inputs, univ, L, stadiums):
    rows = univ[univ.season == WF]
    mism = []
    for row in rows.to_dict("records"):
        g = fr.read_row(row, inputs, None, None, V12)["_read"]
        rd = ff.read_game(dict(row), inputs["hist_v12"], L[WF], stadiums, ranks=ff.defense_ranks(inputs["hist_v12"], row["gameday"]))
        if (g["side_net"], g["total_net"], g["leans"]) != (rd["side_net"], rd["total_net"],
                                                            {f["key"]: f["lean"] for f in rd["factors"]}):
            mism.append(row["game_id"])
    return dict(games=int(len(rows)), mismatches=len(mism), ids=mism)


# ---------------------------------------------------------------- check 4 / 5: week 13
def picks_of(g):
    p = g["picks"]
    return {mk: (p[mk]["pick"], p[mk]["strength"], p[mk]["net"]) for mk in ("who_wins", "spread", "total")}


def week13(inputs):
    out = {V: fr.read_week(2026, 13, TODAY, inputs, version=V) for V in (V1, V11, V12)}
    v11 = {g["id"]: g for g in out[V11]["games"]}
    v1 = {g["id"]: g for g in out[V1]["games"]}
    qbn = inputs["qb_names"]
    games = []
    for g in out[V12]["games"]:
        a = v11[g["id"]]
        p11, p12 = picks_of(a), picks_of(g)
        f11 = {f["key"]: f for f in a["factors"]}
        changed_inputs = {}
        for f in g["factors"]:
            fa = f11[f["key"]]
            if f["key"] in ("qb_change", "qb_form_side", "qb_form_total") and (f["numbers"] != fa["numbers"] or f["lean"] != fa["lean"]):
                changed_inputs[f["key"]] = dict(v1_1=dict(lean=fa["lean"], numbers=fa["numbers"]),
                                                v1_2=dict(lean=f["lean"], numbers=f["numbers"]),
                                                v1_2_sentence=f["sentence"])
        usual = {}
        for t, h in g["qb_history"].items():
            usual[t] = dict(usual_v1_2=h["usual_starter_name"] or h["usual_starter_id"],
                            prev4=[(p["game_id"], p["listed_qb_name"] or p["listed_qb_id"],
                                    p["used_qb_name"] or p["used_qb_id"], p["reason"]) for p in h["previous_games"]],
                            differs_in_prev4=h["games_where_actual_differs_from_listed"])
        f1a, f1b = f11["qb_change"]["numbers"], next(f for f in g["factors"] if f["key"] == "qb_change")["numbers"]
        games.append(dict(
            id=g["id"], qb_read={t: (r["used"], r["qb_name"]) for t, r in g["qb_source"].items()},
            usual_starter_v1_1={g["home"]: qbn.get(f1a["home_usual"], f1a["home_usual"]),
                                g["away"]: qbn.get(f1a["away_usual"], f1a["away_usual"])},
            usual_starter_v1_2={g["home"]: qbn.get(f1b["home_usual"], f1b["home_usual"]),
                                g["away"]: qbn.get(f1b["away_usual"], f1b["away_usual"])},
            qb_history=usual, v1_same_data=picks_of(v1[g["id"]]), v1_1=p11, v1_2=p12,
            picks_changed_vs_v1_1=[mk for mk in p11 if p11[mk] != p12[mk]],
            qb_inputs_changed_vs_v1_1=changed_inputs,
            other_leans_changed=[f["key"] for f in g["factors"] if f["lean"] != f11[f["key"]]["lean"]
                                 and f["key"] not in ("qb_change", "qb_form_side", "qb_form_total")]))
    would = []
    for g in out[V12]["games"]:
        es, sk = pl.entries_for_game(g, "DRY-RUN")
        for e in es:
            if e["strength"] in pl.GRADED:
                would.append(dict(game_id=e["game_id"], market=e["market"], side=e["side"], line=e["line"],
                                  price=e["price"], strength=e["strength"], net=e["net"], version=V12,
                                  kickoff=e["kickoff"]))
    return dict(games=games, would_log_v1_2=would, n_would_log=len(would),
                n_by_market=dict(collections.Counter(w["market"] for w in would)))


def main():
    games, hist1, hist12, table, L, pbp_games = load()
    stadiums = json.load(open(os.path.join(ROOT, "data", "stadiums.json")))
    univ, bets, no_pick, reads, rank_mismatch = backtest(games, hist1, hist12, L, stadiums)
    t12 = evaluate_all(bets[V12], ALPHA_V12)
    t1 = evaluate_all(bets[V1], ALPHA_V1)
    wf_games = univ[univ.season == WF]
    counts = dict(test_games_read=int(univ.season.isin(bt.TEST).sum()), look_games_read=int(univ.season.isin(bt.LOOK).sum()),
                  wf_2026_games_read=int(len(wf_games)),
                  wf_2026_last_completed=wf_games.sort_values("gameday").iloc[-1][["week", "gameday", "game_id"]].astype(str).to_dict(),
                  wf_2026_games_without_pbp=sorted(set(wf_games.game_id) - pbp_games),
                  no_pick_test={v: {m: int(sum(c for S, c in no_pick[v][m].items() if S in bt.TEST)) for m in ("side", "total")}
                                for v in no_pick})
    results = dict(version=V12, preregistration="backtests/w2_v1_2_preregistration.md (commit f03d0c6)",
                   generated=TODAY, tests_counted=TESTS_COUNTED, alpha=ALPHA_V12, counts=counts,
                   baselines={str(k): v for k, v in L.items()}, tests=t12)
    with open(os.path.join(ROOT, "backtests", "w2_v1_2_results.json"), "w") as f:
        json.dump(results, f, indent=1, default=J)

    side_by_side = {}
    for a, b in zip(t1, t12):
        side_by_side[a["test_name"]] = dict(
            v1_rerun={k: a["test"].get(k) for k in KEYS} | dict(seasons_positive=a["seasons_positive"], verdict=a["verdict"]),
            v1_2={k: b["test"].get(k) for k in KEYS} | dict(seasons_positive=b["seasons_positive"], verdict=b["verdict"]))

    inputs = dict(games=games, hist=hist1, hist_v12=hist12, actual_qb=table, baselines=L, stadiums=stadiums,
                  qb_names=fr_names(games), ranks={})
    chk = dict(preregistration="backtests/w2_v1_2_preregistration.md (commit f03d0c6)", run=TODAY,
               check1_input_change=input_change(games, table),
               check1_reads_changed=read_change_summary(reads, univ),
               defense_rank_days_differing_v1_vs_v1_2=rank_mismatch,
               check2_side_by_side_test_2016_2025=side_by_side,
               check2_v1_rerun_vs_stored_w2_results=stored_vs_rerun(t1),
               live_equals_backtest_2026=live_equals_backtest(inputs, univ, L, stadiums),
               check4_week13=week13(inputs))
    with open(os.path.join(ROOT, "backtests", "w2_v1_2_check.json"), "w") as f:
        json.dump(chk, f, indent=1, default=J)

    # ---- print
    print(json.dumps(counts, default=J))
    for t in t12:
        s, w, lk, rem = t["test"], t["walkforward_2026"], t["look_2010_2015"], t["test_without_best_season"]
        print(f"V1.2 {t['test_name']:24s} n={s.get('n')} {s.get('wins')}-{s.get('losses')}-{s.get('pushes')} "
              f"win={s.get('win_pct')} be={s.get('breakeven')} profit={s.get('profit')} roi={s.get('roi')} "
              f"p={s.get('p_one_sided')} ci={s.get('ci95')} pos={t['seasons_positive']}/10 noBest={rem.get('win_pct')}/{rem.get('breakeven')} "
              f"share={t['best_season_share_of_profit']} look={lk.get('wins')}-{lk.get('losses')}-{lk.get('pushes')} {lk.get('win_pct')} "
              f"be={lk.get('breakeven')} roi={lk.get('roi')} wf={w.get('wins')}-{w.get('losses')}-{w.get('pushes')} "
              f"{w.get('win_pct')} be={w.get('breakeven')} profit={w.get('profit')} {t['checks']} {t['verdict']}")
    for k, v in side_by_side.items():
        print("SBS", k, v)
    for k, v in chk["check2_v1_rerun_vs_stored_w2_results"].items():
        print("STORED", k, v["identical"], v["bets_only_in_stored"], v["bets_only_in_rerun"])
    ic = chk["check1_input_change"]
    print("INPUT total", ic["total_2009_2026"], "\nINPUT test", ic["test_2016_2025"])
    print("INPUT by season", {S: (v["actual_differs"], v["team_games"]) for S, v in ic["by_season"].items()})
    print("READS", json.dumps(chk["check1_reads_changed"]["windows"]))
    print("rank mismatch days", rank_mismatch, "live=bt", chk["live_equals_backtest_2026"])
    for g in chk["check4_week13"]["games"]:
        print(g["id"], g["qb_read"], "usual v1.1", g["usual_starter_v1_1"], "v1.2", g["usual_starter_v1_2"],
              "| picks changed", g["picks_changed_vs_v1_1"], "| qb inputs", list(g["qb_inputs_changed_vs_v1_1"]),
              "| other", g["other_leans_changed"])
        if g["picks_changed_vs_v1_1"] or g["qb_inputs_changed_vs_v1_1"]:
            print("   v1.1", g["v1_1"], "\n   v1.2", g["v1_2"])
            for k, v in g["qb_inputs_changed_vs_v1_1"].items():
                print("   ", k, v)
    print("would log v1.2:", chk["check4_week13"]["n_would_log"], chk["check4_week13"]["n_by_market"])


def fr_names(games):
    names = {}
    for side in ("home", "away"):
        for qid, name in zip(games[f"{side}_qb_id"], games[f"{side}_qb_name"]):
            if isinstance(qid, str) and isinstance(name, str):
                names[qid] = name
    return names


if __name__ == "__main__":
    main()
