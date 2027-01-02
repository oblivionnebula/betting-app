"""Tests for scripts/football_read.py (W2b). Run: python3 -m unittest scripts/test_football_read.py

1. Fixed sample games (made-up teams' numbers, no downloads): the live read's leans and nets are exactly the
   shared factor code's (football_factors.read_game), every pick says "Practice", no banned words, wind/market/
   injury/neutral-site handling, and the win/lose bullets.
2. Live = backtest (pre-registration requirement): for 20+ past 2026 games, the live script's read gives the
   same side and total net counts and picks as backtests/w2_football_read.py recorded in backtests/w2_results.json,
   and the same factor leans as the backtest's own call pattern. Needs the play-by-play cache in
   data/nflverse/cache/ (skipped if missing). Zero EndzoneAPI calls.
"""
import json, os, sys, unittest

import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import football_factors as ff  # noqa: E402
import football_read as fr  # noqa: E402

STADIUMS = {"KC": {"lat": 39.0489, "lon": -94.4839}, "LA": {"lat": 33.9535, "lon": -118.3392},
            "BUF": {"lat": 42.7738, "lon": -78.787}, "MIA": {"lat": 25.958, "lon": -80.2389}}
QB = {"KC": "00-KC1", "LA": "00-LA1", "BUF": "00-BUF1", "MIA": "00-MIA1"}
QBNAME = {"00-KC1": "Kay Cee", "00-LA1": "Ell Aye", "00-BUF1": "Buff Alo", "00-MIA1": "Mia Mi",
          "00-MIA2": "Backup Guy"}
STRENGTH = {"KC": 0.25, "BUF": 0.15, "LA": -0.10, "MIA": -0.25}  # sample team quality, made up


def sample_data():
    """Ten weeks of made-up completed games between 4 teams + matching made-up play-by-play."""
    rng = np.random.default_rng(7)
    teams = sorted(STRENGTH)
    games, plays = [], []
    day = pd.Timestamp("2026-09-10")
    for wk in range(1, 11):
        t = teams
        pairs = [[(t[0], t[1]), (t[2], t[3])], [(t[0], t[2]), (t[1], t[3])], [(t[0], t[3]), (t[1], t[2])]][wk % 3]
        for h, a in (pairs if wk % 2 else [(y, x) for x, y in pairs]):
            gid = f"2026_{wk:02d}_{a}_{h}"
            pts = {}
            for off, de in ((h, a), (a, h)):
                edge = STRENGTH[off] - STRENGTH[de]
                pts[off] = 0
                for d in range(1, 12):
                    drive = d * 2 + (0 if off == h else 1)
                    rz = rng.random() < 0.45 + edge
                    td = rz and rng.random() < 0.55 + edge
                    pts[off] += 7 if td else (3 if rz else 0)
                    for p in range(6):
                        pas = rng.random() < 0.6
                        plays.append(dict(
                            game_id=gid, posteam=off, defteam=de, play_type="pass" if pas else "run",
                            epa=float(rng.normal(edge, 1.0)), qb_kneel=0, qb_spike=0,
                            yards_gained=float(round(rng.normal(5.4 + 4 * edge, 4))), fixed_drive=drive,
                            fixed_drive_result="Touchdown" if td else ("Field goal" if rz else "Punt"),
                            yardline_100=(15 if (rz and p == 5) else 60), interception=int(rng.random() < 0.01 - edge / 50),
                            fumble_lost=0, fumbled_1_team=None, qb_dropback=int(pas),
                            passer_id=QB[off] if pas else None))
            games.append(dict(game_id=gid, season=2026, game_type="REG", week=wk,
                              gameday=(day + pd.Timedelta(days=7 * (wk - 1))).strftime("%Y-%m-%d"), gametime="13:00",
                              away_team=a, home_team=h, away_score=pts[a], home_score=pts[h], location="Home",
                              result=pts[h] - pts[a], home_rest=7, away_rest=7, home_qb_id=QB[h], away_qb_id=QB[a],
                              home_qb_name=QBNAME[QB[h]], away_qb_name=QBNAME[QB[a]], roof="outdoors", wind=None))
    return pd.DataFrame(games), pd.DataFrame(plays)


def sample_inputs():
    g, p = sample_data()
    games = ff.prepare_games(g)
    hist = ff.build_history(ff.build_team_games(games, p), ff.build_qb_starts(games, p))
    base = {2026: dict(season=2026, L_epa=0.0, L_rz=0.55, L_db=0.0)}
    return dict(games=games, hist=hist, baselines=base, stadiums=STADIUMS, qb_names=dict(QBNAME), ranks={})


def upcoming(home, away, **kw):
    r = dict(game_id=f"2026_11_{away}_{home}", season=2026, game_type="REG", week=11, gameday="2026-11-22",
             gametime="16:25", home_team=home, away_team=away, location="Home", home_rest=7, away_rest=7,
             home_qb_id=QB[home], away_qb_id=QB[away], home_qb_name=QBNAME[QB[home]],
             away_qb_name=QBNAME[QB[away]], roof="outdoors", wind=None, spread_line=-3.5, total_line=44.5,
             home_moneyline=150, away_moneyline=-180, home_spread_odds=-110, away_spread_odds=-110,
             over_odds=-110, under_odds=-110, home_score=None, away_score=None)
    r.update(kw)
    return r


class SampleGames(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.inp = sample_inputs()

    def read(self, row, inj=None):
        return fr.read_row(row, self.inp, inj)

    def test_leans_come_from_shared_code(self):
        for h, a in (("MIA", "KC"), ("KC", "MIA"), ("BUF", "LA"), ("LA", "BUF")):
            row = upcoming(h, a)
            g = self.read(row)
            ref = ff.read_game(row, self.inp["hist"], self.inp["baselines"][2026], STADIUMS)
            self.assertEqual(g["_read"]["leans"], {f["key"]: f["lean"] for f in ref["factors"]})
            self.assertEqual(g["picks"]["who_wins"]["net"], ref["side_net"])
            self.assertEqual(g["picks"]["total"]["net"], ref["total_net"])
            self.assertEqual(g["picks"]["who_wins"]["strength"], ref["side_strength"])
            self.assertEqual(g["picks"]["who_wins"]["pick"], {"home": h, "away": a}.get(ref["side_pick"]))
            self.assertEqual(g["picks"]["spread"]["pick"], g["picks"]["who_wins"]["pick"])
            self.assertEqual(len(g["factors"]), 14)
            self.assertTrue(all(f["sentence"] for f in g["factors"]))

    def test_strong_team_gets_the_pick(self):
        g = self.read(upcoming("MIA", "KC"))
        self.assertEqual(g["picks"]["who_wins"]["pick"], "KC")
        self.assertIn(g["picks"]["who_wins"]["strength"], ("Strong", "Lean"))

    def test_practice_label_and_no_banned_words(self):
        for h, a in (("MIA", "KC"), ("BUF", "LA"), ("KC", "BUF")):
            g = self.read(upcoming(h, a))
            for p in g["picks"].values():
                self.assertEqual(p["label"], "Practice")
            self.assertIsNone(fr.BANNED.search(json.dumps(g, default=str)))

    def test_wind_unknown_gives_no_lean_and_says_so(self):
        g = self.read(upcoming("MIA", "KC", wind=None, roof="outdoors"))
        w = [f for f in g["factors"] if f["key"] == "wind"][0]
        self.assertIsNone(w["lean"])
        self.assertEqual(g["wind_note"], "wind not known yet")
        self.assertEqual(w["sentence"], "Wind not known yet.")

    def test_wind_known_and_dome(self):
        g = self.read(upcoming("MIA", "KC", wind=20, roof="outdoors"))
        self.assertEqual([f for f in g["factors"] if f["key"] == "wind"][0]["lean"], "Under")
        self.assertIsNone(g["wind_note"])
        g = self.read(upcoming("MIA", "KC", wind=None, roof="dome"))
        self.assertIsNone(g["wind_note"])
        self.assertEqual([f for f in g["factors"] if f["key"] == "wind"][0]["sentence"], "Indoor game: wind doesn't matter.")

    def test_market_agrees_and_disagrees(self):
        g = self.read(upcoming("MIA", "KC", home_moneyline=150, away_moneyline=-180))  # KC favored
        self.assertEqual(g["picks"]["who_wins"]["market_check"], "The market agrees.")
        self.assertAlmostEqual(g["market"]["no_vig_win_chance"]["KC"], 0.616, places=3)  # 0.6429 / (0.6429 + 0.4)
        g = self.read(upcoming("MIA", "KC", home_moneyline=-180, away_moneyline=150, spread_line=3.5))
        self.assertEqual(g["picks"]["who_wins"]["market_check"], "The market disagrees: it favors the Dolphins.")
        self.assertEqual(g["picks"]["spread"]["line_text"], "The Chiefs cover if they win or lose by less than 3.5.")
        g = self.read(upcoming("MIA", "KC", home_moneyline=None, away_moneyline=None, spread_line=None,
                               total_line=None))
        self.assertEqual(g["picks"]["who_wins"]["market_check"], "No market line in games.csv yet.")
        self.assertEqual(g["picks"]["total"]["market_check"], "No total line in games.csv yet.")

    def test_win_and_lose_bullets(self):
        g = self.read(upcoming("MIA", "KC"))
        p = g["picks"]["who_wins"]
        self.assertTrue(1 <= len(p["how_it_wins"]) <= 2)
        self.assertEqual(len(p["how_it_loses"]), 1)
        self.assertTrue(all("Chiefs" in t or "Kay Cee" in t for t in p["how_it_wins"]))

    def test_qb_change_votes_for_other_team(self):
        g = self.read(upcoming("MIA", "KC", home_qb_id="00-MIA2", home_qb_name="Backup Guy"))
        f = [f for f in g["factors"] if f["key"] == "qb_change"][0]
        self.assertEqual(f["lean"], "KC")
        self.assertIn("Backup Guy", f["sentence"])
        self.assertIn("Mia Mi", f["sentence"])

    def test_neutral_site_gets_no_pick(self):
        g = self.read(upcoming("MIA", "KC", location="Neutral"))
        self.assertIsNone(g["picks"]["who_wins"]["pick"])
        self.assertEqual(g["picks"]["who_wins"]["strength"], "No pick")
        self.assertIn("note", g["picks"]["total"])

    def test_injuries_are_notes_only(self):
        inj = pd.DataFrame([
            dict(team="KC", week=10, full_name="Old Report", position="WR", report_status="Out", report_primary_injury="Knee"),
            dict(team="KC", week=11, full_name="Wide Out", position="WR", report_status="Out", report_primary_injury="Knee"),
            dict(team="KC", week=11, full_name="Line Man", position="T", report_status="Doubtful", report_primary_injury="Ankle"),
            dict(team="KC", week=11, full_name="Maybe Plays", position="TE", report_status="Questionable", report_primary_injury="Hip"),
            dict(team="KC", week=12, full_name="Future Week", position="CB", report_status="Out", report_primary_injury="Hip")])
        with_inj, without = self.read(upcoming("MIA", "KC"), inj), self.read(upcoming("MIA", "KC"))
        k = with_inj["injuries"]["KC"]
        self.assertEqual(k["report_week"], 11)
        self.assertEqual(sorted(p["name"] for p in k["players"]), ["Line Man", "Wide Out"])
        self.assertEqual(k["source"], "Source: nflverse injury report")
        self.assertFalse(with_inj["injuries"]["MIA"]["available"])
        self.assertEqual(with_inj["picks"], without["picks"])  # never changes the pick
        self.assertFalse(without["injuries"]["KC"]["available"])  # file missing -> skipped, said so
        self.assertIn("not available", without["injuries"]["KC"]["note"])


def sched(rows):
    """Tiny schedule for week/missing-result tests: (game_id, week, gameday, scored)."""
    return ff.prepare_games(pd.DataFrame([dict(
        game_id=gid, season=2026, week=wk, gameday=day, gametime="13:00", game_type="REG", location="Home",
        away_team=gid.split("_")[2], home_team=gid.split("_")[3], home_score=(20 if done else None),
        away_score=(17 if done else None), result=(3 if done else None)) for gid, wk, day, done in rows]))


class DefaultWeek(unittest.TestCase):  # fix A
    def test_week_with_unplayed_sun_mon_games_stays_default(self):
        g = sched([("2026_12_CAR_TB", 12, "2026-11-30", False), ("2026_13_KC_LA", 13, "2026-12-03", False),
                   ("2026_13_SF_NYG", 13, "2026-12-06", False), ("2026_13_DAL_SEA", 13, "2026-12-07", False),
                   ("2026_14_MIN_NE", 14, "2026-12-10", False)])
        self.assertEqual(fr.next_week(g, 2026, "2026-11-30"), 12)  # Monday night game today still counts
        for d in ("2026-12-01", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07"):
            self.assertEqual(fr.next_week(g, 2026, d), 13, d)
        self.assertEqual(fr.next_week(g, 2026, "2026-12-08"), 14)
        self.assertIsNone(fr.next_week(g, 2026, "2026-12-11"))

    def test_scored_games_dont_count(self):
        g = sched([("2026_13_KC_LA", 13, "2026-12-03", True), ("2026_13_SF_NYG", 13, "2026-12-06", True),
                   ("2026_14_MIN_NE", 14, "2026-12-10", False)])
        self.assertEqual(fr.next_week(g, 2026, "2026-12-03"), 14)


class MissingResults(unittest.TestCase):  # fix B
    def setUp(self):
        self.g = sched([("2026_12_LV_CLE", 12, "2026-11-29", True), ("2026_12_CAR_TB", 12, "2026-11-30", False),
                        ("2026_12_SEA_SF", 12, "2026-11-29", False),
                        ("2026_13_CAR_MIN", 13, "2026-12-06", False), ("2026_13_LAC_TB", 13, "2026-12-06", False),
                        ("2026_13_CIN_CLE", 13, "2026-12-06", False)])

    def row(self, gid):
        return self.g[self.g.game_id == gid].iloc[0].to_dict()

    def test_todays_unplayed_game_is_flagged_for_both_teams(self):
        for gid in ("2026_13_CAR_MIN", "2026_13_LAC_TB"):
            m = fr.missing_for_game(self.g, self.row(gid))
            self.assertEqual([x["game_id"] for x in m], ["2026_12_CAR_TB"], gid)
            note = fr.missing_note(m)
            self.assertIn("doesn't include 2026_12_CAR_TB (Mon Nov 30)", note)

    def test_unrelated_and_scored_games_not_flagged(self):
        self.assertEqual(fr.missing_for_game(self.g, self.row("2026_13_CIN_CLE")), [])  # CLE's game has a score
        self.assertIsNone(fr.missing_note([]))

    def test_same_or_later_day_not_flagged(self):
        self.assertEqual(fr.missing_for_game(self.g, self.row("2026_12_CAR_TB")), [])


class CacheRefresh(unittest.TestCase):  # fix C: no network, fake download + fake file age
    def setUp(self):
        import tempfile
        self.tmp = tempfile.TemporaryDirectory()
        self.old_cache, fr.CACHE = fr.CACHE, self.tmp.name
        self.calls = []
        self.old_get = fr.urllib.request.urlretrieve

        def fake(url, path):
            self.calls.append(url)
            with open(path, "w") as f:
                f.write("new")
        fr.urllib.request.urlretrieve = fake

    def tearDown(self):
        fr.CACHE = self.old_cache
        fr.urllib.request.urlretrieve = self.old_get
        self.tmp.cleanup()

    def put(self, name, hours_old, now=1_000_000_000):
        p = os.path.join(self.tmp.name, name)
        with open(p, "w") as f:
            f.write("old")
        os.utime(p, (now - hours_old * 3600, now - hours_old * 3600))
        return p

    def body(self, p):
        with open(p) as f:
            return f.read()

    def test_missing_file_downloads(self):
        p = fr.cached("x.gz", "u://x")
        self.assertEqual((self.calls, self.body(p)), (["u://x"], "new"))

    def test_past_season_never_refreshes(self):
        self.put("p.gz", 24 * 365)
        p = fr.cached("p.gz", "u://p", max_age_hours=None, now=1_000_000_000)
        self.assertEqual((self.calls, self.body(p)), ([], "old"))

    def test_current_season_fresh_kept_old_refreshed(self):
        self.put("c.gz", 2)
        self.assertEqual(self.body(fr.cached("c.gz", "u://c", 12, now=1_000_000_000)), "old")
        self.put("c.gz", 13)
        self.assertEqual(self.body(fr.cached("c.gz", "u://c", 12, now=1_000_000_000)), "new")
        self.assertEqual(self.calls, ["u://c"])

    def test_failed_refresh_keeps_old_copy(self):
        def boom(url, path):
            with open(path, "w") as f:
                f.write("partial")
            raise OSError("offline")
        fr.urllib.request.urlretrieve = boom
        self.put("c.gz", 30)
        import contextlib, io
        with contextlib.redirect_stderr(io.StringIO()):
            p = fr.cached("c.gz", "u://c", 12, now=1_000_000_000)
        self.assertEqual(self.body(p), "old")
        self.assertFalse(os.path.exists(p + ".part"))
        with self.assertRaises(OSError):
            fr.cached("none.gz", "u://n", 12)

    def test_only_current_season_gets_a_max_age(self):
        src = fr.pbp_sources(2026)
        self.assertEqual(len(src), 2026 - 2009 + 1)
        self.assertEqual(src[-1][0], "play_by_play_2026.csv.gz")
        self.assertEqual(src[-1][2], 12)
        self.assertTrue(all(s[2] is None for s in src[:-1]))
        self.assertIsNone(fr.pbp_sources(2026, None)[-1][2])  # --no-refresh


NOTES = {"season": 2026, "week": 11, "checked": "2026-11-20", "games": {"2026_11_KC_MIA": [
    {"team": "MIA", "type": "qb", "text": "Backup Guy will start; Mia Mi has a sprained ankle.",
     "source_name": "Team site", "source_url": "https://example.com/mia-qb"},
    {"team": "KC", "type": "injury", "text": "WR questionable.", "source_name": "Beat writer",
     "source_url": "https://example.com/kc"},
    {"team": "KC", "type": "news", "text": "No source here.", "source_name": "Rumor"},
    {"team": "KC", "type": "qb", "text": "Empty url.", "source_name": "Blank", "source_url": ""},
    {"team": "KC", "type": "qb", "text": "Not guaranteed to play.", "source_name": "Site",
     "source_url": "https://example.com/x"}]}}


class ResearchNotes(unittest.TestCase):  # fix D
    @classmethod
    def setUpClass(cls):
        import tempfile
        cls.inp = sample_inputs()
        cls.tmp = tempfile.TemporaryDirectory()
        cls.path = os.path.join(cls.tmp.name, "notes.json")
        with open(cls.path, "w") as f:
            json.dump(NOTES, f)

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def test_load_drops_notes_without_source(self):
        import contextlib, io
        with contextlib.redirect_stderr(io.StringIO()):
            status, notes = fr.load_notes(2026, 11, self.path)
        self.assertTrue(status["available"])
        self.assertEqual(status["dropped_without_source"], 2)
        self.assertEqual(status["dropped_banned_words"], ["2026_11_KC_MIA KC qb"])  # whole file stays writable
        self.assertEqual([n["source_name"] for n in notes["2026_11_KC_MIA"]], ["Team site", "Beat writer"])
        self.assertFalse(fr.load_notes(2026, 12, self.path)[0]["available"])  # wrong week: skipped
        self.assertFalse(fr.load_notes(2026, 11, self.path + ".missing")[0]["available"])

    def test_notes_attached_text_only_and_qb_source_shown(self):
        import contextlib, io
        with contextlib.redirect_stderr(io.StringIO()):
            notes = fr.load_notes(2026, 11, self.path)[1]["2026_11_KC_MIA"]
        row = upcoming("MIA", "KC", home_qb_id="00-MIA2", home_qb_name="Backup Guy")
        with_n, without = fr.read_row(row, self.inp, None, notes), fr.read_row(row, self.inp)
        self.assertEqual(with_n["_read"], without["_read"])  # no votes
        self.assertEqual(with_n["picks"], without["picks"])
        self.assertEqual(len(with_n["notes"]), 2)
        self.assertEqual(without["notes"], [])
        q = [f for f in with_n["factors"] if f["key"] == "qb_change"][0]
        self.assertTrue(q["sentence"].endswith("QB news (see notes): Team site."))
        self.assertEqual(q["sources"], [dict(team="MIA", source_name="Team site", source_url="https://example.com/mia-qb")])
        for f in with_n["factors"]:
            self.assertNotIn("http", f["sentence"])
        q0 = [f for f in without["factors"] if f["key"] == "qb_change"][0]
        self.assertNotIn("QB news", q0["sentence"])
        self.assertNotIn("sources", q0)


class QbListedAndConflicts(unittest.TestCase):  # Reviewer round 1: items 1 and 2
    @classmethod
    def setUpClass(cls):
        cls.inp = sample_inputs()

    def qb(self, g):
        return [f for f in g["factors"] if f["key"] == "qb_change"][0]["sentence"]

    def test_no_lean_sentence_says_list_with_caveat(self):
        s = self.qb(fr.read_row(upcoming("MIA", "KC"), self.inp))
        self.assertTrue(s.startswith("Both teams list their usual QB: Mia Mi for the Dolphins, Kay Cee for the Chiefs."))
        self.assertIn(fr.QB_CAVEAT, s)
        self.assertNotIn("start their usual", s)
        lean = self.qb(fr.read_row(upcoming("MIA", "KC", home_qb_id="00-MIA2", home_qb_name="Backup Guy"), self.inp))
        self.assertIn(fr.QB_CAVEAT, lean)

    def test_conflicting_qb_note_gives_warning_and_same_votes(self):
        note = dict(team="KC", type="qb", text="Kay Cee is in the concussion protocol.", source_name="Site",
                    source_url="https://example.com/kc", conflicts_with_listed_qb=True)
        other = dict(note, team="MIA", text="Mia Mi starts.", conflicts_with_listed_qb=False)
        row = upcoming("MIA", "KC")
        warned, plain = fr.read_row(row, self.inp, None, [note, other]), fr.read_row(row, self.inp)
        self.assertEqual(warned["qb_warning"], "Sourced news says Kay Cee may not start; this read still uses the "
                                               "listed QB (frozen rules), so treat it with extra caution.")
        self.assertEqual(warned["_read"], plain["_read"])
        self.assertEqual(warned["picks"], plain["picks"])
        self.assertIsNone(plain["qb_warning"])
        self.assertIsNone(fr.read_row(row, self.inp, None, [other])["qb_warning"])
        injury = dict(note, type="injury")  # only qb notes can raise the warning
        self.assertIsNone(fr.read_row(row, self.inp, None, [injury])["qb_warning"])
        both = fr.read_row(row, self.inp, None, [note, dict(other, conflicts_with_listed_qb=True)])
        self.assertIn("Mia Mi and Kay Cee may not start", both["qb_warning"])

    def test_flag_survives_loading(self):
        import tempfile
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "n.json")
            with open(p, "w") as f:
                json.dump({"season": 2026, "week": 11, "games": {"g": [
                    {"team": "KC", "type": "qb", "text": "t", "source_name": "s", "source_url": "https://e.com",
                     "conflicts_with_listed_qb": True},
                    {"team": "KC", "type": "qb", "text": "t", "source_name": "s", "source_url": "https://e.com",
                     "conflicts_with_listed_qb": "yes"}]}}, f)
            n = fr.load_notes(2026, 11, p)[1]["g"]
        self.assertEqual([x["conflicts_with_listed_qb"] for x in n], [True, False])  # only a real true counts


class BannedWordsExceptRealQbNames(unittest.TestCase):  # W2l
    """One rule: promise words are banned, except inside an exact QB full name from nflverse games.csv."""
    @classmethod
    def setUpClass(cls):
        g = pd.read_csv(os.path.join(ROOT, "data", "nflverse", "games.csv"), usecols=["home_qb_name", "away_qb_name"])
        cls.names = set(g.home_qb_name.dropna()) | set(g.away_qb_name.dropna())

    def test_real_name_passes_promise_words_fail(self):
        self.assertIn("Drew Lock", self.names)
        self.assertNotIn("Bob Lock", self.names)
        self.assertIsNone(fr.banned_in("Drew Lock starts", self.names))
        self.assertIsNone(fr.banned_in("Drew Lock's first start", self.names))
        for bad in ("Lock it in", "a lock", "LOCKS of the week", "Drew Lock is a lock", "Bob Lock starts",
                    "Drew Locks of the week", "drew lock starts", "Lock of the week"):
            self.assertIsNotNone(fr.banned_in(bad, self.names), bad)

    def test_notes_guard_keeps_a_real_name_drops_a_promise(self):
        import contextlib, io, tempfile
        note = lambda text: {"team": "SEA", "type": "qb", "text": text, "source_name": "Team site",
                             "source_url": "https://example.com/sea"}
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "n.json")
            with open(p, "w") as f:
                json.dump({"season": 2026, "week": 13, "games": {"g": [
                    note("Drew Lock starts."), note("Drew Lock is a lock."), note("Bob Lock starts.")]}}, f)
            with contextlib.redirect_stderr(io.StringIO()):
                status, notes = fr.load_notes(2026, 13, p, qb_names=self.names)
                no_names = fr.load_notes(2026, 13, p)[0]
        self.assertEqual([n["text"] for n in notes["g"]], ["Drew Lock starts."])
        self.assertEqual(len(status["dropped_banned_words"]), 2)
        self.assertEqual(len(no_names["dropped_banned_words"]), 3)  # without the names list, nothing is exempt


class DatesAndWording(unittest.TestCase):  # fixes E and F
    @classmethod
    def setUpClass(cls):
        cls.inp = sample_inputs()

    def test_iso_day(self):
        self.assertEqual(fr.iso_day(pd.Timestamp("2026-12-06")), "2026-12-06")
        self.assertEqual(fr.iso_day("2026-12-06"), "2026-12-06")
        with self.assertRaises(AssertionError):
            fr.iso_day("2026-12-06 00:00:00")

    def test_timestamp_gameday_reads_same_as_text(self):
        a = fr.read_row(upcoming("MIA", "KC"), self.inp)
        b = fr.read_row(upcoming("MIA", "KC", gameday=pd.Timestamp("2026-11-22")), self.inp)
        self.assertEqual(a["_read"], b["_read"])

    def test_usual_starter_tie_worded_as_split(self):
        self.assertEqual(fr.usual_words(["a", "a", "a", "b"], "a"), "who started 3 of their last 4 games")
        t = fr.usual_words(["a", "b", "a", "b"], "b")
        self.assertIn("2 of their last 4", t)
        self.assertIn("split", t)
        self.assertNotIn("most", t)

    def test_turnover_even_and_two_decimals(self):
        self.assertEqual(fr.sg_even(0.0), "even")
        self.assertEqual(fr.sg_even(-0.004), "even")
        self.assertEqual(fr.sg_even(0.5), "+0.50")
        f = dict(key="turnovers", lean=0, value=0.1, inputs=dict(home_margin=0.0, away_margin=-0.125))
        s = fr.factor_sentence(f, "MIA", "KC", "x", "y", {}, {})
        self.assertEqual(s, "Turnover margin per game, last 8: Dolphins even, Chiefs −0.13. Too close to call (needs 0.5).")
        self.assertNotIn("0.0,", s)
        w = fr.win_line(dict(key="turnovers", value=0.6, inputs=dict(home_margin=0.0, away_margin=-0.625)),
                        "MIA", "MIA", "KC", "x", "y")
        self.assertIn("turnover edge (even over their last 8, vs −0.63 for the Chiefs)", w)


CACHE_OK = all(os.path.exists(os.path.join(fr.CACHE, f"play_by_play_{y}.csv.gz")) for y in range(2009, 2027))
RESULTS = os.path.join(ROOT, "backtests", "w2_results.json")


@unittest.skipUnless(CACHE_OK and os.path.exists(RESULTS), "needs pbp cache 2009-2026 and backtests/w2_results.json")
class LiveEqualsBacktest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.inp = fr.load_inputs(2026)
        with open(RESULTS) as f:
            res = json.load(f)
        t = {x["test_name"]: x["bets"] for x in res["tests"]}
        cls.side = {b["game_id"]: b for b in t["Spread: Strong+Lean"] if b["season"] == 2026}
        cls.total = {b["game_id"]: b for b in t["Total: Strong+Lean"] if b["season"] == 2026}

    def rows(self, ids):
        g = self.inp["games"]
        return [r for r in g[g.game_id.isin(ids)].to_dict("records")]

    def test_side_net_matches_backtest_on_20_plus_games(self):
        ids = sorted(self.side)[:30]
        self.assertGreaterEqual(len(ids), 20)
        for row in self.rows(ids):
            b, rd = self.side[row["game_id"]], fr.read_row(row, self.inp)["_read"]
            self.assertEqual(rd["side_net"], b["net"], row["game_id"])
            self.assertEqual(rd["side_pick"], b["side"], row["game_id"])

    def test_total_net_matches_backtest_on_20_plus_games(self):
        ids = sorted(self.total)[:30]
        self.assertGreaterEqual(len(ids), 20)
        for row in self.rows(ids):
            b, rd = self.total[row["game_id"]], fr.read_row(row, self.inp)["_read"]
            self.assertEqual(rd["total_net"], b["net"], row["game_id"])
            self.assertEqual(rd["total_pick"], b["side"], row["game_id"])

    def test_every_lean_matches_backtest_call_on_25_games(self):
        """Same call the backtest makes: ff.read_game(itertuples row._asdict(), ...) with ranks per gameday."""
        g = self.inp["games"]
        done = g[(g.season == 2026) & (g.game_type == "REG") & (g.location == "Home") & g.result.notna()]
        sample = done.iloc[:: max(1, len(done) // 25)].head(25)
        self.assertGreaterEqual(len(sample), 20)
        for r in sample.itertuples(index=False):
            ref = ff.read_game(r._asdict(), self.inp["hist"], self.inp["baselines"][2026], self.inp["stadiums"],
                               ranks=ff.defense_ranks(self.inp["hist"], r.gameday))
            live = fr.read_row(r._asdict(), self.inp)["_read"]
            self.assertEqual(live["leans"], {f["key"]: f["lean"] for f in ref["factors"]}, r.game_id)
            self.assertEqual((live["side_net"], live["total_net"]), (ref["side_net"], ref["total_net"]))


if __name__ == "__main__":
    unittest.main()
