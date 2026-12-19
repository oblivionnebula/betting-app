"""Tests for scripts/grade_forward_props.py. Run: python3 -m pytest scripts/test_grade_forward_props.py"""
import json, shutil, sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))
import grade_forward_props as g


def row(name, yards, team="PIT", rec=1, tgt=1, passing=0):
    return dict(player_display_name=name, team=team, receiving_yards=str(yards), receptions=str(rec), targets=str(tgt), passing_yards=str(passing))


def snap(name, offense, st=0, in_file=True, team="PIT"):
    return dict(player=name, team=team, in_snap_file=in_file, offense_snaps=offense, st_snaps=st)


def pick(name="A Guy", side="OVER", line=15.5, odds=-115, team="PIT"):
    return dict(player=name, team=team, side=side, line=line, odds=odds, grade="C")


QB = row("The QB", 0, rec=0, tgt=0, passing=30)
OTHER = row("Other Guy", 30)


@pytest.mark.parametrize("side,line,actual,want", [
    ("OVER", 15.5, 16, "Won"), ("OVER", 15.5, 15, "Lost"), ("UNDER", 15.5, 15, "Won"), ("UNDER", 15.5, 16, "Lost"),
    ("OVER", 15, 15, "Push"), ("UNDER", 15, 15, "Push"), ("UNDER", 0.5, 0, "Won"), ("OVER", 0.5, -3, "Lost")])
def test_settle(side, line, actual, want):
    assert g.settle(side, line, actual) == want


def test_unknown_side_stops():
    with pytest.raises(g.GradeError):
        g.settle(None, 10.5, 12)


@pytest.mark.parametrize("result,odds,want", [("Won", -135, 74.07), ("Won", 100, 100), ("Won", 150, 150), ("Lost", 150, -100), ("Push", -110, 0), ("Void", -110, 0)])
def test_profit(result, odds, want):
    assert g.profit(result, odds) == want


def test_no_row_but_played_is_zero_yards_and_counts():
    over = g.grade_pick(pick(), [QB, OTHER], [snap("A Guy", 37)])
    assert (over["actual"], over["result"], over["profit"], over["offense_snaps"]) == (0, "Lost", -100, 37)
    assert g.grade_pick(pick(side="UNDER"), [QB, OTHER], [snap("A Guy", 37)])["result"] == "Won"


def test_no_row_and_did_not_play_is_void():
    got = g.grade_pick(pick(), [QB, OTHER], [snap("A Guy", 0, in_file=False)])
    assert (got["actual"], got["result"], got["profit"]) == (None, "Void", 0)


@pytest.mark.parametrize("stats,snaps,why", [
    ([QB, OTHER], [], "no snap record"),
    ([QB, OTHER], [snap("A Guy", 0, st=4)], "special-teams"),
    ([QB, row("Other Guy", 20)], [snap("A Guy", 37)], "may be missing"),
    ([], [snap("A Guy", 37)], "no PIT rows"),
    ([row("A Guy", 5), row("A. Guy", 9)], [snap("A Guy", 37)], "matching rows"),
    ([row("A Guy", "")], [snap("A Guy", 37)], "receiving_yards"),
    ([row("A Guy", 0, rec=0, tgt=0)], [snap("A Guy", 0)], "unclear"),
])
def test_unsettled_stops_instead_of_guessing(stats, snaps, why):
    with pytest.raises(g.GradeError, match=why):
        g.grade_pick(pick(), stats, snaps)


def test_names_match_across_sources_but_not_across_teams():
    assert g.norm("D.K. Metcalf") == g.norm("DK Metcalf")
    assert g.norm("Michael Pittman Jr.") == g.norm("Michael Pittman")
    assert g.find([row("A Guy", 50, team="DEN")], "A Guy", "PIT", "player_display_name") is None


def test_summary_leaves_pushes_and_voids_out_of_win_rate():
    rows = [dict(result=r, odds=-110, grade=gr, profit=g.profit(r, -110)) for r, gr in [("Won", "B"), ("Lost", "D"), ("Push", "C"), ("Void", "D")]]
    s = g.summarize(rows)
    assert (s["won"], s["lost"], s["pushes"], s["voids"], s["win_pct"], s["profit"]) == (1, 1, 1, 1, 50.0, -9.09)
    assert s["breakdown"]["c_or_better"]["picks"] == s["breakdown"]["d"]["picks"] == 2


def test_real_results_match_hand_check():
    """Yards read by hand from the stats file; Washington has no row and played 37 snaps."""
    want = {"Jaylen Waddle": (53, "Lost", -100), "Evan Engram": (0, "Won", 95.24), "Darnell Washington": (0, "Lost", -100),
            "Pat Bryant": (42, "Won", 74.07), "DK Metcalf": (36, "Won", 95.24), "Roman Wilson": (37, "Won", 100),
            "Pat Freiermuth": (1, "Lost", -100), "Jaylen Warren": (0, "Lost", -100)}
    out = g.build()
    assert {p["player"]: (p["actual"], p["result"], p["profit"]) for p in out["picks"]} == want
    s = out["summary"]
    assert (s["won"], s["lost"], s["pushes"], s["voids"], s["profit"]) == (4, 4, 0, 0, -35.45)


def test_saved_file_is_current():
    """Sources are left out: their fetch time and sha256 move with every nightly nflverse refresh."""
    saved, now = json.loads((g.ROOT / g.OUT).read_text()), json.loads(json.dumps(g.build()))
    saved.pop("sources"), now.pop("sources")
    assert saved == now


def test_every_non_pass_pick_is_graded_at_its_saved_terms():
    keys = ("player", "team", "side", "line", "odds", "grade")
    saved = [p for p in json.loads((g.ROOT / g.SNAPSHOT).read_text())["picks"] if p["grade"] != "PASS"]
    assert [[p[k] for k in keys] for p in g.build()["picks"]] == [[p[k] for k in keys] for p in saved]


def test_repeatable_and_snapshot_untouched():
    before = (g.ROOT / g.SNAPSHOT).read_bytes()
    assert g.build() == g.build()
    assert (g.ROOT / g.SNAPSHOT).read_bytes() == before
    assert g.sha256(g.ROOT / g.SNAPSHOT) == g.SNAPSHOT_SHA256


def test_edited_snapshot_is_refused(tmp_path):
    for f in (g.SNAPSHOT, g.SNAPS, g.STATS, g.GAMES, g.FETCH_LOG):
        (tmp_path / f).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(g.ROOT / f, tmp_path / f)
    g.build(tmp_path)
    p = tmp_path / g.SNAPSHOT
    p.write_text(p.read_text().replace('"line": 42.5', '"line": 55.5', 1))
    with pytest.raises(g.GradeError, match="not the file saved before kickoff"):
        g.build(tmp_path)
