"""Tests for scripts/paper_log.py (W2c). Run: python3 -m unittest scripts/test_paper_log.py

Made-up fixtures only (a tiny football read + games.csv in a temp folder), no network, zero EndzoneAPI calls.
Checks: before-kickoff rule, append-only (re-run is a no-op, existing entries unchanged), line conventions,
grading (won/lost/push, payout from the backtest's frozen function), CLV, and the Practice record numbers.
"""
import csv, datetime, json, os, shutil, sys, tempfile, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import paper_log as pl  # noqa: E402

UTC = datetime.timezone.utc
NOW = datetime.datetime(2026, 11, 30, 12, 0, tzinfo=UTC)


def pick(p, s, net, price=None, line=None):
    return dict(label="Practice", pick=p, strength=s, net=net, price=price, line=line)


def game(gid, home, away, kickoff, side, total, ml, sp, sp_odds, tl, ou, qb_warning=None):
    return dict(id=gid, season=2026, week=13, kickoff_utc=kickoff, home=home, away=away, qb_warning=qb_warning,
                picks=dict(who_wins=pick(*side), spread=pick(*side), total=pick(*total)),
                market=dict(moneyline=ml, spread=dict(home_line=sp, odds=sp_odds),
                            total=dict(line=tl, over_odds=ou[0], under_odds=ou[1])))


READ = dict(version="w2-v1", season=2026, week=13, games=[
    # away KC favored by 1.5 (nflverse spread_line -1.5); Lean KC, Lean Under
    game("2026_13_KC_LA", "LA", "KC", "2026-12-04T01:15:00Z", ("KC", "Lean", -2), ("Under", "Lean", -2),
         {"LA": 101.0, "KC": -119.0}, -1.5, {"LA": -112.0, "KC": -107.0}, 43.5, (-106.0, -113.0)),
    # home DEN favored by 7; Strong DEN, No pick total; QB warning
    game("2026_13_MIA_DEN", "DEN", "MIA", "2026-12-06T21:05:00Z", ("DEN", "Strong", 5), (None, "No pick", 0),
         {"DEN": -300.0, "MIA": 250.0}, 7.0, {"DEN": None, "MIA": -110.0}, 40.0, (-110.0, -110.0),
         qb_warning="Sourced news says X may not start."),
    # already kicked off before NOW -> refused
    game("2026_13_BUF_NE", "NE", "BUF", "2026-11-30T12:00:00Z", ("BUF", "Strong", -4), ("Over", "Lean", 2),
         {"NE": 200.0, "BUF": -240.0}, -6.0, {"NE": -110.0, "BUF": -110.0}, 44.0, (-110.0, -110.0)),
])

COLS = ["game_id", "home_team", "away_team", "home_score", "away_score", "home_moneyline", "away_moneyline",
        "spread_line", "home_spread_odds", "away_spread_odds", "total_line", "over_odds", "under_odds"]


class Base(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        self.read = os.path.join(self.d, "read.json")
        self.picks = os.path.join(self.d, "paper", "football-picks.json")
        self.grades = os.path.join(self.d, "paper", "football-grades.json")
        self.record = os.path.join(self.d, "paper", "football-record.json")
        self.games = os.path.join(self.d, "games.csv")
        with open(self.read, "w") as f:
            json.dump(READ, f)

    def tearDown(self):
        shutil.rmtree(self.d)

    def log(self, now=NOW):
        return pl.log_week(2026, 13, read_path=self.read, picks_path=self.picks, now=now, games_path=self.games)

    def text(self, path):
        with open(path) as f:
            return f.read()

    def entries(self):
        with open(self.picks) as f:
            return json.load(f)["entries"]

    def write_games(self, rows):
        with open(self.games, "w", newline="") as f:
            w = csv.DictWriter(f, COLS)
            w.writeheader()
            for r in rows:
                w.writerow({k: r.get(k, "") for k in COLS})


class TestLog(Base):
    def test_logs_before_kickoff_and_refuses_after(self):
        r = self.log()
        self.assertEqual(r["refused"], ["2026_13_BUF_NE"])
        es = self.entries()
        self.assertEqual(len(es), 6)  # 2 games x 3 markets (No pick included)
        self.assertFalse(any(e["game_id"] == "2026_13_BUF_NE" for e in es))
        for e in es:
            self.assertLess(pl.parse(e["logged_at"]), pl.parse(e["kickoff"]))
            self.assertEqual(e["version"], "w2-v1")
            self.assertEqual(e["label"], "Practice")

    def test_kickoff_equal_to_now_is_refused(self):
        r = self.log(now=datetime.datetime(2026, 12, 4, 1, 15, tzinfo=UTC))
        self.assertIn("2026_13_KC_LA", r["refused"])
        self.assertFalse(any(e["game_id"] == "2026_13_KC_LA" for e in r["added"]))

    def test_fields_and_line_conventions(self):
        self.log()
        e = {(x["game_id"], x["market"]): x for x in self.entries()}
        ml = e[("2026_13_KC_LA", "who_wins")]
        self.assertEqual((ml["side"], ml["line"], ml["price"], ml["strength"]), ("KC", None, -119.0, "Lean"))
        sp = e[("2026_13_KC_LA", "spread")]
        self.assertEqual((sp["side"], sp["line"], sp["price"]), ("KC", -1.5, -107.0))  # KC -1.5
        tot = e[("2026_13_KC_LA", "total")]
        self.assertEqual((tot["side"], tot["line"], tot["price"]), ("Under", 43.5, -113.0))
        den = e[("2026_13_MIA_DEN", "spread")]
        self.assertEqual((den["side"], den["line"], den["price"]), ("DEN", -7.0, -110.0))  # missing price -> -110
        self.assertIn("price_note", den)
        self.assertEqual(den["qb_warning"], "Sourced news says X may not start.")
        nop = e[("2026_13_MIA_DEN", "total")]
        self.assertEqual((nop["strength"], nop["side"], nop["line"], nop["price"]), ("No pick", None, None, None))
        self.assertEqual(ml["logged_at"], "2026-11-30T12:00:00Z")
        self.assertEqual(ml["kickoff"], "2026-12-04T01:15:00Z")

    def test_rerun_is_noop_and_never_edits(self):
        self.log()
        before = self.text(self.picks)
        r = self.log(now=NOW + datetime.timedelta(hours=5))
        self.assertEqual(r["added"], [])
        self.assertEqual(len(r["noop"]), 6)
        self.assertEqual(self.text(self.picks), before)

    def test_changed_read_does_not_change_logged_entry(self):
        self.log()
        before = self.entries()
        changed = json.loads(json.dumps(READ))
        changed["games"][0]["market"]["moneyline"]["KC"] = -150.0
        with open(self.read, "w") as f:
            json.dump(changed, f)
        self.log(now=NOW + datetime.timedelta(days=1))
        self.assertEqual(self.entries(), before)

    def test_wrong_version_refused(self):
        bad = dict(READ, version="w2-v2")
        with open(self.read, "w") as f:
            json.dump(bad, f)
        with self.assertRaises(SystemExit):
            self.log()


class TestGradeAndRecord(Base):
    def run_all(self, rows):
        self.log()  # second call is a no-op if already logged
        self.write_games(rows)
        new = pl.grade_all(self.picks, self.grades, self.games, now=NOW)
        rec = pl.build_record(self.picks, self.grades, self.record, now=NOW)
        return new, rec

    def test_grades_and_record(self):
        # KC wins 24-20 (by 4: covers -1.5), 44 points: Under 43.5 loses. DEN wins 27-20 (by 7: push on -7).
        # Closing lines moved: KC closed -3 (we got 1.5 points better), total closed 43.5 (same line, price -120).
        rows = [dict(game_id="2026_13_KC_LA", home_team="LA", away_team="KC", home_score=20, away_score=24,
                     home_moneyline=120, away_moneyline=-140, spread_line=-3, home_spread_odds=-110,
                     away_spread_odds=-110, total_line=43.5, over_odds=-100, under_odds=-120),
                dict(game_id="2026_13_MIA_DEN", home_team="DEN", away_team="MIA", home_score=27, away_score=20,
                     home_moneyline=-300, away_moneyline=250, spread_line=7, home_spread_odds=-110,
                     away_spread_odds=-110, total_line="", over_odds="", under_odds="")]
        self.log()
        before = self.text(self.picks)
        new, rec = self.run_all(rows)
        self.assertEqual(self.text(self.picks), before)  # grading never touches the log
        g = {(x["game_id"], x["market"]): x for x in new}
        self.assertEqual(len(new), 5)  # No-pick total is not graded
        ml = g[("2026_13_KC_LA", "who_wins")]
        self.assertEqual((ml["result"], ml["profit"]), ("won", round(100 * 100 / 119, 2)))
        self.assertEqual(ml["clv"]["price_pp"], round(100 * (pl.implied(-140) - pl.implied(-119)), 2))
        sp = g[("2026_13_KC_LA", "spread")]
        self.assertEqual((sp["result"], sp["profit"]), ("won", round(100 * 100 / 107, 2)))
        self.assertEqual((sp["clv"]["closing_line"], sp["clv"]["points"]), (-3.0, 1.5))
        tot = g[("2026_13_KC_LA", "total")]
        self.assertEqual((tot["result"], tot["profit"]), ("lost", -100.0))
        self.assertEqual(tot["clv"]["points"], 0.0)
        self.assertEqual(tot["clv"]["price_pp"], round(100 * (pl.implied(-120) - pl.implied(-113)), 2))
        den = g[("2026_13_MIA_DEN", "spread")]
        self.assertEqual((den["result"], den["profit"], den["strength"]), ("push", 0.0, "Strong"))
        self.assertEqual(g[("2026_13_MIA_DEN", "who_wins")]["profit"], round(100 * 100 / 300, 2))

        self.assertEqual(rec["label"], "Practice")
        self.assertEqual(rec["total"]["record"], "3-1-1")
        self.assertEqual(rec["total"]["win_pct"], 75.0)
        exp = round(100 * 100 / 119 + 100 * 100 / 107 - 100 + 100 * 100 / 300, 2)
        self.assertAlmostEqual(rec["total"]["profit_per_100"], exp, places=1)
        self.assertEqual(rec["strong"]["record"], "1-0-1")
        self.assertEqual(rec["by_market"]["spread"]["record"], "1-0-1")
        self.assertEqual(rec["by_market"]["total"]["record"], "0-1-0")
        self.assertEqual(rec["by_market"]["total"]["no_pick"], 1)
        self.assertEqual(rec["no_pick"], 1)
        self.assertEqual(rec["waiting"], 0)
        self.assertEqual(rec["clv"]["beat_close_points"], 1)

        # grading again adds nothing and leaves earlier grades alone
        before_g = self.text(self.grades)
        self.assertEqual(pl.grade_all(self.picks, self.grades, self.games), [])
        self.assertEqual(self.text(self.grades), before_g)

    def test_no_final_yet_waits_and_clv_na(self):
        rows = [dict(game_id="2026_13_KC_LA", home_team="LA", away_team="KC", home_score=20, away_score=17)]
        new, rec = self.run_all(rows)
        self.assertEqual(len(new), 3)  # only KC_LA has a final
        self.assertTrue(all(x["clv"] == "n/a" for x in new))  # no closing line in the file
        self.assertEqual(rec["waiting"], 2)
        self.assertEqual(rec["total"]["record"], "1-2-0")  # LA won: KC ML and spread lost; 37 pts: Under won

    def test_empty_record_is_zero(self):
        self.log()
        self.write_games([])
        pl.grade_all(self.picks, self.grades, self.games, now=NOW)
        rec = pl.build_record(self.picks, self.grades, self.record, now=NOW)
        self.assertEqual(rec["total"]["record"], "0-0-0")
        self.assertIsNone(rec["total"]["win_pct"])
        self.assertEqual(rec["logged"], 5)

    def test_payout_is_the_backtests(self):
        import w2_football_read as bt
        self.assertIs(pl.payout, bt.payout)


class TestNoTimeZone(Base):
    """W2g: a clock or kickoff without a time zone is refused with a clear error, and nothing is written."""

    def test_naive_logging_time_refused(self):
        with self.assertRaisesRegex(ValueError, "no time zone"):
            self.log(now=datetime.datetime(2026, 11, 30, 12, 0))
        self.assertFalse(os.path.exists(self.picks))

    def test_naive_kickoff_refused_before_any_write(self):
        bad = json.loads(json.dumps(READ))
        bad["games"][1]["kickoff_utc"] = "2026-12-06T21:05:00"  # no Z
        with open(self.read, "w") as f:
            json.dump(bad, f)
        with self.assertRaisesRegex(ValueError, "not UTC"):
            self.log()
        self.assertFalse(os.path.exists(self.picks))

    def test_offset_or_date_only_kickoff_refused(self):
        for s in ("2026-12-06T21:05:00+00:00", "2026-12-06", "", None):
            with self.assertRaises(ValueError, msg=repr(s)):
                pl.parse(s)

    def test_naive_grade_and_record_time_refused(self):
        self.log()
        self.write_games([])
        before = self.text(self.picks)
        with self.assertRaisesRegex(ValueError, "no time zone"):
            pl.build_record(self.picks, self.grades, self.record, now=datetime.datetime(2026, 12, 8))
        self.assertFalse(os.path.exists(self.record))
        self.write_games([dict(game_id="2026_13_KC_LA", home_team="LA", away_team="KC", home_score=20, away_score=17)])
        with self.assertRaisesRegex(ValueError, "no time zone"):
            pl.grade_all(self.picks, self.grades, self.games, now=datetime.datetime(2026, 12, 8))
        self.assertFalse(os.path.exists(self.grades))
        self.assertEqual(self.text(self.picks), before)

    def test_naive_grade_time_refused_even_with_nothing_to_grade(self):
        self.log()
        self.write_games([])  # no finals yet
        with self.assertRaisesRegex(ValueError, "no time zone"):
            pl.grade_all(self.picks, self.grades, self.games, now=datetime.datetime(2026, 12, 8))
        self.assertFalse(os.path.exists(self.grades))

    def test_other_time_zone_is_converted_to_utc(self):
        pt = datetime.timezone(datetime.timedelta(hours=-8))
        self.log(now=datetime.datetime(2026, 11, 30, 4, 0, tzinfo=pt))  # = 12:00 UTC
        self.assertEqual(self.entries()[0]["logged_at"], "2026-11-30T12:00:00Z")


class TestRuns(Base):
    """W2g: each logging run records where its lines came from, outside the entries."""

    def runs(self):
        with open(self.picks) as f:
            return json.load(f).get("runs")

    def test_run_records_line_source(self):
        self.write_games([dict(game_id="x")])
        self.log()
        runs = self.runs()
        self.assertEqual(len(runs), 1)
        r = runs[0]
        self.assertEqual((r["logged_at"], r["entries_added"], r["season"], r["week"], r["version"]),
                         ("2026-11-30T12:00:00Z", 6, 2026, 13, "w2-v1"))
        self.assertIn("games.csv", r["line_source"])
        import hashlib
        data = open(self.games, "rb").read()
        self.assertEqual(r["games_csv_sha256"], hashlib.sha256(data).hexdigest())
        self.assertEqual(r["games_csv_git_blob"], hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest())
        self.assertEqual(r["read_sha256"], hashlib.sha256(open(self.read, "rb").read()).hexdigest())
        self.assertIsNone(r["games_csv_fetched_utc"])  # no fetch_log.json -> not recorded (never the file's mtime)
        self.assertIn("not recorded", r["note"])
        self.assertTrue(all("line_source" not in e and "games_csv_sha256" not in e for e in self.entries()))

    def write_fetch_log(self, sha, when="2026-12-01T10:46:30Z", name="games.csv"):
        with open(os.path.join(self.d, "fetch_log.json"), "w") as f:
            json.dump(dict(files=[dict(file=name, fetched_utc=when, sha256=sha)]), f)

    def games_sha(self):
        import hashlib
        return hashlib.sha256(open(self.games, "rb").read()).hexdigest()

    def test_fetch_time_copied_when_logged_sha_matches(self):
        self.write_games([dict(game_id="x")])
        self.write_fetch_log(self.games_sha())
        self.log()
        r = self.runs()[0]
        self.assertEqual(r["games_csv_fetched_utc"], "2026-12-01T10:46:30Z")
        self.assertNotIn("not recorded", r["note"])

    def test_by_hand_caveat_in_fetch_log_is_copied_to_run_note(self):
        """W2k: a fetch-log entry entered by hand says so in its note; the run note must carry that caveat."""
        self.write_games([dict(game_id="x")])
        caveat = "Seeded by hand (W2g): the author time of commit 130d69e, not a real download time."
        with open(os.path.join(self.d, "fetch_log.json"), "w") as f:
            json.dump(dict(files=[dict(file="games.csv", fetched_utc="2026-12-01T10:46:30Z",
                                       sha256=self.games_sha(), note=caveat)]), f)
        self.log()
        r = self.runs()[0]
        self.assertEqual(r["games_csv_fetched_utc"], "2026-12-01T10:46:30Z")
        self.assertIn(caveat, r["note"])
        self.assertIn("by hand", r["note"])
        # a normal fetch_nflverse.py entry has no note -> no caveat text
        self.write_fetch_log(self.games_sha())
        self.assertNotIn("Caveat", pl.line_source(self.read, self.games, "2026-11-30T12:00:00Z")["note"])
        # a note on a non-matching entry is never copied (and the time stays "not recorded")
        with open(os.path.join(self.d, "fetch_log.json"), "w") as f:
            json.dump(dict(files=[dict(file="games.csv", fetched_utc="2026-12-01T10:46:30Z",
                                       sha256="0" * 64, note=caveat)]), f)
        r = pl.line_source(self.read, self.games, "2026-11-30T12:00:00Z")
        self.assertNotIn(caveat, r["note"])
        self.assertIn("not recorded", r["note"])

    def test_fetch_time_not_recorded_when_sha_differs_or_log_missing_or_bad(self):
        self.write_games([dict(game_id="x")])
        cases = [("different file", lambda: self.write_fetch_log("0" * 64)),
                 ("other file name", lambda: self.write_fetch_log(self.games_sha(), name="injuries_2026.csv")),
                 ("time without Z", lambda: self.write_fetch_log(self.games_sha(), when="2026-12-01T10:46:30")),
                 ("broken json", lambda: open(os.path.join(self.d, "fetch_log.json"), "w").write("{")),
                 ("no log", lambda: os.remove(os.path.join(self.d, "fetch_log.json")))]
        for what, setup in cases:
            with self.subTest(what):
                setup()
                r = pl.line_source(self.read, self.games, "2026-11-30T12:00:00Z")
                self.assertIsNone(r["games_csv_fetched_utc"])
                self.assertIn("not recorded", r["note"])

    def test_existing_runs_unchanged_when_new_run_appended(self):
        self.write_games([dict(game_id="x")])
        self.log()
        first = self.text(self.picks)
        first_run = first[first.index(' "runs": [\n'):].rsplit("\n ]", 1)[0]
        self.write_fetch_log(self.games_sha())
        with open(self.read) as f:
            read = json.load(f)
        read["games"][0]["id"] = "2026_13_KC_LA2"  # one new game -> a second run
        with open(self.read, "w") as f:
            json.dump(read, f)
        self.log(now=NOW + datetime.timedelta(hours=1))
        self.assertIn(first_run, self.text(self.picks))
        runs = self.runs()
        self.assertEqual(len(runs), 2)
        self.assertIsNone(runs[0]["games_csv_fetched_utc"])
        self.assertEqual(runs[1]["games_csv_fetched_utc"], "2026-12-01T10:46:30Z")

    def test_missing_games_csv_is_recorded_as_none(self):
        self.log()
        r = self.runs()[0]
        self.assertIsNone(r["games_csv_sha256"])
        self.assertIsNone(r["games_csv_fetched_utc"])

    def test_noop_run_adds_no_run_record(self):
        self.log()
        before = self.text(self.picks)
        self.log(now=NOW + datetime.timedelta(hours=1))
        self.assertEqual(self.text(self.picks), before)
        self.assertEqual(len(self.runs()), 1)

    def test_runs_added_to_old_file_leave_entries_byte_identical(self):
        # a log written before W2g (no "runs") keeps every existing entry's exact text when a new run is appended
        self.log()
        with open(self.picks) as f:
            book = json.load(f)
        del book["runs"]
        book["entries"] = [e for e in book["entries"] if e["game_id"] == "2026_13_KC_LA"]
        pl.save(self.picks, book)
        old_text = self.text(self.picks)
        old_entries_text = old_text[:old_text.index(' ],\n "label"')]
        self.log(now=NOW + datetime.timedelta(hours=1))
        new_text = self.text(self.picks)
        self.assertTrue(new_text.startswith(old_entries_text[:-1]))  # same bytes up to the last old entry
        es = self.entries()
        self.assertEqual(es[:3], book["entries"])
        self.assertEqual(len(es), 6)
        self.assertEqual([r["entries_added"] for r in self.runs()], [3])


class TestClvSummary(unittest.TestCase):
    """W2g: average CLV counts unchanged lines as 0 (never drops them) and says how many lines moved."""

    @staticmethod
    def g(points=None, price_pp=None, na=False):
        return dict(clv="n/a" if na else dict(points=points, price_pp=price_pp))

    def test_unchanged_lines_count_as_zero_in_average(self):
        gs = [self.g(1.5), self.g(-0.5), self.g(0.0, 2.0), self.g(0.0), self.g(None, -1.0), self.g(na=True)]
        s = pl.clv_summary(gs)
        self.assertEqual(s["avg_points"], round((1.5 - 0.5 + 0 + 0) / 4, 2))  # 4 bets, not 2
        self.assertEqual((s["points_measured"], s["line_moved"], s["line_unchanged"]), (4, 2, 2))
        self.assertEqual((s["beat_close_points"], s["worse_than_close_points"]), (1, 1))
        self.assertEqual((s["measured"], s["not_measurable"]), (5, 1))
        self.assertEqual((s["price_measured"], s["avg_price_pp"]), (2, 0.5))

    def test_no_moves(self):
        s = pl.clv_summary([self.g(0.0), self.g(0.0)])
        self.assertEqual((s["avg_points"], s["line_moved"], s["line_unchanged"]), (0.0, 0, 2))

    def test_empty(self):
        s = pl.clv_summary([])
        self.assertEqual((s["avg_points"], s["line_moved"], s["avg_price_pp"]), (None, 0, None))

    def test_unchanged_line_without_closing_price_is_points(self):
        e = dict(side="Under", market="total", home="LA", line=43.5, price=-110.0)
        c = pl.clv(e, dict(total_line="43.5", over_odds="", under_odds=""))
        self.assertEqual((c["points"], c["price_pp"], c["method"]), (0.0, None, "points vs closing line"))


if __name__ == "__main__":
    unittest.main()
