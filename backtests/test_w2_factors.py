"""Hand-checked cases for scripts/football_factors.py (W2 v1). Run: python3 -m unittest backtests/test_w2_factors.py
No data files or network needed."""
import os, sys, unittest

import pandas as pd

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scripts"))
import football_factors as ff  # noqa: E402

STAD = {"BUF": {"lat": 42.7738, "lon": -78.7870}, "SEA": {"lat": 47.5952, "lon": -122.3316},
        "KC": {"lat": 39.0489, "lon": -94.4839}, "LV": {"lat": 36.0909, "lon": -115.1833},
        "NE": {"lat": 42.0909, "lon": -71.2643}, "NYJ": {"lat": 40.8135, "lon": -74.0745}}


def ctx(**kw):
    base = dict(off_epa=0.0, def_epa=0.0, off_ypp=5.0, def_ypp=5.0, rz_off=0.55, rz_def=0.55, pf=21.0, pa=21.0,
                to_margin=0.0, pd5=0.0, prev_qbs=[])
    base.update(kw)
    return base


class Factors(unittest.TestCase):
    def test_usual_starter_tie_goes_to_most_recent(self):
        self.assertEqual(ff.usual_starter(["A", "A", "B", "B"]), "B")
        self.assertEqual(ff.usual_starter(["A", "B", "B", "A"]), "A")
        self.assertEqual(ff.usual_starter(["A", "A", "A", "B"]), "A")
        self.assertIsNone(ff.usual_starter([None, None]))

    def test_qb_change_votes_for_other_team(self):
        f = ff.f1_qb_change(["H1"] * 4, ["A1"] * 4, "H1", "A2")   # away changed -> home
        self.assertEqual(f["lean"], 1)
        f = ff.f1_qb_change(["H1"] * 4, ["A1"] * 4, "H2", "A1")   # home changed -> away
        self.assertEqual(f["lean"], -1)
        self.assertEqual(ff.f1_qb_change(["H1"] * 4, ["A1"] * 4, "H2", "A2")["lean"], 0)  # both
        self.assertEqual(ff.f1_qb_change(["H1"] * 4, ["A1"] * 4, None, "A2")["lean"], 0)  # missing

    def test_epa_matchup_threshold_inclusive(self):
        # D2 = (0.05 - 0) - (0 - 0) = 0.05 -> exactly on the cut -> home
        f = ff.f2_epa_matchup(ctx(off_epa=0.05), ctx())
        self.assertEqual(f["lean"], 1)
        self.assertAlmostEqual(f["value"], 0.05)
        # D2 = (0.02 - 0.03) - (0.10 - 0.06) = -0.05 -> away
        self.assertEqual(ff.f2_epa_matchup(ctx(off_epa=0.02, def_epa=0.03), ctx(off_epa=0.10, def_epa=0.06))["lean"], -1)
        self.assertEqual(ff.f2_epa_matchup(ctx(off_epa=0.049), ctx())["lean"], 0)
        self.assertEqual(ff.f2_epa_matchup(ctx(off_epa=None), ctx())["lean"], 0)

    def test_yards_per_play(self):
        # (5.6-5.0) - (5.2-5.0) = 0.4 -> home
        self.assertEqual(ff.f3_yards_per_play(ctx(off_ypp=5.6), ctx(off_ypp=5.2))["lean"], 1)
        self.assertEqual(ff.f3_yards_per_play(ctx(off_ypp=5.5), ctx(off_ypp=5.2))["lean"], 0)

    def test_turnovers(self):
        self.assertEqual(ff.f4_turnovers(ctx(to_margin=-0.5), ctx(to_margin=0.125))["lean"], -1)  # D4=-0.625
        self.assertEqual(ff.f4_turnovers(ctx(to_margin=0.25), ctx(to_margin=0.0))["lean"], 0)

    def test_red_zone(self):
        h, a = ctx(rz_off=0.70, rz_def=0.50), ctx(rz_off=0.50, rz_def=0.60)
        # side: (0.70+0.60) - (0.50+0.50) = 0.30 -> home
        self.assertEqual(ff.f5_red_zone_side(h, a)["lean"], 1)
        # total: (0.70+0.60+0.50+0.50)/4 = 0.575; vs league 0.52 -> +0.055 -> Over
        self.assertEqual(ff.f5_red_zone_total(h, a, 0.52)["lean"], 1)
        self.assertEqual(ff.f5_red_zone_total(h, a, 0.55)["lean"], 0)
        self.assertEqual(ff.f5_red_zone_total(h, a, 0.63)["lean"], -1)
        self.assertEqual(ff.f5_red_zone_side(ctx(rz_off=None), a)["lean"], 0)  # <10 trips = missing

    def test_recent_form(self):
        self.assertEqual(ff.f6_recent_form(ctx(pd5=-10.2), ctx(pd5=-1.6))["lean"], -1)
        self.assertEqual(ff.f6_recent_form(ctx(pd5=3.0), ctx(pd5=-2.0))["lean"], 1)  # exactly 5.0

    def test_qb_form(self):
        self.assertEqual(ff.f7_qb_form_side(0.15, 0.05)["lean"], 1)
        self.assertEqual(ff.f7_qb_form_side(None, 0.05)["lean"], 0)
        self.assertEqual(ff.f7_qb_form_total(0.12, 0.20, 0.01)["lean"], 1)
        self.assertEqual(ff.f7_qb_form_total(-0.10, -0.20, 0.01)["lean"], -1)
        self.assertEqual(ff.f7_qb_form_total(0.12, 0.00, 0.01)["lean"], 0)

    def test_rest_travel(self):
        # SEA at BUF: 3 zones -> travel +1; rest normal -> home
        f = ff.f9_rest_travel("BUF", "SEA", 2024, 7, 7, STAD)
        self.assertEqual((f["inputs"]["zones"], f["lean"]), (3, 1))
        self.assertGreater(f["inputs"]["miles"], 2000)
        # NYJ at NE, home on short week, away rested: travel 0, rest -1 -> away
        self.assertEqual(ff.f9_rest_travel("NE", "NYJ", 2024, 4, 7, STAD)["lean"], -1)
        # SEA at BUF but BUF on short rest: +1 -1 = 0 -> none
        self.assertEqual(ff.f9_rest_travel("BUF", "SEA", 2024, 4, 10, STAD)["lean"], 0)
        # LV 2018 home base is Oakland: KC at LV distance KC->Oakland (~1,500+ mi)
        d18 = ff.f9_rest_travel("LV", "KC", 2018, 7, 7, STAD)["inputs"]["miles"]
        d22 = ff.f9_rest_travel("LV", "KC", 2022, 7, 7, STAD)["inputs"]["miles"]
        self.assertGreater(d18, d22)
        self.assertAlmostEqual(d18, ff.miles((39.0489, -94.4839), ff.OAKLAND), places=6)

    def test_pace_epa_total_wind_defense(self):
        # P10 = (21+21)/2 + (21+21)/2 = 42; line 39 -> +3 -> Over
        self.assertEqual(ff.f10_scoring_pace(ctx(), ctx(), 39.0)["lean"], 1)
        self.assertEqual(ff.f10_scoring_pace(ctx(), ctx(), 45.0)["lean"], -1)
        self.assertEqual(ff.f10_scoring_pace(ctx(), ctx(), 44.5)["lean"], 0)
        self.assertEqual(ff.f11_epa_total(ctx(off_epa=0.06, def_epa=0.06), ctx(), 0.0)["lean"], 1)  # 0.12/4=0.03
        self.assertEqual(ff.f12_wind("outdoors", 15)["lean"], -1)
        self.assertEqual(ff.f12_wind("dome", 25)["lean"], 0)
        self.assertEqual(ff.f12_wind("open", None)["lean"], 0)
        self.assertEqual(ff.f12_wind(None, 18.0)["lean"], -1)
        self.assertEqual(ff.f13_defense_strength(3, 10)["lean"], -1)
        self.assertEqual(ff.f13_defense_strength(23, 32)["lean"], 1)
        self.assertEqual(ff.f13_defense_strength(10, 11)["lean"], 0)

    def test_combine_and_strength(self):
        mk = lambda key, lean: dict(key=key, lean=lean)
        fs = [mk("epa_matchup", 1), mk("yards_per_play", 1), mk("recent_form", 1), mk("turnovers", 1),
              mk("rest_travel", -1), mk("scoring_pace", -1), mk("wind", -1), mk("red_zone_total", 1)]
        c = ff.combine(fs)
        self.assertEqual((c["side_net"], c["side_pick"], c["side_strength"]), (3, "home", "Lean"))
        self.assertEqual((c["total_net"], c["total_pick"], c["total_strength"]), (-1, None, "No pick"))
        self.assertEqual(ff.strength(-4), "Strong")
        self.assertEqual(ff.strength(2), "Lean")


class History(unittest.TestCase):
    """Tiny fake season: windows must use only games strictly before the gameday."""

    def setUp(self):
        rows = []
        for i, d in enumerate(["2024-09-08", "2024-09-15", "2024-09-22", "2024-09-29", "2024-10-06", "2024-10-13"]):
            rows.append(dict(game_id=f"g{i}", season=2024, game_type="REG", week=i + 1, gameday=d, gametime="13:00",
                             home_team="AAA", away_team="BBB", home_score=20 + i, away_score=10, result=10 + i,
                             home_qb_id=("Q1" if i < 4 else "Q2"), away_qb_id="Q9"))
        self.games = ff.prepare_games(pd.DataFrame(rows))
        pbp = []
        for i in range(6):
            for k in range(10):
                pbp.append(dict(game_id=f"g{i}", posteam="AAA", defteam="BBB", play_type="pass", epa=0.1 * (i + 1),
                                qb_kneel=0, qb_spike=0, yards_gained=6, fixed_drive=k, fixed_drive_result="Touchdown",
                                yardline_100=15, interception=(1 if k == 0 else 0), fumble_lost=0,
                                fumbled_1_team=None, qb_dropback=1, passer_id=("Q1" if i < 4 else "Q2")))
        self.pbp = pd.DataFrame(pbp)
        self.hist = ff.build_history(ff.build_team_games(self.games, self.pbp), ff.build_qb_starts(self.games, self.pbp))

    def test_strictly_before(self):
        c = ff.team_context(self.hist, "AAA", "2024-09-22")  # games g0, g1 only
        self.assertAlmostEqual(c["off_epa"], (0.1 * 10 + 0.2 * 10) / 20)
        self.assertAlmostEqual(c["pf"], (20 + 21) / 2)
        self.assertEqual(c["prev_qbs"], ["Q1", "Q1"])
        self.assertAlmostEqual(c["to_margin"], -1.0)        # one INT thrown per game, none taken
        self.assertAlmostEqual(ff.team_context(self.hist, "BBB", "2024-09-22")["to_margin"], 1.0)
        self.assertEqual(c["rz_off"], 1.0)                  # 20 trips, all TDs
        self.assertIsNone(ff.team_context(self.hist, "AAA", "2024-09-08")["pf"])  # no earlier games

    def test_qb_form_needs_two_prior_starts(self):
        self.assertIsNone(ff.qb_form(self.hist, "Q2", "2024-10-06")["db_epa"])  # 0 prior starts
        self.assertIsNone(ff.qb_form(self.hist, "Q1", "2024-09-15")["db_epa"])  # 1 prior start
        q = ff.qb_form(self.hist, "Q1", "2024-10-13")   # previous 4 starts g0..g3
        self.assertAlmostEqual(q["db_epa"], (0.1 + 0.2 + 0.3 + 0.4) / 4)


if __name__ == "__main__":
    unittest.main()
