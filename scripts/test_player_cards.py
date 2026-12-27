"""T3a: player cards (scripts/player_cards.py, app-data.json `players`). Local saved data only; sockets are blocked.
Builds run in temp folders: committed files are never written.
Run: python3 -m pytest scripts/test_player_cards.py -q"""
import csv, gzip, io, json, os, shutil, socket, subprocess, sys, tempfile, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
import player_cards as PC

STATS = os.path.join(ROOT, 'data', 'nflverse', 'stats_player_week_2026.csv.gz')
GAMES = os.path.join(ROOT, 'data', 'nflverse', 'games.csv')
SNAP = os.path.join(ROOT, 'data', 'snapshots', '2026-11-27-DEN_PIT-props.json')
APP = os.path.join(ROOT, 'app', 'samples', 'app-data.json')
BUILD = os.path.join(ROOT, 'scripts', 'build_app_data.py')
DEN_PIT = '2026_12_DEN_PIT'
NO_NET = ('import socket\n'
          'def _no(*a, **k): raise OSError("network blocked in test")\n'
          'socket.socket.connect = _no; socket.create_connection = _no; socket.getaddrinfo = _no\n')


class NoNetwork(unittest.TestCase):
    """Every test here runs with sockets blocked."""
    def setUp(self):
        saved = (socket.socket.connect, socket.create_connection, socket.getaddrinfo)
        def no(*a, **k): raise OSError('network blocked in test')
        socket.socket.connect = no; socket.create_connection = no; socket.getaddrinfo = no
        def restore(): socket.socket.connect, socket.create_connection, socket.getaddrinfo = saved
        self.addCleanup(restore)

    def tmp(self):
        d = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, d); return d


def run_build(test, asof, past=None):
    """build_app_data.py in a scratch folder (data/ and backtests/ linked), sockets blocked. Returns (data, bytes)."""
    tmp = test.tmp()
    os.symlink(os.path.join(ROOT, 'data'), os.path.join(tmp, 'data'))
    os.symlink(os.path.join(ROOT, 'backtests'), os.path.join(tmp, 'backtests'))
    os.makedirs(os.path.join(tmp, 'app', 'samples'))
    code = (NO_NET + 'import runpy, sys; sys.path.insert(0, %r); import asof_data\n' % os.path.join(ROOT, 'scripts')
            + ('asof_data.is_past = lambda *a: False\n' if past is False else '')
            + 'sys.argv = ["build", %r]; runpy.run_path(%r, run_name="__main__")' % (asof, BUILD))
    p = subprocess.run([sys.executable, '-c', code], cwd=tmp, capture_output=True, text=True)
    test.assertEqual(p.returncode, 0, p.stderr)
    raw = open(os.path.join(tmp, 'app', 'samples', 'app-data.json'), 'rb').read()
    return json.loads(raw), raw


class Header(unittest.TestCase):
    def test_every_stats_column_is_present(self):
        with gzip.open(STATS, 'rt') as f: header = next(csv.reader(f))
        missing = [c for c in PC.STATS_COLUMNS if c not in header]
        self.assertEqual(missing, [], 'missing in %s: %s\nheader: %s' % (STATS, missing, header))
        with open(GAMES) as f: gheader = next(csv.reader(f))
        for c in ('game_id', 'gameday', 'home_team', 'away_team', 'result', 'location'): self.assertIn(c, gheader)


class RealData(NoNetwork):
    @classmethod
    def setUpClass(cls):
        cls.games = PC.load_games(GAMES)
        cls.asof = '2026-12-22'
        cls.rows = PC.load_stats(STATS, cls.games, cls.asof)
        cls.lines = PC.saved_lines(SNAP)
        teams = {t for g in cls.games.values() if cls.asof <= g['gameday'] and g['result'] == '' for t in (g['away_team'], g['home_team'])}
        cls.players, cls.through = PC.build(STATS, GAMES, SNAP, cls.asof, teams)

    def test_saved_lines_are_betmgm_den_pit_only(self):
        snap = json.load(open(SNAP))['props']
        for (pid, gid, m), ln in self.lines.items():
            self.assertEqual(gid, DEN_PIT)
            src = [p for p in snap if p['gsis_id'] == pid and p['game_id'] == gid and p['bookmaker'] == 'betmgm' and PC.SNAP_TO_MARKET.get(p['market']) == m]
            self.assertEqual(len(src), 1); self.assertEqual(src[0]['line'], ln['value'])
            self.assertEqual(ln['odds'], dict(over=src[0]['over_odds'], under=src[0]['under_odds']))

    def test_lines_only_on_den_pit_and_side_from_real_stat(self):
        seen = 0
        for p in self.players:
            for m, card in p['markets'].items():
                for r in card['last5']:
                    key = (p['id'], r['gameId'], m)
                    if r['gameId'] != DEN_PIT or key not in self.lines:
                        self.assertIsNone(r['line'], (p['name'], m, r['gameId'])); continue
                    seen += 1
                    ln = r['line']; v = self.lines[key]['value']
                    self.assertEqual((ln['value'], ln['book']), (v, 'BetMGM'))
                    stat = r['stat']
                    self.assertEqual(ln['side'], 'Over' if stat > v else 'Under' if stat < v else 'Push')
        self.assertGreater(seen, 0)
        nix = next(p for p in self.players if p['name'] == 'Bo Nix')
        row = next(r for r in nix['markets']['pass_yds']['last5'] if r['gameId'] == DEN_PIT)
        self.assertEqual(row['line'], dict(value=203.5, book='BetMGM', side='Under', odds=dict(over=-115, under=-115)))

    def test_every_saved_line_player_is_included(self):
        ids = {p['id'] for p in self.players}
        for pid, _, _ in self.lines: self.assertIn(pid, ids)

    def test_shape_and_rules(self):
        self.assertEqual(self.through, '2026-12-21')
        markets_for = {'QB': {'pass_yds', 'rush_yds'}, 'RB': {'rush_yds', 'rec_yds', 'receptions'}, 'WR': {'rec_yds', 'receptions'}, 'TE': {'rec_yds', 'receptions'}}
        for p in self.players:
            self.assertEqual(set(p), {'id', 'name', 'team', 'kind', 'markets'})
            self.assertEqual(set(p['markets']), markets_for[p['kind']])
            for card in p['markets'].values():
                dates = [r['date'] for r in card['last5']]
                self.assertLessEqual(len(dates), 5); self.assertEqual(dates, sorted(dates, reverse=True))
                self.assertTrue(all(d < self.asof for d in dates))
                self.assertIn(card['season']['games'], range(len(dates), 18))
                for r in card['last5']: self.assertIn(r['where'], ('home', 'away', 'neutral'))

    def test_q2_default_picks_a_qb_per_team(self):
        teams = {p['team'] for p in self.players if p['kind'] == 'QB'}
        self.assertGreaterEqual(len(teams), 30)


def write_fixture(tmp, stats_rows, games_rows, props):
    cols = PC.STATS_COLUMNS
    with gzip.open(os.path.join(tmp, 's.csv.gz'), 'wt', newline='') as f:
        w = csv.DictWriter(f, cols); w.writeheader()
        for r in stats_rows: w.writerow({c: r.get(c, '0') for c in cols})
    gcols = ['game_id', 'season', 'gameday', 'home_team', 'away_team', 'result', 'location']
    with open(os.path.join(tmp, 'g.csv'), 'w', newline='') as f:
        w = csv.DictWriter(f, gcols); w.writeheader()
        for g in games_rows: w.writerow(g)
    json.dump(dict(props=props), open(os.path.join(tmp, 'p.json'), 'w'))
    return [os.path.join(tmp, n) for n in ('s.csv.gz', 'g.csv', 'p.json')]


def g(gid, day, home, away, result='3', location='Home'):
    return dict(game_id=gid, season='2026', gameday=day, home_team=home, away_team=away, result=result, location=location)


def s(gid, pid='P1', pos='WR', team='AAA', opp='BBB', **kw):
    r = dict(player_id=pid, player_display_name='Test ' + pid, position=pos, team=team, opponent_team=opp, week='1', season_type='REG', game_id=gid)
    r.update({k: str(v) for k, v in kw.items()}); return r


class Edges(NoNetwork):
    def build(self, stats_rows, games_rows, props=(), asof='2026-12-31', teams=('AAA',)):
        return PC.build(*write_fixture(self.tmp(), stats_rows, games_rows, list(props)), asof, set(teams))

    def test_whole_number_line_equal_to_stat_is_push(self):
        games = [g('G1', '2026-11-01', 'AAA', 'BBB')]
        props = [dict(gsis_id='P1', game_id='G1', market='player_receptions', bookmaker='betmgm', line=5, over_odds=-110, under_odds=-110),
                 dict(gsis_id='P1', game_id='G1', market='player_reception_yds', bookmaker='fanduel', line=40.5, over_odds=-110, under_odds=-110)]
        players, _ = self.build([s('G1', receptions=5, receiving_yards=60, targets=7)], games, props)
        m = players[0]['markets']
        self.assertEqual(m['receptions']['last5'][0]['line']['side'], 'Push')
        self.assertIsNone(m['rec_yds']['last5'][0]['line'])   # only BetMGM lines are used

    def test_empty_cell_is_missing_and_zero_stays_zero(self):
        games = [g('G1', '2026-11-01', 'AAA', 'BBB'), g('G2', '2026-11-08', 'BBB', 'AAA')]
        players, _ = self.build([s('G1', receiving_yards='', targets=3), s('G2', receiving_yards=0, targets='')], games)
        rows = players[0]['markets']['rec_yds']['last5']
        self.assertEqual([r['stat'] for r in rows], [0, None])
        self.assertEqual([r['usage']['targets'] for r in rows], [None, 3])
        season = players[0]['markets']['rec_yds']['season']
        self.assertEqual((season['games'], season['total'], season['avg'], season['median']), (1, 0, 0.0, 0))
        self.assertEqual(season['usage']['targets'], 3.0)

    def test_three_games_give_three_rows_and_where(self):
        games = [g('G1', '2026-11-01', 'AAA', 'BBB'), g('G2', '2026-11-08', 'CCC', 'AAA'), g('G3', '2026-11-15', 'AAA', 'DDD', location='Neutral')]
        players, through = self.build([s(x, receiving_yards=10) for x in ('G1', 'G2', 'G3')], games)
        rows = players[0]['markets']['rec_yds']['last5']
        self.assertEqual([(r['gameId'], r['where']) for r in rows], [('G3', 'neutral'), ('G2', 'away'), ('G1', 'home')])
        self.assertEqual(through, '2026-11-15')

    def test_only_final_games_before_asof(self):
        games = [g('G1', '2026-11-01', 'AAA', 'BBB'), g('G2', '2026-11-08', 'AAA', 'BBB', result=''), g('G3', '2026-12-01', 'AAA', 'BBB')]
        players, through = self.build([s(x, receiving_yards=10) for x in ('G1', 'G2', 'G3')], games, asof='2026-12-01')
        self.assertEqual([r['gameId'] for r in players[0]['markets']['rec_yds']['last5']], ['G1'])
        self.assertEqual(through, '2026-11-01')

    def test_half_up_average_and_median(self):
        games = [g('G%d' % i, '2026-11-0%d' % i, 'AAA', 'BBB') for i in range(1, 5)]
        players, _ = self.build([s('G%d' % i, receiving_yards=v) for i, v in zip(range(1, 5), (10, 11, 10, 10))], games)
        season = players[0]['markets']['rec_yds']['season']
        self.assertEqual((season['total'], season['avg'], season['median']), (41, 10.3, 10))
        self.assertEqual(PC.half_up(10.25), 10.3); self.assertEqual(PC.half_up(0.1245, 3), 0.125)


class Builds(NoNetwork):
    def test_past_asof_build_has_no_game_on_or_after_that_day(self):
        data, _ = run_build(self, '2026-12-01')
        self.assertLess(data['playersThrough'], '2026-12-01')
        for p in data['players']:
            for card in p['markets'].values():
                for r in card['last5']: self.assertLess(r['date'], '2026-12-01', p['name'])

    def test_size_growth_under_150kb(self):
        """Spec T3a check 5: app-data.json grows by less than 150 KB (the same day's data without `players`)."""
        data, raw = run_build(self, json.load(open(APP))['asof'], past=False)
        data.pop('players'); data.pop('playersThrough')
        base = len(json.dumps(data, indent=1).encode())
        grow = len(raw) - base
        print('app-data.json: %d bytes, %d without players, grows by %.1f KB' % (len(raw), base, grow / 1024))
        self.assertLess(grow, 150 * 1024, 'players adds %.1f KB (budget 150 KB): ask the Manager' % (grow / 1024))


if __name__ == '__main__':
    unittest.main()
