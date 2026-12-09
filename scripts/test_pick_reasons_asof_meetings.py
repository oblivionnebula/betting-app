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


if __name__ == '__main__':
    unittest.main()
