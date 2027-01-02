"""Tests for w2-v1.1's starting-QB source rule (scripts/qb_sources.py + football_read --version w2-v1.1).
Rule frozen in backtests/w2_v1_1_preregistration.md. Fixed made-up sample games (no downloads).
Run: python3 -m pytest scripts/test_qb_sources.py
"""
import copy, json, os, sys, tempfile, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import football_factors as ff  # noqa: E402
import football_read as fr  # noqa: E402
import qb_sources as qs  # noqa: E402
from test_football_read import sample_inputs, upcoming  # noqa: E402

V1, V11 = ff.VERSION, qs.VERSION
QB_KEYS = {"qb_change", "qb_form_side", "qb_form_total"}  # factors 1 and 7: the only ones v1.1 can move


def note(**kw):
    n = dict(team="MIA", type="qb", text="Mia Mi hurt his ankle; Backup Guy starts.", source_name="Team site",
             source_url="https://example.com/mia-qb", conflicts_with_listed_qb=True, starter_name="Backup Guy")
    n.update(kw)
    return n


class QbSourceRule(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.inp = sample_inputs()
        # Backup Guy (00-MIA2) never started in the sample games, so add him to the name index the way a QB who
        # started in an older season would be; "Two Ids" is an ambiguous name (2 GSIS ids).
        idx = qs.name_index(cls.inp["games"])
        idx["backup guy"] = {"00-MIA2"}
        idx["two ids"] = {"00-X1", "00-X2"}
        cls.inp["qb_name_index"] = idx

    def read(self, notes=None, version=V11, **kw):
        return fr.read_row(upcoming("MIA", "KC", **kw), self.inp, None, notes, version)

    def src(self, g, team="MIA"):
        return g["qb_source"][team]

    def test_no_notes_v11_equals_v1(self):
        a, b = self.read(None, V1), self.read(None, V11)
        self.assertEqual(a["_read"], b["_read"])
        self.assertEqual(a["picks"], b["picks"])
        self.assertEqual({t: r["used"] for t, r in b["qb_source"].items()}, {"MIA": "nflverse", "KC": "nflverse"})
        self.assertEqual(self.src(b)["reason"], "no sourced QB note")
        self.assertIsNone(b["qb_warning"])

    def test_v1_output_unchanged_by_notes(self):
        g = self.read([note()], V1)
        self.assertNotIn("qb_source", g)
        self.assertNotIn("version", g)
        self.assertEqual(g["_read"], self.read(None, V1)["_read"])  # v1: notes never count
        self.assertEqual(g["home_qb"], "Mia Mi")

    def test_qualifying_note_replaces_listed_qb(self):
        g = self.read([note()])
        s = self.src(g)
        self.assertEqual((s["used"], s["qb_id"], s["qb_name"]), ("research_note", "00-MIA2", "Backup Guy"))
        self.assertEqual((s["nflverse_qb_id"], s["nflverse_qb_name"]), ("00-MIA1", "Mia Mi"))
        self.assertEqual(s["source_url"], "https://example.com/mia-qb")
        self.assertEqual(g["qb_source"]["KC"]["used"], "nflverse")
        self.assertEqual(g["home_qb"], "Backup Guy")
        # identical to v1 reading a row where nflverse itself had listed Backup Guy
        same = self.read(None, V1, home_qb_id="00-MIA2", home_qb_name="Backup Guy")
        self.assertEqual(g["_read"], same["_read"])
        self.assertEqual(g["picks"], same["picks"])
        self.assertIn("Backup Guy for the Dolphins (nflverse lists Mia Mi)", g["qb_warning"])
        qb = [f for f in g["factors"] if f["key"] == "qb_change"][0]
        self.assertEqual(qb["lean"], "KC")  # MIA changed QB -> vote for the other team
        self.assertTrue(qb["sentence"].startswith("Sourced news (Team site) names Backup Guy as the Dolphins starter"))
        self.assertIn(fr.QB_CAVEAT_V11, qb["sentence"])

    def test_only_qb_factors_move(self):
        a, b = self.read(None, V11)["_read"]["leans"], self.read([note()])["_read"]["leans"]
        self.assertEqual({k for k in a if a[k] != b[k]} - QB_KEYS, set())
        self.assertNotEqual(a["qb_change"], b["qb_change"])  # the change is real in this sample

    def test_ignored_notes_fall_back_to_nflverse(self):
        base = self.read(None, V11)
        cases = {
            "not flagged": [note(conflicts_with_listed_qb=False)],
            "flag not a real true": [note(conflicts_with_listed_qb="yes")],
            "no link": [note(source_url="")],
            "not a web link": [note(source_url="ftp://x")],
            "no starter_name": [note(starter_name=None)],
            "blank starter_name": [note(starter_name="  ")],
            "unknown name": [note(starter_name="Nobody Atall")],
            "ambiguous name": [note(starter_name="Two Ids")],
            "notes disagree": [note(), note(starter_name="Kay Cee", source_url="https://example.com/2")],
            "matches list": [note(starter_name="Mia Mi")],
            "injury note": [note(type="injury")],
            "other team's note": [note(team="BUF")],
        }
        for why, ns in cases.items():
            with self.subTest(why):
                g = self.read(ns)
                self.assertEqual(self.src(g)["used"], "nflverse")
                self.assertEqual(self.src(g)["qb_id"], "00-MIA1")
                self.assertEqual(g["_read"], base["_read"])
                self.assertIsNone(g["qb_warning"])
        self.assertIn("not in nflverse", self.src(self.read(cases["unknown name"]))["reason"])
        self.assertIn("ambiguous", self.src(self.read(cases["ambiguous name"]))["reason"])
        self.assertIn("disagree", self.src(self.read(cases["notes disagree"]))["reason"])
        self.assertIn("same QB", self.src(self.read(cases["matches list"]))["reason"])

    def test_name_match_ignores_case_and_spaces(self):
        self.assertEqual(self.src(self.read([note(starter_name="  backup   GUY ")]))["qb_id"], "00-MIA2")

    def test_two_notes_same_qb_still_used(self):
        g = self.read([note(), note(source_url="https://example.com/2", source_name="Other")])
        self.assertEqual(self.src(g)["used"], "research_note")

    def test_both_teams_can_switch(self):
        idx = self.inp["qb_name_index"]
        idx_backup = copy.deepcopy(idx)
        idx_backup["kc backup"] = {"00-KC2"}
        inp = dict(self.inp, qb_name_index=idx_backup, ranks={})
        g = fr.read_row(upcoming("MIA", "KC"), inp, None,
                        [note(), note(team="KC", starter_name="KC Backup", source_url="https://example.com/kc")], V11)
        self.assertEqual({t: r["used"] for t, r in g["qb_source"].items()},
                         {"MIA": "research_note", "KC": "research_note"})
        self.assertEqual((g["home_qb"], g["away_qb"]), ("Backup Guy", "KC Backup"))

    def test_unknown_version_refused(self):
        with self.assertRaises(AssertionError):
            self.read(None, "w2-v9")

    def test_read_name(self):
        self.assertEqual(fr.read_name(2026, 13), "2026-week13.json")
        self.assertEqual(fr.read_name(2026, 13, V11), "2026-week13-v1.1.json")

    def test_load_notes_keeps_starter_name(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "n.json")
            with open(p, "w") as f:
                json.dump({"season": 2026, "week": 11, "games": {"g": [note(), note(starter_name=None)]}}, f)
            ns = fr.load_notes(2026, 11, p)[1]["g"]
        self.assertEqual(ns[0]["starter_name"], "Backup Guy")
        self.assertNotIn("starter_name", ns[1])

    def test_notes_wording_matches_version(self):
        """v1: notes never change a pick (true there). v1.1: a sourced QB note can, so it must not say so."""
        never = "never change a pick"
        self.assertIn(never, self.read([note()], V1)["notes_note"])
        g = self.read([note()])
        self.assertNotIn(never, g["notes_note"])
        self.assertEqual(g["notes_note"], fr.NOTES_NOTE_V11)
        self.assertIsNone(self.read(None)["notes_note"])
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "n.json")
            with open(p, "w") as f:
                json.dump({"season": 2026, "week": 11, "games": {"g": [note()]}}, f)
            self.assertIn(never, fr.load_notes(2026, 11, p)[0]["note"])
            self.assertIn(never, fr.load_notes(2026, 11, p, V1)[0]["note"])
            self.assertNotIn(never, fr.load_notes(2026, 11, p, V11)[0]["note"])


class Week13NotesFile(unittest.TestCase):
    """The real week-13 notes: starter_name only on flagged, sourced QB notes (as transcribed in the
    pre-registration table)."""

    def test_starter_names_match_preregistration(self):
        with open(os.path.join(ROOT, "research", "2026-week13-notes.json")) as f:
            d = json.load(f)
        got = {(gid, n["team"]): n["starter_name"] for gid, ns in d["games"].items() for n in ns
               if "starter_name" in n}
        self.assertEqual(got, {("2026_13_BUF_NE", "NE"): "Tommy DeVito", ("2026_13_LAC_TB", "LAC"): "DJ Uiagalelei",
                               ("2026_13_PHI_ARI", "ARI"): "Josh Johnson", ("2026_13_SF_NYG", "SF"): "Mac Jones"})
        for ns in d["games"].values():
            for n in ns:
                if "starter_name" in n:
                    self.assertEqual(n["type"], "qb")
                    self.assertIs(n["conflicts_with_listed_qb"], True)
                    self.assertTrue(n["source_url"].startswith("https://"))

    def test_written_reads_notes_wording(self):
        """The committed week-13 reads: v1.1 never claims notes can't change a pick; v1 keeps its wording."""
        def text(name):
            with open(os.path.join(ROOT, "data", "football_read", name)) as f:
                return f.read()
        self.assertNotIn("never change a pick", text("2026-week13-v1.1.json"))
        self.assertIn("never change a pick", text("2026-week13.json"))


if __name__ == "__main__":
    unittest.main()
