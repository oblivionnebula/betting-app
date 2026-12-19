"""Tester's extra checks for S3b (meetings() and model_inputs() as_of). Fake rows plus today's games.csv.
Run: python3 -m pytest scripts/test_pick_reasons_asof_meetings_tester.py -q"""
import datetime, os, sys, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
import pick_reasons as P

TODAY = os.path.join(ROOT, 'data', 'nflverse', 'games.csv')


def row(gid, day, away, a_s, home, h_s, season='2026', gtype='REG', away_qb='', home_qb=''):
    done = a_s != '' and h_s != ''
    return dict(game_id=gid, season=season, game_type=gtype, gameday=day, week='1', away_team=away, home_team=home,
                away_score=a_s, home_score=h_s, result=str(int(h_s) - int(a_s)) if done else '', location='Home',
                away_qb_id=away_qb, home_qb_id=home_qb)


ROWS = [row('0', '2025-11-02', 'AAA', '14', 'BBB', '17', season='2025', away_qb='QA0', home_qb='QB0'),
        row('1', '2026-09-10', 'AAA', '10', 'BBB', '20', away_qb='QA1', home_qb='QB1'),
        row('2', '2026-11-28', 'BBB', '3', 'AAA', '30', away_qb='QB1', home_qb='QA1'),   # the day before
        row('3', '2026-11-29', 'AAA', '7', 'BBB', '41', away_qb='QA2', home_qb='QB1'),   # the as-of day
        row('4', '2026-11-29', 'CCC', '', 'AAA', '', away_qb='', home_qb='')]            # unscored, as-of day


def dates(m): return [x['date'] for x in m]


class MeetingsBoundaries(unittest.TestCase):
    def test_day_before_counts_as_of_day_does_not(self):
        self.assertEqual(dates(P.meetings('AAA', 'BBB', ROWS, n=10, as_of='2026-11-29')), ['2026-11-28', '2026-09-10', '2025-11-02'])
        self.assertEqual(dates(P.meetings('AAA', 'BBB', ROWS, n=10, as_of='2026-11-28')), ['2026-09-10', '2025-11-02'])
        self.assertEqual(dates(P.meetings('AAA', 'BBB', ROWS, n=10, as_of='2026-11-30'))[0], '2026-11-29')

    def test_date_and_datetime_objects_and_timestamps_match_the_string(self):
        want = P.meetings('AAA', 'BBB', ROWS, n=10, as_of='2026-11-29')
        for a in (datetime.date(2026, 11, 29), datetime.datetime(2026, 11, 29, 23, 59), '2026-11-29T18:00'):
            self.assertEqual(P.meetings('AAA', 'BBB', ROWS, n=10, as_of=a), want, a)

    def test_season_start_keeps_only_older_seasons_and_n_still_caps(self):
        self.assertEqual(dates(P.meetings('AAA', 'BBB', ROWS, n=10, as_of='2026-09-01')), ['2025-11-02'])
        self.assertEqual(len(P.meetings('AAA', 'BBB', ROWS, n=1, as_of='2026-11-29')), 1)
        self.assertEqual(P.meetings('AAA', 'BBB', ROWS, as_of='2000-01-01'), [])

    def test_teams_that_never_met_and_same_team_give_empty_list(self):
        self.assertEqual(P.meetings('AAA', 'CCC', ROWS, as_of='2026-12-31'), [])   # only an unscored game
        self.assertEqual(P.meetings('AAA', 'ZZZ', ROWS, as_of='2026-11-29'), [])
        self.assertEqual(P.meetings('AAA', 'AAA', ROWS, as_of='2026-11-29'), [])
        self.assertEqual(P.meetings('AAA', 'BBB', [], as_of='2026-11-29'), [])

    def test_real_file_old_codes_still_match_with_as_of(self):
        rows = P.load(TODAY)
        m = P.meetings('KC', 'LV', rows, n=50, as_of='2026-11-29')
        self.assertTrue(m and all(x['date'] < '2026-11-29' for x in m))
        self.assertTrue(any(r['gameday'] < '2020-01-01' for r in rows))   # file reaches back to OAK days
        self.assertEqual(m, [x for x in P.meetings('KC', 'LV', rows, n=500) if x['date'] < '2026-11-29'][:50])


class ModelInputsBoundaries(unittest.TestCase):
    def test_as_of_day_game_left_out_day_before_kept(self):
        _, q = P.model_inputs(ROWS, as_of='2026-11-29')
        self.assertEqual(q[(2026, 'AAA')], ['QA1', 'QA1'])
        _, q = P.model_inputs(ROWS, as_of='2026-11-28')
        self.assertEqual(q[(2026, 'AAA')], ['QA1'])
        _, q = P.model_inputs(ROWS, as_of='2026-11-30')
        self.assertEqual(q[(2026, 'AAA')], ['QA1', 'QA1', 'QA2'])

    def test_date_objects_match_string(self):
        r0, q0 = P.model_inputs(ROWS, as_of='2026-11-29')
        for a in (datetime.date(2026, 11, 29), datetime.datetime(2026, 11, 29, 6, 0)):
            r, q = P.model_inputs(ROWS, as_of=a)
            self.assertEqual((r('AAA'), r('BBB'), q), (r0('AAA'), r0('BBB'), q0))

    def test_season_start_uses_only_last_seasons_carryover(self):
        rating, qbs = P.model_inputs(ROWS, as_of='2026-09-01')
        self.assertNotIn((2026, 'AAA'), qbs)
        self.assertEqual(qbs[(2025, 'AAA')], ['QA0'])
        # No 2026 games: rating = half of last season's final rating. 2025: BBB won by 3 at home, so the
        # home-field-adjusted margins are AAA -1.5 and BBB +1.5, each over (1 game + 3 prior) = -/+0.375.
        self.assertAlmostEqual(rating('AAA'), 0.5 * -1.5 / 4)
        self.assertAlmostEqual(rating('BBB'), 0.5 * 1.5 / 4)

    def test_nothing_before_as_of_gives_zero_ratings(self):
        rating, qbs = P.model_inputs(ROWS, as_of='2000-01-01')
        self.assertEqual((rating('AAA'), rating('ZZZ'), qbs), (0.0, 0.0, {}))

    def test_real_file_past_date_qb_lists_only_have_earlier_starts(self):
        rows = P.load(TODAY)
        _, q = P.model_inputs(rows, as_of='2026-11-29')
        _, q_all = P.model_inputs(rows)
        n_before = {}
        for r in rows:
            if r['game_type'] == 'REG' and r['season'] == '2026' and r['result'] != '' and r['gameday'] < '2026-11-29':
                for t, k in ((r['home_team'], 'home_qb_id'), (r['away_team'], 'away_qb_id')):
                    if r[k]: n_before[t] = n_before.get(t, 0) + 1
        for t in P.CITY:
            self.assertEqual(len(q.get((2026, t), [])), n_before.get(t, 0), t)
            self.assertEqual(q.get((2026, t), []), q_all.get((2026, t), [])[:n_before.get(t, 0)], t)   # a prefix
        self.assertNotEqual(q, q_all)


class ModelInputsBeforePath(unittest.TestCase):
    """S3b fix (2a45d1a): add_reasons uses model_inputs(rows, before=game_key(row)), model v1's own cutoff per game."""

    def test_every_saved_2026_v1_row_matches_its_own_cutoff(self):
        # Covers Thursday, Friday, Monday, London and same-day games and each team's first game with a row.
        import json
        gl = json.load(open(os.path.join(ROOT, 'backtests', 'game_lines_v1_rows.json')))
        rows = P.load(TODAY); byid = {r['game_id']: r for r in rows}
        days = set()
        checked = 0
        for x in gl:
            if x['season'] != 2026: continue
            r = byid[x['game']]
            got = P.margin_parts(r, *P.model_inputs(rows, before=P.game_key(r)))['total']
            self.assertAlmostEqual(got, x['proj_margin'], delta=0.06, msg=x['game'])
            days.add(datetime.date.fromisoformat(r['gameday']).weekday()); checked += 1
        self.assertGreater(checked, 150)
        self.assertTrue({0, 3, 4, 6} <= days, days)   # Mon, Thu, Fri, Sun present (no Saturday v1 rows yet in 2026)

    def test_same_day_games_count_in_v1_order_by_game_id(self):
        rows = [row('2026_01_AAA_BBB', '2026-09-13', 'AAA', '10', 'BBB', '20', away_qb='QA1', home_qb='QB1'),
                row('2026_01_CCC_DDD', '2026-09-13', 'CCC', '7', 'DDD', '14', away_qb='QC1', home_qb='QD1'),
                row('2026_02_BBB_AAA', '2026-09-20', 'BBB', '', 'AAA', '', away_qb='QB1', home_qb='QA2')]
        _, q = P.model_inputs(rows, before=P.game_key(rows[1]))
        self.assertEqual(set(q), {(2026, 'AAA'), (2026, 'BBB')})   # earlier id the same day counts, itself does not
        _, q = P.model_inputs(rows, before=P.game_key(rows[0]))
        self.assertEqual(q, {})
        _, q = P.model_inputs(rows, before=P.game_key(rows[2]))
        self.assertEqual(len(q), 4)

    def test_first_game_of_season_has_only_carryover(self):
        rows = [ROWS[0], row('2026_01_AAA_BBB', '2026-09-10', 'AAA', '', 'BBB', '')]
        rating, q = P.model_inputs(rows, before=P.game_key(rows[1]))
        self.assertAlmostEqual(rating('AAA'), 0.5 * -1.5 / 4)
        self.assertNotIn((2026, 'AAA'), q)

    def test_list_and_tuple_before_agree_and_none_means_everything(self):
        rows = P.load(TODAY)
        r = next(x for x in rows if x['season'] == '2026' and x['gameday'] == '2026-11-29')
        a, qa = P.model_inputs(rows, before=P.game_key(r)); b, qb = P.model_inputs(rows, before=list(P.game_key(r)))
        self.assertEqual((qa, [a(t) for t in P.CITY]), (qb, [b(t) for t in P.CITY]))
        n, qn = P.model_inputs(rows, before=None); m, qm = P.model_inputs(rows)
        self.assertEqual((qn, [n(t) for t in P.CITY]), (qm, [m(t) for t in P.CITY]))

    def test_blank_game_id_sorts_first_that_day_and_does_not_crash(self):
        rows = [row('', '2026-09-13', 'AAA', '10', 'BBB', '20', away_qb='QA1', home_qb='QB1'),
                row('2026_01_CCC_DDD', '2026-09-13', 'CCC', '7', 'DDD', '14', away_qb='QC1', home_qb='QD1')]
        _, q = P.model_inputs(rows, before=P.game_key(rows[1]))
        self.assertEqual(set(q), {(2026, 'AAA'), (2026, 'BBB')})

    def test_relocated_team_codes_in_the_model_window_are_current(self):
        # model_inputs keys teams by raw code; OAK/SD/STL must not appear in 2022+ rows or a team would split.
        rows = P.load(TODAY)
        self.assertFalse({r['home_team'] for r in rows if int(r['season']) >= 2022} & {'OAK', 'SD', 'STL'})


if __name__ == '__main__':
    unittest.main()
