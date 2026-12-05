"""Tests for scripts/fetch_nflverse.py's fetch log. Downloads are faked (no network), zero EndzoneAPI calls."""
import datetime, hashlib, io, json, os, shutil, sys, tempfile, unittest, urllib.error

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import fetch_nflverse as fn  # noqa: E402

UTC = datetime.timezone.utc


class TestFetchLog(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        self.urls = []

    def tearDown(self):
        shutil.rmtree(self.d)

    def fake_download(self, content, missing=()):
        def download(url, path):
            self.urls.append(url)
            name = os.path.basename(path)
            if name in missing:
                raise urllib.error.HTTPError(url, 404, "Not Found", {}, io.BytesIO())
            with open(path, "wb") as f:
                f.write(content + name.encode())
        return download

    def log(self):
        with open(os.path.join(self.d, "fetch_log.json")) as f:
            return {e["file"]: e for e in json.load(f)["files"]}

    def sha(self, name):
        return hashlib.sha256(open(os.path.join(self.d, name), "rb").read()).hexdigest()

    def test_writes_time_and_sha_for_each_downloaded_file(self):
        t = datetime.datetime(2026, 12, 1, 2, 46, 30, tzinfo=datetime.timezone(datetime.timedelta(hours=-8)))
        fn.fetch("2026", self.d, download=self.fake_download(b"v1 "), clock=lambda: t)
        log = self.log()
        self.assertEqual(sorted(log), ["games.csv", "injuries_2026.csv", "stats_player_week_2026.csv.gz"])
        for name, e in log.items():
            self.assertEqual(e["fetched_utc"], "2026-12-01T10:46:30Z")  # converted to UTC, ends in Z
            self.assertEqual(e["sha256"], self.sha(name))
        self.assertTrue(all(u.startswith(fn.BASE) for u in self.urls))

    def test_refetch_replaces_entry_and_skipped_file_keeps_old_one(self):
        t1 = datetime.datetime(2026, 12, 1, tzinfo=UTC)
        t2 = datetime.datetime(2026, 12, 8, tzinfo=UTC)
        fn.fetch("2026", self.d, download=self.fake_download(b"v1 "), clock=lambda: t1)
        fn.fetch("2026", self.d, download=self.fake_download(b"v2 ", missing={"injuries_2026.csv"}), clock=lambda: t2)
        log = self.log()
        self.assertEqual(len(log), 3)  # one entry per file, not one per fetch
        self.assertEqual(log["games.csv"]["fetched_utc"], "2026-12-08T00:00:00Z")
        self.assertEqual(log["games.csv"]["sha256"], self.sha("games.csv"))
        self.assertEqual(log["injuries_2026.csv"]["fetched_utc"], "2026-12-01T00:00:00Z")

    def test_paper_log_trusts_the_written_log(self):
        import paper_log as pl
        t = datetime.datetime(2026, 12, 8, 9, 0, tzinfo=UTC)
        fn.fetch("2026", self.d, download=self.fake_download(b"v1 "), clock=lambda: t)
        games = os.path.join(self.d, "games.csv")
        self.assertEqual(pl.logged_fetch_time(games, self.sha("games.csv")), "2026-12-08T09:00:00Z")
        with open(games, "ab") as f:
            f.write(b"edited after the fetch\n")
        self.assertIsNone(pl.logged_fetch_time(games, self.sha("games.csv")))


if __name__ == "__main__":
    unittest.main()
