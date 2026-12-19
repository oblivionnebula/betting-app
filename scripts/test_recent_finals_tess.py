"""Tess's T33 checks: run the real build on a throwaway copy with MADE-UP week 15+ scores, then ask the real Games screen
what it shows. A partly played week must keep the full week before it, and `lastweek` must never lose the old last 17.
Run: python3 -m pytest scripts/test_recent_finals_tess.py -q"""
import csv, json, os, shutil, subprocess, sys, tempfile, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = ("const g=require('./app/src/games.js'),d=require('./app/samples/app-data.json'),l=g.lastFullWeek(d),h=g.renderGames(d);"
      "console.log(JSON.stringify({week:l&&l.week,n:l?l.games.length:0,rows:(h.split('class=\"finals\"')[1]||'').split('<li>').length-1,"
      "ids:d.lastweek.map(x=>x.id),bad:/NaN|undefined/.test(h)}))")


class BuildThenShow(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp()
        cls.dir = os.path.join(cls.tmp, 'repo')
        shutil.copytree(ROOT, cls.dir, ignore=shutil.ignore_patterns('.git', 'videos', 'node_modules', '__pycache__', '.test-index-*', 'reports', 'content'))
        with open(os.path.join(cls.dir, 'scripts', 'asof_data.py'), 'a') as f:
            f.write('\n\ndef is_past(asof): return False  # test copy only: these dates count as today whenever the test runs\n')
        p = os.path.join(cls.dir, 'backtests', 'game_lines_v1_rows.json')
        rows = [r for r in json.load(open(p)) if not (r['season'] == 2026 and r['week'] >= 15)]  # made-up scores have no model rows
        json.dump(rows, open(p, 'w'))
        cls.games = os.path.join(cls.dir, 'data', 'nflverse', 'games.csv')
        cls.orig = list(csv.DictReader(open(cls.games)))

    @classmethod
    def tearDownClass(cls): shutil.rmtree(cls.tmp)

    def show(self, asof, before, missing=()):
        """Build as of `asof` with every game before `before` final, except the ids in `missing` -> what Games shows."""
        rows = [dict(r) for r in self.orig]
        for r in rows:
            if r['season'] == '2026' and r['gameday'] >= '2026-12-15':
                done = r['gameday'] < before and r['game_id'] not in missing
                r.update(away_score='10', home_score='20', result='10', total='30') if done else r.update(away_score='', home_score='', result='', total='')
        with open(self.games, 'w', newline='') as f:
            w = csv.DictWriter(f, list(rows[0])); w.writeheader(); w.writerows(rows)
        p = subprocess.run([sys.executable, 'scripts/build_app_data.py', asof], cwd=self.dir, capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stderr)
        out = json.loads(subprocess.run(['node', '-e', JS], cwd=self.dir, capture_output=True, text=True, check=True).stdout)
        old = [r['game_id'] for r in sorted((r for r in rows if r['season'] == '2026' and r['result']), key=lambda r: (r['gameday'], r['gametime']))][-17:]
        self.assertLessEqual(set(old), set(out['ids']), 'never fewer finals than the old last 17')
        self.assertFalse(out['bad'])
        self.assertEqual(out['n'], out['rows'])
        return out['week'], out['n']

    def test_week_15_day_by_day(self):
        self.assertEqual(self.show('2026-12-18', '2026-12-18'), (14, 15), 'after Thursday')
        self.assertEqual(self.show('2026-12-20', '2026-12-20'), (14, 15), 'after Saturday')
        self.assertEqual(self.show('2026-12-21', '2026-12-21'), (14, 15), 'Monday, before the last game')
        self.assertEqual(self.show('2026-12-22', '2026-12-22'), (15, 16), 'all done')

    def test_week_18(self):
        self.assertEqual(self.show('2027-01-10', '2027-01-10'), (17, 16), 'week 18 not played')
        self.assertEqual(self.show('2027-01-12', '2027-01-12'), (18, 16), 'season over')

    def test_tuesday_build_before_the_monday_score_is_published(self):
        # The Monday game is neither upcoming (its date passed) nor final (no score yet).
        self.assertEqual(self.show('2026-12-22', '2026-12-21'), (14, 15), 'week 15 is missing NE @ KC, so week 14 stays up')

    def test_one_sunday_score_missing(self):
        self.assertEqual(self.show('2026-12-22', '2026-12-22', ['2026_15_DET_MIN']), (14, 15), 'week 15 is missing DET @ MIN')


if __name__ == '__main__':
    unittest.main()
