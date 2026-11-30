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
