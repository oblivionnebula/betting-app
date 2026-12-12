"""Unit tests for W2 football read v1.2 (scripts/actual_qb.py + football_read --version w2-v1.2), as promised in
backtests/w2_v1_2_preregistration.md section 4, check 3. Fixed made-up sample games only: no downloads, no
data files, zero EndzoneAPI calls. Run: python3 -m pytest backtests/test_w2_v1_2.py -q
"""
import os, sys, unittest

import numpy as np
import pandas as pd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import football_factors as ff  # noqa: E402
import football_read as fr  # noqa: E402
import actual_qb as aq  # noqa: E402
import test_football_read as tfr  # noqa: E402  (sample data helpers only)

QB_KEYS = ("qb_change", "qb_form_side", "qb_form_total")
BACKUP = "00-MIA2"


def sample(backup_weeks=(9, 10)):
    """tfr's 10 made-up weeks, but MIA's backup throws every MIA pass in `backup_weeks` (listed QB unchanged)."""
    g, p = tfr.sample_data()
    gids = set(g[((g.home_team == "MIA") | (g.away_team == "MIA")) & g.week.isin(backup_weeks)].game_id)
    m = p.game_id.isin(gids) & (p.posteam == "MIA") & p.passer_id.notna()
    p.loc[m, "passer_id"] = BACKUP
    return ff.prepare_games(g), p


def inputs(games, pbp):
    hist12, table = aq.build_history(games, pbp)
    return dict(games=games, hist=ff.build_history(ff.build_team_games(games, pbp), ff.build_qb_starts(games, pbp)),
                hist_v12=hist12, actual_qb=table, baselines={2026: dict(season=2026, L_epa=0.0, L_rz=0.55, L_db=0.0)},
                stadiums=tfr.STADIUMS, qb_names=dict(tfr.QBNAME), ranks={})


def pbp_rows(gid, team, passers):
    """Qualifying dropbacks for `team` in `gid`: passers = {id: n}."""
    rows = []
    for pid, n in passers.items():
        rows += [dict(game_id=gid, posteam=team, qb_dropback=1, epa=0.1, passer_id=pid)] * n
    return rows


def mini_games(rows):
    return pd.DataFrame([dict(game_id=g, season=s, gameday=d, gametime="13:00", home_team=h, away_team=a,
                              home_score=hs, away_score=hs, home_qb_id=hq, away_qb_id=aq_)
                         for g, s, d, h, a, hs, hq, aq_ in rows])


class PickRule(unittest.TestCase):
    def test_most_dropbacks_wins(self):
        self.assertEqual(aq.pick_actual({"B": 30, "A": 5}, "A"), ("B", aq.PBP))
        self.assertEqual(aq.pick_actual({"A": 30, "B": 5}, "A"), ("A", aq.PBP))

    def test_tie_with_listed_keeps_listed(self):
        self.assertEqual(aq.pick_actual({"Z": 10, "B": 10, "A": 3}, "Z"), ("Z", aq.TIE_LISTED))

    def test_tie_without_listed_first_as_text(self):
        self.assertEqual(aq.pick_actual({"Z": 10, "B": 10, "A": 3}, "A"), ("B", aq.TIE_TEXT))
        self.assertEqual(aq.pick_actual({"Z": 10, "B": 10}, None), ("B", aq.TIE_TEXT))

    def test_zero_dropbacks_listed_or_none(self):
        self.assertEqual(aq.pick_actual({}, "A"), ("A", aq.ZERO_DB))
        self.assertEqual(aq.pick_actual({}, None), (None, aq.ZERO_DB))
        self.assertEqual(aq.pick_actual({}, float("nan")), (None, aq.ZERO_DB))


class Table(unittest.TestCase):
    def test_table_rules_1_to_5(self):
        g = mini_games([
            ("2020_01_AA_BB", 2020, "2020-09-13", "BB", "AA", 20, "Q-BB", "Q-AA"),   # normal + zero dropbacks
            ("2020_02_AA_BB", 2020, "2020-09-20", "BB", "AA", 20, "Q-BB", None),     # missing listed, zero db
            ("2020_03_AA_BB", 2020, "2020-09-27", "BB", "AA", 20, "Q-BB", "Q-AA"),   # no pbp rows at all
            ("2008_01_AA_BB", 2008, "2008-09-07", "BB", "AA", 20, "Q-BB", "Q-AA"),   # before 2009
            ("2020_04_AA_BB", 2020, "2020-10-04", "BB", "AA", None, "Q-BB", "Q-AA"),  # not completed
        ])
        rows = pbp_rows("2020_01_AA_BB", "BB", {"WR-1": 12, "Q-BB": 3})            # rule 5: non-QB most
        rows += [dict(game_id="2020_01_AA_BB", posteam="AA", qb_dropback=1, epa=None, passer_id="Q-AA"),  # epa missing
                 dict(game_id="2020_01_AA_BB", posteam="AA", qb_dropback=0, epa=0.2, passer_id="X"),      # not a dropback
                 dict(game_id="2020_01_AA_BB", posteam="AA", qb_dropback=1, epa=0.2, passer_id=None)]     # no passer
        rows += pbp_rows("2020_02_AA_BB", "BB", {"Q-BB": 20})
        t = aq.actual_qb_table(g, pd.DataFrame(rows)).set_index(["game_id", "team"])
        self.assertEqual(tuple(t.loc[("2020_01_AA_BB", "BB"), ["actual", "reason"]]), ("WR-1", aq.PBP))
        self.assertEqual(tuple(t.loc[("2020_01_AA_BB", "AA"), ["actual", "reason"]]), ("Q-AA", aq.ZERO_DB))
        self.assertTrue(pd.isna(t.loc[("2020_02_AA_BB", "AA"), "actual"]))                # no id (as v1)
        self.assertEqual(t.loc[("2020_02_AA_BB", "AA"), "reason"], aq.ZERO_DB)
        self.assertEqual(tuple(t.loc[("2020_03_AA_BB", "BB"), ["actual", "reason"]]), ("Q-BB", aq.NO_PBP))
        self.assertEqual(tuple(t.loc[("2008_01_AA_BB", "BB"), ["actual", "reason"]]), ("Q-BB", aq.PRE_PBP))
        self.assertNotIn("2020_04_AA_BB", set(t.index.get_level_values(0)))
        self.assertEqual(len(t), 8)


class Reads(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.games, cls.pbp = sample()
        cls.inp = inputs(cls.games, cls.pbp)

    def both(self, row, inp=None):
        inp = inp or self.inp
        L = inp["baselines"][2026]
        return (ff.read_game(row, inp["hist"], L, tfr.STADIUMS), ff.read_game(row, inp["hist_v12"], L, tfr.STADIUMS))

    def test_history_uses_actual_qb(self):
        row = tfr.upcoming("KC", "MIA")
        a, b = self.both(row)
        self.assertEqual(a["factors"][0]["inputs"]["away_usual"], "00-MIA1")   # v1: listed in all 4
        self.assertEqual(b["factors"][0]["inputs"]["away_usual"], BACKUP)      # v1.2: 2-2 tie, backup most recent
        self.assertEqual(a["factors"][0]["lean"], 0)
        self.assertEqual(b["factors"][0]["lean"], 1)                           # MIA "changed QB" -> home
        # factor 7: the listed MIA1's last 4 starts are his actual starts (weeks 5-8), all with dropbacks
        self.assertEqual(b["away_qb"]["starts"], 4)
        self.assertGreater(b["away_qb"]["dropbacks"], a["away_qb"]["dropbacks"])
        self.assertEqual(ff.qb_form(self.inp["hist_v12"], BACKUP, row["gameday"])["starts"], 2)
        self.assertEqual(ff.qb_form(self.inp["hist"], BACKUP, row["gameday"])["starts"], 0)

    def test_only_factors_1_and_7_can_move(self):
        for h, a in (("KC", "MIA"), ("MIA", "BUF"), ("LA", "MIA"), ("BUF", "LA")):
            x, y = self.both(tfr.upcoming(h, a))
            for f1, f2 in zip(x["factors"], y["factors"]):
                if f1["key"] not in QB_KEYS:
                    self.assertEqual(repr(f1), repr(f2), f1["key"])
            self.assertEqual(repr(x["home"]["off_epa"]), repr(y["home"]["off_epa"]))

    def test_no_change_when_listing_is_right(self):
        g, p = tfr.sample_data()
        inp = inputs(ff.prepare_games(g), p)
        for h, a in (("KC", "MIA"), ("BUF", "LA")):
            x, y = self.both(tfr.upcoming(h, a), inp)
            self.assertEqual(repr(x["factors"]), repr(y["factors"]))

    def test_game_being_read_uses_listed_qb(self):
        row = tfr.upcoming("KC", "MIA")
        g = fr.read_row(row, self.inp, None, None, aq.VERSION)
        f1 = [f for f in g["factors"] if f["key"] == "qb_change"][0]["numbers"]
        self.assertEqual(f1["away_qb"], "00-MIA1")
        self.assertEqual(g["qb_source"]["MIA"]["used"], "nflverse")
        hist = g["qb_history"]["MIA"]
        self.assertEqual(hist["usual_starter_id"], BACKUP)
        self.assertEqual([p["used_qb_id"] for p in hist["previous_games"]], ["00-MIA1", "00-MIA1", BACKUP, BACKUP])
        self.assertEqual([p["listed_qb_id"] for p in hist["previous_games"]], ["00-MIA1"] * 4)
        self.assertEqual(hist["games_where_actual_differs_from_listed"], 2)
        self.assertIn("played most at QB", [f for f in g["factors"] if f["key"] == "qb_change"][0]["sentence"])
        # live path == shared code on the v1.2 history
        ref = ff.read_game(row, self.inp["hist_v12"], self.inp["baselines"][2026], tfr.STADIUMS)
        self.assertEqual(g["_read"]["leans"], {f["key"]: f["lean"] for f in ref["factors"]})

    def test_v1_1_note_still_replaces_this_games_qb(self):
        note = dict(type="qb", team="MIA", text="t", source_name="S", source_url="https://example.org/x",
                    conflicts_with_listed_qb=True, starter_name="Buff Alo")
        g = fr.read_row(tfr.upcoming("KC", "MIA"), self.inp, None, [note], aq.VERSION)
        f1 = [f for f in g["factors"] if f["key"] == "qb_change"][0]["numbers"]
        self.assertEqual(f1["away_qb"], "00-BUF1")
        self.assertEqual(g["qb_source"]["MIA"]["used"], "research_note")

    def test_history_never_uses_this_or_later_games(self):
        games, pbp = self.games, self.pbp
        target = games[(games.week == 8) & ((games.home_team == "MIA") | (games.away_team == "MIA"))].iloc[0]
        row = target.to_dict()
        full = self.both(row)
        # same read when the game being read and every later game are removed from the data entirely
        early = games[games.gameday < target.gameday]
        cut = inputs(early, pbp[pbp.game_id.isin(set(early.game_id))])
        self.assertEqual(repr(full[1]["factors"]), repr(self.both(row, cut)[1]["factors"]))
        # ...and when the actual QB of this game and of later games changes
        p2 = pbp.copy()
        later = set(games[games.gameday >= target.gameday].game_id)
        p2.loc[p2.game_id.isin(later) & p2.passer_id.notna(), "passer_id"] = "00-SOMEONE"
        self.assertEqual(repr(full[1]["factors"]), repr(self.both(row, inputs(games, p2))[1]["factors"]))

    def test_qb_form_credit_unchanged(self):
        # the backup's dropback EPA in his 2 actual games equals the plain pbp sum (credited by passer_id)
        db = self.pbp[(self.pbp.qb_dropback == 1) & self.pbp.epa.notna() & (self.pbp.passer_id == BACKUP)]
        q = ff.qb_form(self.inp["hist_v12"], BACKUP, "2026-12-31")
        self.assertEqual(q["dropbacks"], len(db))
        self.assertAlmostEqual(q["db_epa"], float(db.epa.mean()), places=12)


class Output(unittest.TestCase):
    def test_file_name_and_versions(self):
        self.assertEqual(fr.read_name(2026, 13, aq.VERSION), "2026-week13-v1.2.json")
        self.assertIn(aq.VERSION, fr.VERSIONS)
        self.assertEqual(fr.read_name(2026, 13), "2026-week13.json")

    def test_banned_words_ignore_exact_player_names_only(self):
        self.assertIsNone(fr.banned_in('{"name": "Drew Lock"}', ["Drew Lock", "Sam Darnold"]))
        self.assertIsNotNone(fr.banned_in('{"name": "Drew Lock", "t": "a lock"}', ["Drew Lock"]))
        self.assertIsNotNone(fr.banned_in("Drew Lock", []))

    def test_banned_guard_edge_cases_tester(self):
        names = ["Drew Lock", "Sam Darnold"]
        for bad in ("drew lock", "DREW LOCK", "Drew Lock is a LOCK", "Drew Lock, guaranteed", "free money Drew Lock",
                    "locks of the week", "Lock"):
            self.assertIsNotNone(fr.banned_in(bad, names), bad)
        self.assertIsNone(fr.banned_in("Drew Lock threw to Drew Lock", names))
        self.assertIsNone(fr.banned_in("Drew Lock", [None, float("nan"), "Drew Lock"]))
        # removing a name must not glue two halves into a banned word
        self.assertIsNone(fr.banned_in("loDrew Lockck", names))
        # the notes guard is unchanged: a note with the bare word is still dropped
        self.assertIsNotNone(fr.BANNED.search("a lock tonight"))

    def test_table_ignores_other_teams_passers_tester(self):
        g = mini_games([("2021_01_AA_BB", 2021, "2021-09-12", "BB", "AA", 10, "Q-BB", "Q-AA")])
        rows = pbp_rows("2021_01_AA_BB", "BB", {"Q-BB": 5}) + pbp_rows("2021_01_AA_BB", "AA", {"Q-BB": 40, "Q-AA": 4})
        t = aq.actual_qb_table(g, pd.DataFrame(rows)).set_index(["game_id", "team"])
        self.assertEqual(t.loc[("2021_01_AA_BB", "BB"), "actual"], "Q-BB")
        self.assertEqual(t.loc[("2021_01_AA_BB", "AA"), "actual"], "Q-BB")  # posteam-based: rule as written
        self.assertEqual(int(t.loc[("2021_01_AA_BB", "BB"), "db_actual"]), 5)

    def test_same_day_game_not_in_history_tester(self):
        games, pbp = sample()
        row = tfr.upcoming("KC", "MIA")
        inp = inputs(games, pbp)
        base = ff.read_game(row, inp["hist_v12"], inp["baselines"][2026], tfr.STADIUMS)
        # add a completed MIA game on the SAME day as the game being read, thrown entirely by the backup
        last_mia = games[(games.home_team == "MIA") | (games.away_team == "MIA")].game_id.iloc[-1]
        extra = games[games.game_id == last_mia].copy()
        extra["game_id"], extra["gameday"] = "2026_11_SAMEDAY", row["gameday"]
        g2 = ff.prepare_games(pd.concat([games, extra], ignore_index=True))
        x = pbp[pbp.game_id == last_mia].copy()
        x["game_id"] = "2026_11_SAMEDAY"
        x.loc[x.passer_id.notna(), "passer_id"] = "00-OTHER"
        inp2 = inputs(g2, pd.concat([pbp, x], ignore_index=True))
        self.assertIn("2026_11_SAMEDAY", set(inp2["actual_qb"].game_id))  # the extra game is really in the data
        same = ff.read_game(row, inp2["hist_v12"], inp2["baselines"][2026], tfr.STADIUMS)
        self.assertEqual(repr(base["factors"]), repr(same["factors"]))

    def test_v12_needs_its_history(self):
        g, p = tfr.sample_data()
        games = ff.prepare_games(g)
        inp = dict(games=games, hist=ff.build_history(ff.build_team_games(games, p), ff.build_qb_starts(games, p)),
                   baselines={2026: None}, stadiums=tfr.STADIUMS, qb_names={}, ranks={})
        with self.assertRaises(AssertionError):
            fr.read_row(tfr.upcoming("KC", "MIA"), inp, None, None, aq.VERSION)


if __name__ == "__main__":
    unittest.main()
