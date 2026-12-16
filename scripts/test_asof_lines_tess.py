"""S3d (Tess): past-date rebuilds take lines, prices, listed QBs, roof and weather from the games.csv saved in git
that was known on the as-of day. Checked against an independent table of which saved copy fits each day (from the
commit times, US Eastern), the midnight-ET edge in a scratch git repo, shallow clone / no git / no git binary, and
temp-folder cleanup when the build fails early. Temp folders only; committed files are never written. No network.
Run: python3 -m pytest scripts/test_asof_lines_tess.py -q"""
import csv, io, json, os, shutil, subprocess, sys, tempfile, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
import asof_data as A

SAVED = 'data/nflverse/games.csv'
BUILD = os.path.join(ROOT, 'scripts', 'build_app_data.py')
# Which saved copy each day should use, worked out by hand from `git log` (commit time in ET; a copy with a final
# score on/after the day is out). c478a36 Nov 27 05:41 ET; e51fdc1 Nov 29 13:51 ET; 130d69e Dec 1 05:46 ET (through
# Mon Nov 30); cac115e Dec 8 01:43 ET (through Mon Dec 7, so too late AND too complete for Dec 7).
EXPECT = {'2026-11-22': None, '2026-11-26': None, '2026-11-27': 'c478a36', '2026-11-29': 'e51fdc1',
          '2026-11-30': 'e51fdc1', '2026-12-01': '130d69e', '2026-12-03': '130d69e', '2026-12-06': '130d69e',
          '2026-12-07': '130d69e', '2026-12-08': 'cac115e', '2026-12-10': 'cac115e'}
APP = {'spread': 'spread_line', 'total': 'total_line', 'awayML': 'away_moneyline', 'homeML': 'home_moneyline',
       'awaySpreadOdds': 'away_spread_odds', 'homeSpreadOdds': 'home_spread_odds', 'overOdds': 'over_odds',
       'underOdds': 'under_odds', 'awayQB': 'away_qb_name', 'homeQB': 'home_qb_name', 'roof': 'roof'}


def git(*a, cwd=ROOT, env=None):
    return subprocess.run(['git', '-C', cwd] + list(a), check=True, capture_output=True, text=True, env=env).stdout


def have_history():
    try: return git('cat-file', '-e', 'c478a36^{commit}') == ''
    except (OSError, subprocess.CalledProcessError): return False


def rows_at(sha):
    return list(csv.DictReader(io.StringIO(git('show', '%s:%s' % (sha, SAVED)), newline='')))


def app_value(k, v):
    if v in ('', None): return 'unknown' if k == 'roof' else None
    if k in ('spread', 'total'): return float(v)
    if k in ('awayQB', 'homeQB', 'roof'): return v
    return int(float(v))


def build(asof, cwd_root=ROOT, env=None):
    """Runs build_app_data.py (from cwd_root/scripts) in a scratch folder with data/ and backtests/ linked."""
    tmp = tempfile.mkdtemp()
    try:
        for d in ('data', 'backtests'): os.symlink(os.path.join(cwd_root, d), os.path.join(tmp, d))
        os.makedirs(os.path.join(tmp, 'app', 'samples'))
        p = subprocess.run([sys.executable, os.path.join(cwd_root, 'scripts', 'build_app_data.py'), asof], cwd=tmp,
                           capture_output=True, text=True, env=env)
        out = json.load(open(os.path.join(tmp, 'app', 'samples', 'app-data.json'))) if p.returncode == 0 else None
        return p, out
    finally:
        shutil.rmtree(tmp)


@unittest.skipUnless(have_history(), 'git history not available')
class WhichSavedCopy(unittest.TestCase):
    def test_each_day_uses_the_expected_saved_copy(self):
        for day, sha in EXPECT.items():
            with self.subTest(day=day):
                got = A.known_rows(day)
                if sha is None: self.assertIsNone(got)
                else: self.assertEqual(got, rows_at(sha))

    def test_built_games_show_that_copys_lines_and_latest_schedule(self):
        latest = {r['game_id']: r for r in csv.DictReader(open(os.path.join(ROOT, SAVED)))}
        for day in ('2026-11-27', '2026-12-03', '2026-12-07', '2026-12-10'):   # Fri, Thu, Mon (fallback), yesterday
            with self.subTest(day=day):
                p, out = build(day)
                self.assertEqual(p.returncode, 0, p.stderr)
                self.assertNotIn('note:', p.stdout)
                saved = {r['game_id']: r for r in rows_at(EXPECT[day])}
                checked = 0
                for g in out['upcoming']:
                    src = saved.get(g['id']) or latest[g['id']]   # games added later keep the latest values
                    for k, f in APP.items():
                        self.assertEqual(g.get(k), app_value(k, src[f]), (day, g['id'], k))
                    self.assertEqual(g['date'], latest[g['id']]['gameday'])   # schedule stays latest (documented)
                    checked += g['id'] in saved
                self.assertGreater(checked, 10, day)

    def test_dates_before_the_first_copy_print_the_note_and_keep_latest_lines(self):
        p, out = build('2026-11-26')   # Thanksgiving
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertIn('note: no saved games.csv known on 2026-11-26', p.stdout)
        latest = {r['game_id']: r for r in csv.DictReader(open(os.path.join(ROOT, SAVED)))}
        for g in out['upcoming']:
            for k, f in APP.items(): self.assertEqual(g.get(k), app_value(k, latest[g['id']][f]), (g['id'], k))


class MidnightEastern(unittest.TestCase):
    """A scratch git repo whose games.csv copies are committed around midnight US Eastern of Thu Dec 3."""

    def setUp(self):
        self.repo = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, self.repo)
        try: git('init', '-q', cwd=self.repo)
        except (OSError, subprocess.CalledProcessError): self.skipTest('git not available')
        os.makedirs(os.path.join(self.repo, 'data', 'nflverse'))

    def commit(self, when, spread, result=''):
        with open(os.path.join(self.repo, SAVED), 'w', newline='') as f:
            w = csv.DictWriter(f, fieldnames=['game_id', 'gameday', 'spread_line', 'result'])
            w.writeheader(); w.writerow(dict(game_id='g', gameday='2026-12-03', spread_line=spread, result=result))
        env = dict(os.environ, GIT_COMMITTER_DATE=when, GIT_AUTHOR_DATE=when, GIT_AUTHOR_NAME='t', GIT_AUTHOR_EMAIL='t@example.com',
                   GIT_COMMITTER_NAME='t', GIT_COMMITTER_EMAIL='t@example.com')
        git('add', '-A', cwd=self.repo, env=env)
        git('-c', 'commit.gpgsign=false', 'commit', '-q', '-m', spread, cwd=self.repo, env=env)

    def spread(self, day):
        rows = A.known_rows(day, root=self.repo)
        return rows and rows[0]['spread_line']

    def test_one_second_before_midnight_et_counts_midnight_does_not(self):
        self.commit('2026-12-02T12:00:00-05:00', '1')
        self.commit('2026-12-03T23:59:59-05:00', '2')
        self.commit('2026-12-04T00:00:00-05:00', '3')
        self.assertEqual(self.spread('2026-12-03'), '2')
        self.assertEqual(self.spread('2026-12-02'), '1')
        self.assertEqual(self.spread('2026-12-04'), '3')

    def test_commit_time_zone_is_converted_not_read_as_local(self):
        self.commit('2026-12-02T12:00:00-05:00', '1')
        self.commit('2026-12-04T04:30:00+00:00', 'utc')   # = Dec 3 23:30 ET: counts for Dec 3
        self.assertEqual(self.spread('2026-12-03'), 'utc')
        self.commit('2026-12-03T21:30:00-08:00', 'pt')    # = Dec 4 00:30 ET: too late for Dec 3
        self.assertEqual(self.spread('2026-12-03'), 'utc')

    def test_copy_with_that_days_final_score_is_skipped(self):
        self.commit('2026-12-02T12:00:00-05:00', '1')
        self.commit('2026-12-03T23:50:00-05:00', '2', result='7')   # Thursday game already final
        self.assertEqual(self.spread('2026-12-03'), '1')

    def test_empty_repo_and_no_copy_give_none(self):
        self.assertIsNone(A.known_rows('2026-12-03', root=self.repo))   # no commits
        self.commit('2026-12-05T12:00:00-05:00', '9')
        self.assertIsNone(A.known_rows('2026-12-03', root=self.repo))   # only a later copy


@unittest.skipUnless(have_history(), 'git history not available')
class MissingHistory(unittest.TestCase):
    def test_shallow_clone_prints_note_and_builds(self):
        tmp = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, tmp)
        clone = os.path.join(tmp, 'c')
        subprocess.run(['git', 'clone', '-q', '--depth', '1', 'file://' + ROOT, clone], check=True, capture_output=True)
        # the working-tree scripts under test, on top of the clone's committed data
        for f in ('asof_data.py', 'build_app_data.py', 'recent_finals.py', 'forward_results.py'): shutil.copy(os.path.join(ROOT, 'scripts', f), os.path.join(clone, 'scripts', f))
        self.assertEqual(git('rev-parse', '--is-shallow-repository', cwd=clone).strip(), 'true')
        p, out = build('2026-12-08', cwd_root=clone)
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertIn('note: no saved games.csv known on 2026-12-08', p.stdout)
        self.assertTrue(out['upcoming'])

    def test_no_git_binary_prints_note_and_builds(self):
        bindir = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, bindir)
        os.symlink(sys.executable, os.path.join(bindir, 'python3'))
        p, out = build('2026-12-08', env=dict(os.environ, PATH=bindir))
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertIn('note: no saved games.csv known on 2026-12-08', p.stdout)


class CleanupWhenEarlyStepFails(unittest.TestCase):
    def test_temp_folder_removed_when_model_rerun_fails(self):
        tmp = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, tmp)
        for d in ('data', 'backtests'): os.symlink(os.path.join(ROOT, d), os.path.join(tmp, d))
        os.makedirs(os.path.join(tmp, 'app', 'samples'))
        code = ('import runpy, subprocess, sys, tempfile; sys.path.insert(0, %r); import asof_data\n' % os.path.join(ROOT, 'scripts')
                + 'T = tempfile.TemporaryDirectory; made = []\n'
                + 'def rec(*a, **k):\n    t = T(*a, **k); made.append(t.name); return t\n'
                + 'tempfile.TemporaryDirectory = rec\n'
                + 'def boom(*a, **k): raise subprocess.CalledProcessError(1, "game_lines_v1.py")\n'
                + 'asof_data.rebuild_inputs = boom\n'
                + 'sys.argv = ["build", "2026-12-03"]\n'
                + 'try: runpy.run_path(%r, run_name="__main__")\n' % BUILD
                + 'except subprocess.CalledProcessError as e: print("failed", len(made), [__import__("os").path.exists(m) for m in made])\n')
        p = subprocess.run([sys.executable, '-c', code], cwd=tmp, capture_output=True, text=True)
        self.assertEqual(p.stdout.strip().splitlines()[-1], 'failed 1 [False]', p.stderr)
        self.assertFalse(os.listdir(os.path.join(tmp, 'app', 'samples')))   # no half-written app data


if __name__ == '__main__':
    unittest.main()
