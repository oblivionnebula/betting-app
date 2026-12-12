"""Tester edge cases for w2-v1.1's starting-QB source rule (scripts/qb_sources.py, football_read --version w2-v1.1).
Rule frozen in backtests/w2_v1_1_preregistration.md. Made-up sample games only (no downloads, no API calls).
Run: python3 -m pytest scripts/test_qb_sources_edges.py
"""
import json, os, sys, tempfile, unittest

import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import football_factors as ff  # noqa: E402
import football_read as fr  # noqa: E402
import qb_sources as qs  # noqa: E402
from test_football_read import sample_inputs, upcoming  # noqa: E402

V1, V11 = ff.VERSION, qs.VERSION
WEEK = 30  # a made-up future week so read_week treats the sample game as upcoming
GID = f"2026_{WEEK}_KC_MIA"


def note(**kw):
    n = dict(team="MIA", type="qb", text="Mia Mi hurt his ankle; Backup Guy starts.", source_name="Team site",
             source_url="https://example.com/mia-qb", conflicts_with_listed_qb=True, starter_name="Backup Guy")
    n.update(kw)
    return n


def picks(out):
    return {g["id"]: g["picks"] for g in out["games"]}


class Edges(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        inp = sample_inputs()
        row = upcoming("MIA", "KC", week=WEEK, gameday="2099-12-20", game_id=GID)
        inp["games"] = pd.concat([inp["games"], ff.prepare_games(pd.DataFrame([row]))], ignore_index=True)
        idx = qs.name_index(inp["games"])
        idx["backup guy"] = {"00-MIA2"}
        idx["michael penix jr."] = {"00-PENIX"}
        inp["qb_name_index"] = idx
        cls.inp = inp
        cls.tmp = tempfile.TemporaryDirectory()

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def notes_file(self, games, season=2026, week=WEEK, name="n.json"):
        p = os.path.join(self.tmp.name, name)
        with open(p, "w") as f:
            json.dump({"season": season, "week": week, "games": games}, f)
        return p

    def week(self, notes_file, version=V11):
        return fr.read_week(2026, WEEK, "2026-12-01", self.inp, notes_file=notes_file, version=version)

    def read(self, notes, **kw):
        return fr.read_row(upcoming("MIA", "KC", **kw), self.inp, None, notes, V11)

    def used(self, g, team="MIA"):
        return g["qb_source"][team]["used"]

    # --- notes file problems -> nflverse (v1.1 == v1) ---
    def test_missing_notes_file_falls_back(self):
        missing = os.path.join(self.tmp.name, "does-not-exist.json")
        a, b = self.week(missing, V1), self.week(missing, V11)
        self.assertEqual(len(b["games"]), 1)
        self.assertEqual(picks(a), picks(b))
        self.assertEqual({t: r["used"] for t, r in b["games"][0]["qb_source"].items()},
                         {"MIA": "nflverse", "KC": "nflverse"})

    def test_notes_file_for_other_week_ignored(self):
        p = self.notes_file({GID: [note()]}, week=WEEK - 1, name="wrongweek.json")
        b = self.week(p)
        self.assertEqual(self.used(b["games"][0]), "nflverse")
        self.assertEqual(picks(b), picks(self.week(p, V1)))

    def test_qualifying_note_via_file_is_used(self):
        # control for the file-based cases below: the same note, correctly placed, does switch the QB
        b = self.week(self.notes_file({GID: [note()]}, name="ok.json"))
        self.assertEqual(self.used(b["games"][0]), "research_note")

    def test_unsourced_note_via_file_never_counts(self):
        for why, n in {"no url": note(source_url=None), "empty url": note(source_url=""),
                       "no text": note(text="")}.items():
            with self.subTest(why):
                b = self.week(self.notes_file({GID: [n]}, name="unsourced.json"))
                self.assertEqual(self.used(b["games"][0]), "nflverse")

    def test_note_filed_under_game_not_in_week_ignored(self):
        p = self.notes_file({"2026_30_BUF_LA": [note()], "2026_99_KC_MIA": [note()]}, name="othergame.json")
        b = self.week(p)
        self.assertEqual(self.used(b["games"][0]), "nflverse")

    def test_note_for_team_not_in_game_ignored(self):
        for team in ("BUF", "NYG", None, ""):
            with self.subTest(team=team):
                g = self.read([note(team=team)])
                self.assertEqual({t: r["used"] for t, r in g["qb_source"].items()},
                                 {"MIA": "nflverse", "KC": "nflverse"})

    # --- name matching ---
    def test_two_players_same_name_falls_back(self):
        games = pd.DataFrame(dict(home_qb_id=["00-A", "00-B"], home_qb_name=["Same Name", "Same Name"],
                                  away_qb_id=["00-C", "00-D"], away_qb_name=["Other", "Same  name"]))
        idx = qs.name_index(games)
        self.assertEqual(idx["same name"], {"00-A", "00-B", "00-D"})
        r = qs.resolve_team("MIA", "00-MIA1", "Mia Mi", [note(starter_name="Same Name")], idx)
        self.assertEqual(r["used"], "nflverse")
        self.assertIn("ambiguous", r["reason"])

    def test_suffix_names_need_exact_match(self):
        # nflverse lists "Michael Penix Jr."; only that exact spelling (any case/spacing) resolves
        self.assertEqual(self.used(self.read([note(starter_name="Michael Penix Jr.")])), "research_note")
        self.assertEqual(self.used(self.read([note(starter_name="michael  penix JR.")])), "research_note")
        for name in ("Michael Penix", "Michael Penix Jr", "Michael Penix, Jr.", "M. Penix Jr."):
            with self.subTest(name):
                g = self.read([note(starter_name=name)])
                self.assertEqual(self.used(g), "nflverse")
                self.assertIn("not in nflverse", g["qb_source"]["MIA"]["reason"])

    def test_resolved_plus_unresolved_note_uses_resolved(self):
        g = self.read([note(starter_name="Nobody Atall"), note(source_url="https://example.com/2")])
        self.assertEqual(self.used(g), "research_note")
        self.assertEqual(g["qb_source"]["MIA"]["qb_name"], "Backup Guy")

    def test_non_string_starter_name_no_crash(self):
        for v in (123, ["Backup Guy"], {"n": 1}):
            with self.subTest(v=v):
                g = self.read([note(starter_name=v)])
                self.assertEqual(self.used(g), "nflverse")

    # --- missing data ---
    def test_listed_qb_missing_note_still_applies(self):
        g = self.read([note()], home_qb_id=None, home_qb_name=None)
        s = g["qb_source"]["MIA"]
        self.assertEqual((s["used"], s["qb_id"], s["nflverse_qb_id"]), ("research_note", "00-MIA2", None))
        self.assertIn("nflverse lists another QB", g["qb_warning"])

    def test_input_row_not_mutated(self):
        row = upcoming("MIA", "KC")
        before = dict(row)
        fr.read_row(row, self.inp, None, [note()], V11)
        self.assertEqual(row, before)


if __name__ == "__main__":
    unittest.main()
