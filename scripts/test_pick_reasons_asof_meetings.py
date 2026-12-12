"""S3b: as-of date for meetings() and model_inputs() in pick_reasons.py. Fake rows plus the frozen Nov 29 fixture.
Run: python3 -m pytest scripts/test_pick_reasons_asof_meetings.py -q"""
import copy, json, os, sys, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
import pick_reasons as P

FROZEN = os.path.join(ROOT, 'app', 'test', 'fixtures', 'reasons-2026-11-29')
TODAY = os.path.join(ROOT, 'data', 'nflverse', 'games.csv')


def row(gid, day, away, a_s, home, h_s, season='2026', gtype='REG', away_qb='', home_qb=''):
    done = a_s != '' and h_s != ''
    return dict(game_id=gid, season=season, game_type=gtype, gameday=day, week='1', away_team=away, home_team=home,
                away_score=a_s, home_score=h_s, result=str(int(h_s) - int(a_s)) if done else '', location='Home',
                away_qb_id=away_qb, home_qb_id=home_qb)


ROWS = [row('1', '2026-09-10', 'AAA', '10', 'BBB', '20', away_qb='QA1', home_qb='QB1'),
        row('2', '2026-10-01', 'BBB', '3', 'AAA', '30', away_qb='QB1', home_qb='QA1'),
        row('3', '2026-11-29', 'AAA', '7', 'BBB', '41', away_qb='QA2', home_qb='QB1'),   # the as-of day: not counted yet
        row('4', '2026-12-06', 'BBB', '0', 'AAA', '35', away_qb='QB1', home_qb='QA2')]   # after: never counted


class MeetingsAsOf(unittest.TestCase):
    def test_later_and_same_day_games_are_left_out(self):
        m = P.meetings('AAA', 'BBB', ROWS, n=10, as_of='2026-11-29')
        self.assertEqual([x['date'] for x in m], ['2026-10-01', '2026-09-10'])

    def test_none_and_empty_keep_every_final_game(self):
        for a in (None, ''):
            self.assertEqual([x['date'] for x in P.meetings('AAA', 'BBB', ROWS, n=10, as_of=a)],
                             ['2026-12-06', '2026-11-29', '2026-10-01', '2026-09-10'])

    def test_real_file_none_is_unchanged_and_past_as_of_has_nothing_later(self):
        rows = P.load(TODAY)
        for a, h in (('NYG', 'IND'), ('LV', 'CLE'), ('KC', 'LV'), ('DEN', 'PIT')):
            self.assertEqual(P.meetings(a, h, rows), P.meetings(a, h, rows, as_of=None))
            self.assertEqual(P.meetings(a, h, rows), P.meetings(a, h, rows, as_of='2099-01-01'))
            self.assertTrue(all(x['date'] < '2026-11-29' for x in P.meetings(a, h, rows, n=50, as_of='2026-11-29')))

    def test_form_passes_as_of_to_meetings(self):
        tg = P.team_games(ROWS, as_of='2026-11-29'); s = {t: P.stats(gs) for t, gs in tg.items()}
        f = P.form(dict(away='AAA', home='BBB'), tg, s, ROWS, {}, as_of='2026-11-29')
        self.assertEqual([x['date'] for x in f['meetings']], ['2026-10-01', '2026-09-10'])


class ModelInputsAsOf(unittest.TestCase):
    def test_later_games_do_not_move_ratings_or_qb_lists(self):
        rating, qbs = P.model_inputs(ROWS, as_of='2026-11-29')
        early, early_qbs = P.model_inputs(ROWS[:2])   # only the two games before Nov 29
        self.assertEqual(rating('AAA'), early('AAA'))
        self.assertEqual(rating('BBB'), early('BBB'))
        self.assertEqual(qbs, early_qbs)
        self.assertEqual(qbs[(2026, 'AAA')], ['QA1', 'QA1'])   # QA2's starts on/after Nov 29 are not counted

    def test_none_and_empty_count_every_final_game(self):
        r_all, q_all = P.model_inputs(ROWS)
        for a in (None, '', '2099-01-01'):
            r, q = P.model_inputs(ROWS, as_of=a)
            self.assertEqual((r('AAA'), r('BBB'), q), (r_all('AAA'), r_all('BBB'), q_all))
        self.assertEqual(q_all[(2026, 'AAA')], ['QA1', 'QA1', 'QA2', 'QA2'])

    def test_real_file_none_is_unchanged(self):
        rows = P.load(TODAY)
        r0, q0 = P.model_inputs(rows); r1, q1 = P.model_inputs(rows, as_of=None)
        self.assertEqual(q0, q1)
        self.assertEqual([r0(t) for t in P.CITY], [r1(t) for t in P.CITY])

    def test_nov_29_rebuild_matches_the_frozen_model_v1_margins(self):
        # Model v1's frozen Nov 29 margins come out of today's games.csv only when later games are left out.
        d = json.load(open(os.path.join(FROZEN, 'inputs.json')))
        rows = P.load(TODAY); byid = {r['game_id']: r for r in rows}
        capped = P.model_inputs(rows, as_of='2026-11-29'); uncapped = P.model_inputs(rows)
        gaps = []
        for g in d['upcoming']:
            gl = d['gl'].get(g['id'])
            if not gl: continue
            self.assertAlmostEqual(P.margin_parts(byid[g['id']], *capped)['total'], gl['proj_margin'], delta=0.06, msg=g['id'])
            gaps.append(abs(P.margin_parts(byid[g['id']], *uncapped)['total'] - gl['proj_margin']))
        self.assertTrue(gaps and max(gaps) > 0.06)   # without as_of, later games leak in

    def test_nov_29_rebuild_with_frozen_model_rows_runs_and_meetings_are_all_earlier(self):
        d = json.load(open(os.path.join(FROZEN, 'inputs.json')))
        now = P.add_reasons(copy.deepcopy(d['upcoming']), d['names'], path=TODAY, gl_rows=d['gl'], as_of='2026-11-29')
        for g in now:
            self.assertTrue(all(m['date'] < '2026-11-29' for m in g['form']['meetings']), g['id'])


class GameDayRefresh(unittest.TestCase):
    """Tess 2026-12-09: a refresh on a game day, after that day's scores are in (docs/weekly-refresh.md, 'any night').
    Scratch copy of games.csv with every score after day D blanked, model v1 rows rebuilt from it by
    backtests/game_lines_v1.py, then add_reasons as of D for the games build_app_data.py lists as upcoming.
    The margin check in why() must pass. Temp files only; committed data is not touched."""

    def refresh(self, day):
        import csv, shutil, subprocess, tempfile, datetime as dt
        tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, tmp)
        os.makedirs(os.path.join(tmp, 'backtests')); os.makedirs(os.path.join(tmp, 'data', 'nflverse'))
        shutil.copy(os.path.join(ROOT, 'backtests', 'game_lines_v1.py'), os.path.join(tmp, 'backtests'))
        rows = P.load(TODAY)
        for r in rows:
            if r['gameday'] > day:
                for k in ('away_score', 'home_score', 'result', 'total', 'overtime'): r[k] = ''
        path = os.path.join(tmp, 'data', 'nflverse', 'games.csv')
        with open(path, 'w', newline='') as f:
            w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
        subprocess.run([sys.executable, 'game_lines_v1.py'], cwd=os.path.join(tmp, 'backtests'), check=True, capture_output=True)
        gl = {x['game']: x for x in json.load(open(os.path.join(tmp, 'backtests', 'game_lines_v1_rows.json')))}
        end = (dt.date.fromisoformat(day) + dt.timedelta(days=14)).isoformat()
        # Same selection as build_app_data.py: unscored 2026 games from the as-of day through 14 days later.
        up = [dict(id=r['game_id'], home=r['home_team'], away=r['away_team'], homeName=r['home_team'], awayName=r['away_team'],
                   spread=gl[r['game_id']]['spread_line'], leans=dict(spread=dict(side='HOME')))
              for r in rows if r['season'] == '2026' and day <= r['gameday'] <= end and r['result'] == '' and r['game_id'] in gl]
        return rows, path, gl, up

    def check(self, day):
        rows, path, gl, up = self.refresh(day)
        self.assertTrue(any(r['gameday'] == day and r['result'] != '' for r in rows))   # that day's scores are in
        out = P.add_reasons(up, {}, path=path, gl_rows=gl, as_of=day)                     # raised ValueError before the fix
        self.assertTrue(sum('spread' in g.get('why', {}) for g in out) >= 10)
        # The cause: capping the model's inputs at the as-of day contradicts the rows v1 just built.
        byid = {r['game_id']: r for r in rows}; capped = P.model_inputs(rows, as_of=day)
        self.assertTrue(any(abs(P.margin_parts(byid[g['id']], *capped)['total'] - gl[g['id']]['proj_margin']) > 0.06 for g in up))

    def test_sunday_evening_refresh(self):
        self.check('2026-12-06')

    def test_monday_after_the_night_game(self):
        self.check('2026-12-07')


class ModelInputsBefore(unittest.TestCase):
    def test_before_counts_only_games_v1_replays_first(self):
        _, q = P.model_inputs(ROWS, before=P.game_key(ROWS[2]))   # the Nov 29 game: Sep 10 and Oct 1 count
        self.assertEqual(q[(2026, 'AAA')], ['QA1', 'QA1'])
        _, q = P.model_inputs(ROWS, before=P.game_key(ROWS[3]))   # the Dec 6 game: Nov 29 counts too
        self.assertEqual(q[(2026, 'AAA')], ['QA1', 'QA1', 'QA2'])

    def test_before_an_unplayed_game_after_every_final_is_the_old_behaviour(self):
        rows = P.load(TODAY)
        nxt = min((r for r in rows if r['result'] == '' and r['game_type'] == 'REG'), key=P.game_key)
        r0, q0 = P.model_inputs(rows); r1, q1 = P.model_inputs(rows, before=P.game_key(nxt))
        self.assertEqual((q0, [r0(t) for t in P.CITY]), (q1, [r1(t) for t in P.CITY]))


if __name__ == '__main__':
    unittest.main()
