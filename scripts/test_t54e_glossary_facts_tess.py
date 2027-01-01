"""T54e tester checks (Tess): the facts the new glossary text states about Division place, Last meetings and
Neutral site, checked against scripts/pick_reasons.py itself. Made-up teams and scores only. No network.
Run: python3 -m pytest scripts/test_t54e_glossary_facts_tess.py -q
"""
import os, sys, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import pick_reasons as P  # noqa: E402


def games(w, l, t=0):
    """A made-up season: w wins, l losses, t ties (scores made up)."""
    return ([dict(opp='X', home=True, neutral=False, pf=20, pa=10)] * w + [dict(opp='X', home=True, neutral=False, pf=10, pa=20)] * l
            + [dict(opp='X', home=True, neutral=False, pf=14, pa=14)] * t)


def row(gid, day, a, as_, h, hs, gt='REG', season='2026', loc='Home'):
    return dict(game_id=gid, season=season, game_type=gt, week='1', gameday=day, away_team=a, away_score=as_, home_team=h,
                home_score=hs, result=str(int(hs) - int(as_)), location=loc, stadium='Made-up Stadium')


class T54eFacts(unittest.TestCase):
    def setUp(self):
        P.DIVISIONS['ZZZ T54e'] = ['AAA', 'BBB', 'CCC', 'DDD']

    def tearDown(self):
        P.DIVISIONS.pop('ZZZ T54e', None)

    def test_spec_example_7_3_6_4_6_4_2_8_is_1st_2nd_tied_2nd_tied_4th_of_4(self):
        tg = dict(AAA=games(7, 3), BBB=games(6, 4), CCC=games(6, 4), DDD=games(2, 8))
        got = [P.division_place(t, tg) for t in ('AAA', 'BBB', 'CCC', 'DDD')]
        self.assertEqual([d['place'] for d in got], [1, 2, 2, 4])
        self.assertEqual([d['tied'] for d in got], [False, True, True, False])
        self.assertTrue(all(d['of'] == 4 for d in got))

    def test_a_tie_counts_as_half_a_win(self):
        # Made-up 5–4–1 = (2*5 + 1) / 20 = 0.55, equal to a made-up 11–9 = 0.55 -> same place, tied.
        self.assertEqual(P.exact_pct(games(5, 4, 1)), P.exact_pct(games(11, 9)))
        tg = dict(AAA=games(5, 4, 1), BBB=games(11, 9), CCC=games(9, 1), DDD=games(0, 10))
        self.assertEqual(P.division_place('AAA', tg), dict(name='ZZZ T54e', place=2, tied=True, of=4))

    def test_win_pct_not_wins_no_league_tie_breakers(self):
        # Made-up: more wins but a lower win % ranks lower (7–5 = .583 vs 6–3 = .667).
        tg = dict(AAA=games(7, 5), BBB=games(6, 3), CCC=games(1, 1), DDD=games(0, 3))
        self.assertEqual(P.division_place('BBB', tg)['place'], 1)
        self.assertEqual(P.division_place('AAA', tg)['place'], 2)

    def test_meetings_up_to_3_newest_first_playoffs_included_old_codes_same_team(self):
        rows = [row('1', '2001-10-01', 'OAK', '10', 'KC', '20', season='2001'),
                row('2', '2010-01-10', 'KC', '24', 'OAK', '17', gt='WC', season='2009'),
                row('3', '2020-10-01', 'LV', '30', 'KC', '20', season='2020'),
                row('4', '2025-10-01', 'KC', '21', 'LV', '14', season='2025')]
        ms = P.meetings('LV', 'KC', rows)
        self.assertEqual(len(ms), 3, 'up to 3')
        self.assertEqual([m['date'] for m in ms], ['2025-10-01', '2020-10-01', '2010-01-10'], 'newest first')
        self.assertTrue(ms[2]['playoff'], 'playoff game included and marked')
        self.assertEqual(ms[2]['home'], 'LV', 'old code OAK counts as today\'s team')

    def test_neutral_games_left_out_of_home_and_away(self):
        rows = [row('1', '2026-09-10', 'AAA', '10', 'BBB', '20'), row('2', '2026-09-17', 'AAA', '24', 'BBB', '7', loc='Neutral')]
        tg = P.team_games(rows)
        s = P.stats(tg['BBB'])
        self.assertEqual(len(s['home']), 1, 'the neutral game where BBB is "home" is not a home game')
        self.assertEqual(len(s['neutral']), 1)
        self.assertEqual(len(P.stats(tg['AAA'])['away']), 1)


if __name__ == '__main__':
    unittest.main()
