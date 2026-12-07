"""Tester's extra checks for S3 (team_games as_of). Fake rows plus the frozen Nov 29 fixture."""
import copy, json, os, sys, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
import pick_reasons as P

FROZEN = os.path.join(ROOT, 'app', 'test', 'fixtures', 'reasons-2026-11-29')
TODAY = os.path.join(ROOT, 'data', 'nflverse', 'games.csv')


def row(gid, day, away, a_s, home, h_s, season='2026', gtype='REG'):
    done = a_s != '' and h_s != ''
    return dict(game_id=gid, season=season, game_type=gtype, gameday=day, week='1', away_team=away, home_team=home,
                away_score=a_s, home_score=h_s, result=str(int(h_s) - int(a_s)) if done else '', location='Home')


class AsOfEdges(unittest.TestCase):
    def test_default_is_the_same_as_none_and_as_a_far_future_day(self):
        rows = P.load(TODAY)
        self.assertEqual(P.team_games(rows), P.team_games(rows, as_of=None))
        self.assertEqual(P.team_games(rows), P.team_games(rows, as_of='2099-01-01'))

    def test_unscored_and_other_season_rows_still_ignored(self):
        rows = [row('1', '2026-09-10', 'AAA', '10', 'BBB', '20'), row('2', '2026-09-12', 'AAA', '', 'BBB', ''),
                row('3', '2025-09-12', 'AAA', '7', 'BBB', '3', season='2025'),
                row('4', '2026-09-11', 'AAA', '7', 'BBB', '3', gtype='PRE')]
        tg = P.team_games(rows, as_of='2026-12-01')
        self.assertEqual([g['date'] for g in tg['AAA']], ['2026-09-10'])

    def test_month_and_year_boundaries_compare_as_dates(self):
        rows = [row('1', '2026-09-30', 'AAA', '10', 'BBB', '20'), row('2', '2026-10-01', 'AAA', '30', 'BBB', '20'),
                row('3', '2026-12-31', 'AAA', '30', 'BBB', '20'), row('4', '2027-01-02', 'AAA', '30', 'BBB', '20')]
        self.assertEqual(len(P.team_games(rows, as_of='2026-10-01')['AAA']), 1)
        self.assertEqual(len(P.team_games(rows, as_of='2027-01-01')['AAA']), 3)
        self.assertEqual(len(P.team_games(rows, as_of='2027-01-03')['AAA']), 4)

    def test_every_games_csv_gameday_is_zero_padded_iso(self):
        # The string comparison gameday < as_of is only right for YYYY-MM-DD; check both files we read.
        import re
        for path in (TODAY, os.path.join(FROZEN, 'games.csv')):
            bad = [r['gameday'] for r in P.load(path) if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', r['gameday'])]
            self.assertEqual(bad, [], path)

    def test_nov_29_rebuild_team_panels_match_frozen(self):
        # Records, home/away/neutral splits, division place, points a game and last 5 for the four frozen games.
        d = json.load(open(os.path.join(FROZEN, 'inputs.json')))
        then = P.add_reasons(copy.deepcopy(d['upcoming']), d['names'], path=os.path.join(FROZEN, 'games.csv'), gl_rows=d['gl'])
        now = P.add_reasons(copy.deepcopy(d['upcoming']), d['names'], path=TODAY, gl_rows=None, as_of='2026-11-29')
        for a, b in zip(then, now):
            for side in ('away', 'home'):
                self.assertEqual(a['form'][side], b['form'][side], a['id'] + ' ' + side)


if __name__ == '__main__':
    unittest.main()
