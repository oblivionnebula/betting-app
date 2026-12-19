"""S3c: a past as-of-date rebuild of app-data.json (scripts/asof_data.py + build_app_data.py), and the
model_inputs(before=...) type check. Saved data only, temp folders only: committed files are never written.
Run: python3 -m pytest scripts/test_asof_rebuild.py -q"""
import csv, datetime, json, os, runpy, shutil, subprocess, sys, tempfile, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
import asof_data as A
import pick_reasons as P

GAMES = os.path.join(ROOT, 'data', 'nflverse', 'games.csv')
FROZEN = os.path.join(ROOT, 'app', 'test', 'fixtures', 'reasons-2026-11-29', 'inputs.json')
SAVED_GL = os.path.join(ROOT, 'backtests', 'game_lines_v1_rows.json')
BUILD = os.path.join(ROOT, 'scripts', 'build_app_data.py')


def tmpdir(test):
    d = tempfile.mkdtemp(); test.addCleanup(shutil.rmtree, d); return d


def link_repo(tmp, data=None, backtests=None):
    """A scratch repo folder for build_app_data.py: data/ and backtests/ linked (or given), app/samples/ real."""
    os.symlink(data or os.path.join(ROOT, 'data'), os.path.join(tmp, 'data'))
    os.symlink(backtests or os.path.join(ROOT, 'backtests'), os.path.join(tmp, 'backtests'))
    os.makedirs(os.path.join(tmp, 'app', 'samples'))


def build(tmp, asof, past=None):
    """Runs build_app_data.py in tmp. past=False forces the normal (today) refresh for a date that is already past."""
    code = ('import runpy, sys; sys.path.insert(0, %r); import asof_data\n' % os.path.join(ROOT, 'scripts')
            + ('asof_data.is_past = lambda *a: False\n' if past is False else '')
            + 'sys.argv = ["build", %r]; runpy.run_path(%r, run_name="__main__")' % (asof, BUILD))
    subprocess.run([sys.executable, '-c', code], cwd=tmp, check=True, capture_output=True)
    return json.load(open(os.path.join(tmp, 'app', 'samples', 'app-data.json')))


def check_spread_reasons_match_picks(test, out):
    """S3e: games with a spread reason (why.spread) are exactly the games with a spread pick (leans.spread.side)."""
    picks = {g['id'] for g in out['upcoming'] if ((g.get('leans') or {}).get('spread') or {}).get('side')}
    reasons = {g['id'] for g in out['upcoming'] if 'spread' in (g.get('why') or {})}
    test.assertTrue(picks)
    test.assertEqual(reasons, picks)


class IsPastAndCutScores(unittest.TestCase):
    def test_only_dates_before_today_are_past(self):
        today = datetime.date(2026, 12, 10)
        self.assertTrue(A.is_past('2026-12-09', today))
        self.assertFalse(A.is_past('2026-12-10', today))   # game-day refresh stays the normal one
        self.assertFalse(A.is_past('2026-12-11', today))

    def test_scores_from_the_as_of_day_on_are_blanked_and_input_is_untouched(self):
        rows = [dict(gameday=d, away_score='7', home_score='10', result='3', total='17', overtime='0', spread_line='2.5')
                for d in ('2026-11-28', '2026-11-29', '2026-11-30')]
        out = A.cut_scores(rows, '2026-11-29')
        self.assertEqual([r['result'] for r in out], ['3', '', ''])
        self.assertEqual({r['total'] + r['away_score'] + r['home_score'] + r['overtime'] for r in out[1:]}, {''})
        self.assertEqual([r['spread_line'] for r in out], ['2.5'] * 3)   # lines stay
        self.assertEqual([r['result'] for r in rows], ['3', '3', '3'])


class V1RowsAsOf(unittest.TestCase):
    def test_nothing_cut_reproduces_the_saved_v1_rows(self):
        # As-of day = the day after the newest final score in games.csv, so no score is cut on any weekly refresh (this
        # never skips): the v1 rerun must equal the committed rows exactly. Red = v1 rows not rerun after a refresh.
        last = max(r['gameday'] for r in csv.DictReader(open(GAMES)) if r['result'] != '')
        day = (datetime.date.fromisoformat(last) + datetime.timedelta(days=1)).isoformat()
        _, gl = A.rebuild_inputs(day, tmpdir(self), games=GAMES)
        self.assertTrue(any('final' in x for x in gl))   # graded rows are in the comparison
        self.assertEqual(gl, json.load(open(SAVED_GL)))

    def test_nov_29_rows_match_the_frozen_nov_29_rows_and_have_no_later_results(self):
        path, gl = A.rebuild_inputs('2026-11-29', tmpdir(self), games=GAMES)
        by = {x['game']: x for x in gl}
        frozen = json.load(open(FROZEN))['gl']
        self.assertEqual(len(frozen), 4)   # the four Nov 29 games saved that day
        for gid, x in frozen.items():
            self.assertEqual(by[gid]['proj_margin'], x['proj_margin'], gid)
            # proj_total is not checked: nflverse fills roof/weather after kickoff (NYG@IND roof '' -> 'closed', +1 point).
        later = [x for x in gl if x['date'] >= '2026-11-29']
        self.assertTrue(later and not any('actual_margin' in x or 'spread_result' in x for x in later))
        # Later games (Nov 30 on): only games before Nov 29 count, as model_inputs(as_of=...) on the full file says.
        full = P.load(GAMES); fid = {r['game_id']: r for r in full}
        later_ids = [x['game'] for x in later if x['date'] > '2026-11-29']
        self.assertTrue(len(later_ids) > 20)
        for gid in later_ids:
            want = P.margin_parts(fid[gid], *P.model_inputs(full, as_of='2026-11-29', before=P.game_key(fid[gid])))['total']
            self.assertAlmostEqual(by[gid]['proj_margin'], want, delta=0.06, msg=gid)
        saved = {x['game']: x for x in json.load(open(SAVED_GL))}
        self.assertTrue(any(abs(saved[g]['proj_margin'] - by[g]['proj_margin']) > 0.06 for g in later_ids))   # the old leak
        # And the per-game model inputs on the cut file agree with every 2026 row (the margin check in why()).
        rows = P.load(path); byid = {r['game_id']: r for r in rows}
        for x in gl:
            if x['season'] != 2026: continue
            r = byid[x['game']]
            self.assertAlmostEqual(P.margin_parts(r, *P.model_inputs(rows, before=P.game_key(r)))['total'], x['proj_margin'], delta=0.06, msg=x['game'])


class KnownRows(unittest.TestCase):
    """S3d: which saved games.csv (git history) counts as known on an as-of day, and the line overlay."""

    def test_nov_29_is_the_copy_saved_that_morning(self):
        rows = A.known_rows('2026-11-29')
        if rows is None: self.skipTest('git history not available')
        fixture = list(csv.DictReader(open(os.path.join(os.path.dirname(FROZEN), 'games.csv'))))   # the Nov 29 file, 2022+
        self.assertEqual([r for r in rows if int(r['season']) >= 2022], fixture)

    def test_a_copy_with_scores_from_that_day_on_is_never_used(self):
        for day in ('2026-12-01', '2026-12-03', '2026-12-07', '2026-12-08'):
            rows = A.known_rows(day)
            if rows is None: self.skipTest('git history not available')
            self.assertFalse([r['game_id'] for r in rows if r['gameday'] >= day and r['result'] != ''], day)

    def test_no_copy_before_the_first_saved_one_or_without_git(self):
        self.assertIsNone(A.known_rows('2026-11-22'))   # first saved copy: Nov 27
        self.assertIsNone(A.known_rows('2026-11-29', root=tmpdir(self)))   # not a git folder

    def test_overlay_only_touches_games_on_or_after_the_day(self):
        rows = [dict(game_id=g, gameday=d, spread_line='3', roof='closed', home_qb_name='New', result='')
                for g, d in (('a', '2026-11-28'), ('b', '2026-11-29'), ('c', '2026-11-30'))]
        known = [dict(game_id=g, spread_line='1', roof='', home_qb_name='Old') for g in ('a', 'b')]
        out = A.as_of_lines(rows, '2026-11-29', known)
        self.assertEqual([(r['spread_line'], r['roof'], r['home_qb_name']) for r in out],
                         [('3', 'closed', 'New'), ('1', '', 'Old'), ('3', 'closed', 'New')])   # c: not in the saved copy
        self.assertEqual(out[1]['temp'], '')   # fields missing in the saved copy become blank, not latest
        self.assertEqual(rows[1]['spread_line'], '3')   # input untouched


class TempFolderCleanup(unittest.TestCase):
    def test_temp_folder_is_removed_when_a_step_fails(self):
        # S3d: try/finally in build_app_data.py. add_reasons is made to fail after the temp games.csv is written.
        # Checked right after the failure, inside the same run (Python's exit would clean it up anyway, but later).
        tmp = tmpdir(self); link_repo(tmp)
        code = ('import os, runpy, sys, tempfile; sys.path.insert(0, %r); import pick_reasons\n' % os.path.join(ROOT, 'scripts')
                + 'T = tempfile.TemporaryDirectory; made = []\n'
                + 'def rec(*a, **k):\n    t = T(*a, **k); made.append(t.name); return t\n'
                + 'tempfile.TemporaryDirectory = rec\n'
                + 'def boom(*a, **k): raise RuntimeError("boom")\n'
                + 'pick_reasons.add_reasons = boom\n'
                + 'sys.argv = ["build", "2026-11-29"]\n'
                + 'try: runpy.run_path(%r, run_name="__main__")\n' % BUILD
                + 'except RuntimeError as e: print(e, len(made), [os.path.exists(m) for m in made])\n')
        p = subprocess.run([sys.executable, '-c', code], cwd=tmp, capture_output=True, text=True)
        self.assertEqual(p.stdout.strip(), 'boom 1 [False]', p.stderr)


class PastRebuild(unittest.TestCase):
    """build_app_data.py 2026-11-29 (a Sunday, games that day already final in today's games.csv)."""

    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(); link_repo(cls.tmp)
        cls.out = build(cls.tmp, '2026-11-29')

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.tmp)

    def test_that_days_games_are_upcoming_without_scores(self):
        same_day = [r['game_id'] for r in P.load(GAMES) if r['season'] == '2026' and r['gameday'] == '2026-11-29']
        self.assertTrue(same_day and all(r['result'] != '' for r in P.load(GAMES) if r['game_id'] in same_day))
        ids = [g['id'] for g in self.out['upcoming']]
        self.assertTrue(set(same_day) <= set(ids))
        self.assertFalse(any('final' in g for g in self.out['upcoming']))

    def test_model_numbers_are_the_ones_known_that_day(self):
        frozen = json.load(open(FROZEN))['gl']
        leans = {g['id']: g['leans'] for g in self.out['upcoming'] if 'leans' in g}
        for gid, x in frozen.items():
            if gid in leans: self.assertEqual(leans[gid]['projMargin'], x['proj_margin'], gid)

    def test_lines_qbs_roof_and_weather_are_the_ones_known_that_day(self):
        # S3d: the four frozen Nov 29 games exactly as the app showed them that day (latest file: roof 'closed', other prices).
        got = {g['id']: g for g in self.out['upcoming']}
        for f in json.load(open(FROZEN))['upcoming']:
            g = got[f['id']]
            for k in ('roof', 'awayQB', 'homeQB', 'spread', 'total', 'awayML', 'homeML', 'awaySpreadOdds', 'homeSpreadOdds',
                      'overOdds', 'underOdds', 'leans'):
                self.assertEqual(g.get(k), f.get(k), (f['id'], k))

    def test_every_game_matches_the_nov_29_app_data(self):
        # The app data committed on Nov 29 (e51fdc1): all 39 games, their lines, QBs, roof and model leans.
        try:
            then = json.loads(subprocess.run(['git', '-C', ROOT, 'show', 'e51fdc1:app/samples/app-data.json'],
                                             check=True, capture_output=True, text=True).stdout)['upcoming']
        except (OSError, subprocess.CalledProcessError):
            self.skipTest('git history not available')
        got = {g['id']: g for g in self.out['upcoming']}
        self.assertEqual(set(got), {g['id'] for g in then})
        for t in then:
            for k in ('roof', 'awayQB', 'homeQB', 'spread', 'total', 'awayML', 'homeML', 'overOdds', 'underOdds', 'leans'):
                self.assertEqual(got[t['id']].get(k), t.get(k), (t['id'], k))

    def test_last_week_and_game_lines_card_use_only_earlier_games(self):
        self.assertTrue(self.out['lastweek'] and all(g['date'] < '2026-11-29' for g in self.out['lastweek']))
        self.assertEqual(self.out['recordsThrough'], max(g['date'] for g in self.out['lastweek']))
        card = self.out['results']['gamelines_lastweek']
        week_days = [r['gameday'] for r in P.load(GAMES) if r['season'] == '2026' and int(r['week']) == card['week']]
        self.assertTrue(max(week_days) < '2026-11-29', card)

    def test_spread_reasons_match_spread_picks(self):
        check_spread_reasons_match_picks(self, self.out)

    def test_lab_keeps_the_saved_backtest(self):
        now = json.load(open(os.path.join(ROOT, 'app', 'samples', 'app-data.json')))
        self.assertEqual(self.out['lab']['gamelines'], now['lab']['gamelines'])


class UpcomingInKickoffOrder(unittest.TestCase):
    """R2: games.csv keeps its row order when the league moves a game (CIN@IND and WAS@MIN to Sat Dec 26), so the Games
    screen's day headings repeated. Here the moved games' rows are put last in the file, whatever nflverse does later."""

    def test_moved_games_are_listed_by_kickoff_and_ties_keep_file_order(self):
        tmp = tmpdir(self); data = os.path.join(tmp, 'data'); repo = os.path.join(tmp, 'repo')
        os.makedirs(os.path.join(data, 'nflverse')); os.makedirs(repo)
        for n in os.listdir(os.path.join(ROOT, 'data')):
            if n != 'nflverse': os.symlink(os.path.join(ROOT, 'data', n), os.path.join(data, n))
        for n in os.listdir(os.path.join(ROOT, 'data', 'nflverse')):
            if n != 'games.csv': os.symlink(os.path.join(ROOT, 'data', 'nflverse', n), os.path.join(data, 'nflverse', n))
        with open(GAMES, newline='') as f:
            rd = csv.DictReader(f); fields = rd.fieldnames; rows = list(rd)
        moved = ('2026_16_CIN_IND', '2026_16_WAS_MIN')
        rows.sort(key=lambda r: r['game_id'] in moved)   # stable: everything else stays where it was
        with open(os.path.join(data, 'nflverse', 'games.csv'), 'w', newline='') as f:
            w = csv.DictWriter(f, fieldnames=fields); w.writeheader(); w.writerows(rows)
        link_repo(repo, data=data)
        up = build(repo, '2026-12-14')['upcoming']
        ids = [g['id'] for g in up]; place = {r['game_id']: i for i, r in enumerate(rows)}
        self.assertTrue(set(moved) <= set(ids))
        self.assertTrue(len({g['kickoff'] for g in up}) < len(up))   # ties are in the check
        self.assertEqual(ids, [g['id'] for g in sorted(up, key=lambda g: (g['kickoff'], place[g['id']]))])


class GameDayRefreshStillBuilds(unittest.TestCase):
    """docs/weekly-refresh.md on a game day (the S3b crash): games.csv with Dec 6 scores in, v1 rerun, normal build."""

    def test_sunday_evening_normal_build(self):
        tmp = tmpdir(self); data = os.path.join(tmp, 'data'); bt = os.path.join(tmp, 'backtests'); repo = os.path.join(tmp, 'repo')
        os.makedirs(os.path.join(data, 'nflverse')); os.makedirs(bt)
        for n in os.listdir(os.path.join(ROOT, 'data')):
            if n != 'nflverse': os.symlink(os.path.join(ROOT, 'data', n), os.path.join(data, n))
        for n in os.listdir(os.path.join(ROOT, 'data', 'nflverse')):
            if n != 'games.csv': os.symlink(os.path.join(ROOT, 'data', 'nflverse', n), os.path.join(data, 'nflverse', n))
        with open(GAMES, newline='') as f:
            rd = csv.DictReader(f); fields = rd.fieldnames; rows = A.cut_scores(list(rd), '2026-12-07')   # scores through Sun Dec 6
        with open(os.path.join(data, 'nflverse', 'games.csv'), 'w', newline='') as f:
            w = csv.DictWriter(f, fieldnames=fields); w.writeheader(); w.writerows(rows)
        shutil.copy(os.path.join(ROOT, 'backtests', 'game_lines_v1.py'), bt)
        subprocess.run([sys.executable, 'game_lines_v1.py'], cwd=bt, check=True, capture_output=True)   # step 2 of the refresh
        os.makedirs(repo); link_repo(repo, data=data, backtests=bt)
        out = build(repo, '2026-12-06', past=False)                                                    # step 3: must not crash
        dec6 = {r['game_id'] for r in rows if r['season'] == '2026' and r['gameday'] == '2026-12-06' and r['result'] != ''}
        self.assertTrue(dec6)
        self.assertFalse(dec6 & {g['id'] for g in out['upcoming']})   # finished games leave the list, as before
        self.assertTrue(any(g['date'] == '2026-12-07' and 'spread' in g.get('why', {}) for g in out['upcoming']))
        check_spread_reasons_match_picks(self, out)


class BeforeTypeCheck(unittest.TestCase):
    ROWS = [dict(game_id='g1', season='2026', game_type='REG', gameday='2026-09-10', home_team='A', away_team='B',
                 result='3', home_qb_id='', away_qb_id='')]

    def test_bad_before_values_raise(self):
        for bad in (('2026-11-29', None), '2026-11-29', ('2026-11-29',), ('2026-11-29', 'g', 'x'), (None, None), 5,
                    datetime.date(2026, 11, 29)):
            with self.assertRaises(TypeError, msg=repr(bad)):
                P.model_inputs(self.ROWS, before=bad)

    def test_good_before_values_work(self):
        for ok in (None, ('2026-11-29', ''), ['2026-11-29', 'g1'], P.game_key(self.ROWS[0])):
            P.model_inputs(self.ROWS, before=ok)


if __name__ == '__main__':
    unittest.main()
