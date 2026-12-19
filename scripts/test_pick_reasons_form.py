"""Tests for the G1 "How they're doing" panel data (scripts/pick_reasons.py form()). Run: python3 -m pytest scripts/test_pick_reasons_form.py -q

Real committed nflverse games.csv, cut at 2026-11-30 (so a weekly refresh doesn't move the named numbers), plus tiny made-up rows.
No network, zero EndzoneAPI calls. Numbers below were computed from games.csv, not typed from memory.
"""
import json, os, sys, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import pick_reasons as P  # noqa: E402

TEAMS = json.load(open(os.path.join(ROOT, 'app', 'samples', 'app-data.json')))
NAMES = {g[k]: g[k + 'Name'] for g in TEAMS['upcoming'] + TEAMS['lastweek'] for k in ('away', 'home')}
ROWS = [r for r in P.load(os.path.join(ROOT, 'data', 'nflverse', 'games.csv')) if r['gameday'] <= '2026-11-30']
TG = P.team_games(ROWS)
S = {t: P.stats(g) for t, g in TG.items()}


def form(away, home):
    return P.form(dict(away=away, home=home), TG, S, ROWS, NAMES)


def chips(T):
    return ['%s %d–%d %s %s' % (x['res'], x['pf'], x['pa'], x['where'], x['oppName']) for x in T['last5']]


def row(gid, day, a, as_, h, hs, gt='REG', season='2026', loc='Home', stadium='S'):
    return dict(game_id=gid, season=season, game_type=gt, week='1', gameday=day, away_team=a, away_score=as_, home_team=h,
                home_score=hs, result='' if hs == '' else str(int(hs) - int(as_)), location=loc, stadium=stadium)


class Divisions(unittest.TestCase):
    def test_32_unique_codes_8_divisions_of_4(self):
        codes = [t for ts in P.DIVISIONS.values() for t in ts]
        self.assertEqual(len(P.DIVISIONS), 8)
        self.assertTrue(all(len(ts) == 4 for ts in P.DIVISIONS.values()))
        self.assertEqual(len(set(codes)), 32)
        self.assertEqual(set(codes), set(TG), 'every 2026 team is in a division')

    def test_old_codes_map_to_todays_team(self):
        self.assertEqual(P.ALIASES, {'OAK': 'LV', 'SD': 'LAC', 'STL': 'LA'})
        for c in ('OAK', 'SD', 'STL'): self.assertIn(c, P.CITY)


class RealGames(unittest.TestCase):
    def test_lions_at_falcons(self):
        f = form('DET', 'ATL')
        d, a = f['away'], f['home']
        self.assertEqual((d['record'], d['homeRec'], d['awayRec'], d['neutralRec'], d['pf'], d['pa']), ('8–3', '5–1', '2–2', '1–0', 29.4, 23.5))
        self.assertEqual(d['div'], dict(name='NFC North', place=2, tied=True, of=4))
        self.assertEqual((a['record'], a['homeRec'], a['awayRec'], a['neutralRec'], a['pf'], a['pa']), ('3–8', '1–4', '2–3', '0–1', 19.5, 26.0))
        self.assertEqual(a['div'], dict(name='NFC South', place=2, tied=True, of=4))
        self.assertEqual(chips(d), ['L 35–39 vs Bears', 'W 31–21 vs Buccaneers', 'W 35–10 neutral Patriots', 'W 19–9 at Dolphins', 'W 19–15 vs Vikings'])
        self.assertEqual(chips(a), ['L 14–28 at Vikings', 'L 13–35 vs Chiefs', 'L 17–34 neutral Bengals', 'L 0–16 at Buccaneers', 'W 29–20 vs 49ers'])
        self.assertEqual([(m['date'], m['away'], m['awayScore'], m['home'], m['homeScore'], m['city'], m['neutral'], m['playoff']) for m in f['meetings']],
                         [('2023-09-24', 'ATL', 6, 'DET', 20, 'Detroit', False, False), ('2021-12-26', 'DET', 16, 'ATL', 20, 'Atlanta', False, False),
                          ('2020-10-25', 'DET', 23, 'ATL', 22, 'Atlanta', False, False)])

    def test_jaguars_at_bears(self):
        f = form('JAX', 'CHI')
        j, c = f['away'], f['home']
        self.assertEqual((j['record'], j['homeRec'], j['awayRec'], j['neutralRec'], j['pf'], j['pa']), ('8–3', '4–0', '3–2', '1–1', 29.5, 17.0))
        self.assertEqual(j['div'], dict(name='AFC South', place=1, tied=False, of=4))
        self.assertEqual((c['record'], c['homeRec'], c['awayRec'], c['neutralRec'], c['pf'], c['pa']), ('9–2', '5–1', '4–1', None, 27.4, 21.1))
        self.assertEqual(c['div'], dict(name='NFC North', place=1, tied=False, of=4))
        self.assertEqual(chips(j), ['W 37–20 vs Titans', 'L 18–23 at Giants', 'W 40–23 at Titans', 'W 33–10 at Ravens', 'W 42–7 vs Colts'])
        self.assertEqual(chips(c), ['W 39–35 at Lions', 'W 21–13 vs Saints', 'W 27–24 vs Buccaneers', 'W 34–17 at Seahawks', 'W 30–24 vs Patriots'])
        m = f['meetings']
        self.assertEqual([(x['date'], x['awayScore'], x['homeScore']) for x in m], [('2024-10-13', 16, 35), ('2020-12-27', 41, 17), ('2016-10-16', 17, 16)])
        self.assertTrue(m[0]['neutral'])
        self.assertEqual(m[0]['stadium'], 'Tottenham Stadium')

    def test_tie_counts_half_and_shows_third_number(self):
        self.assertEqual(S['NYG']['record'], '7–3–1')
        self.assertEqual(S['WAS']['record'], '5–5–1')
        self.assertEqual(P.division_place('WAS', TG), dict(name='NFC East', place=2, tied=False, of=4), 'WAS .500 is ahead of DAL 5–7')

    def test_old_code_meeting_maps_and_keeps_that_days_city(self):
        m = form('LAC', 'TB')['meetings']
        old = [x for x in m if x['date'] == '2016-12-04'][0]
        self.assertEqual((old['away'], old['home'], old['city']), ('TB', 'LAC', 'San Diego'))

    def test_why_bullet_home_record_leaves_out_neutral_games(self):
        texts = [t for t, _ in P.football(dict(code='ATL', n='Falcons'), dict(code='DET', n='Lions'), S, True)]
        self.assertIn('Watch out: Falcons are only 1–4 at home this season.', texts)

    def test_records_through(self):
        # Games before the as-of day only (same rule as team_games): Nov 29's own games aren't counted on Nov 29.
        self.assertEqual(P.records_through(ROWS, '2026-12-01'), '2026-11-30')
        self.assertEqual(P.records_through(ROWS, '2026-11-30'), '2026-11-29', 'Monday night game on the as-of day left out')
        self.assertEqual(P.records_through(ROWS, '2026-11-29'), '2026-11-27')
        self.assertIsNone(P.records_through(ROWS, '2026-01-01'))


class MadeUp(unittest.TestCase):
    def test_rank_by_win_pct_not_wins_ties_share_a_place_no_games_is_none(self):
        P.DIVISIONS['ZZZ Test'] = ['AAA', 'BBB', 'CCC', 'DDD']
        try:
            rows = [row('1', '2026-09-10', 'AAA', '10', 'BBB', '20'), row('2', '2026-09-17', 'AAA', '10', 'CCC', '20'),
                    row('3', '2026-09-24', 'AAA', '30', 'DDD', '20'), row('4', '2026-10-01', 'AAA', '30', 'BBB', '20'),
                    row('5', '2026-10-08', 'CCC', '7', 'DDD', '7', loc='Neutral', stadium='Wembley Stadium')]
            tg = P.team_games(rows)
            # AAA 2–2 (more wins, .500); BBB 1–1 (.500); CCC 1–0–1 (.750); DDD 0–1–1 (.250)
            self.assertEqual(P.division_place('CCC', tg)['place'], 1)
            self.assertEqual([P.division_place(t, tg)['place'] for t in ('AAA', 'BBB')], [2, 2])
            self.assertTrue(P.division_place('AAA', tg)['tied'])
            self.assertEqual(P.division_place('DDD', tg), dict(name='ZZZ Test', place=4, tied=False, of=4))
            s = {t: P.stats(g) for t, g in tg.items()}
            f = P.form(dict(away='CCC', home='EEE'), tg, s, rows, {'DDD': 'Delta Ds'})
            self.assertIsNone(f['home'], 'no final games: null')
            self.assertEqual(f['meetings'], [])
            self.assertEqual(f['away']['neutralRec'], '0–0–1')
            self.assertEqual(f['away']['last5'][0]['where'], 'neutral')
            self.assertEqual(P.last5_text(tg['CCC'], {'DDD': 'Delta Ds'})[0], 'T 7–7 vs Ds (neutral site)')
        finally:
            del P.DIVISIONS['ZZZ Test']

    def test_meetings_newest_first_max_3_playoffs_counted_unfinished_left_out(self):
        rows = [row('a', '2001-09-09', 'OAK', '10', 'KC', '20'), row('b', '2005-01-09', 'KC', '3', 'OAK', '3', gt='WC'),
                row('c', '2010-09-12', 'KC', '30', 'OAK', '10'), row('d', '2021-09-12', 'LV', '24', 'KC', '17'),
                row('e', '2026-12-25', 'KC', '', 'LV', '')]
        m = P.meetings('LV', 'KC', rows)
        self.assertEqual([x['date'] for x in m], ['2021-09-12', '2010-09-12', '2005-01-09'])
        self.assertEqual([x['city'] for x in m], ['Kansas City', 'Oakland', 'Oakland'])
        self.assertEqual(m[2]['playoff'], True)
        self.assertEqual({x['home'] for x in m} | {x['away'] for x in m}, {'LV', 'KC'})


class AsOf(unittest.TestCase):
    """team_games(as_of=...) counts only games played before the as-of day (Reviewer follow-up 2026-12-06)."""
    def test_no_as_of_keeps_every_final_game(self):
        self.assertEqual(P.team_games(ROWS, as_of=None), TG)

    def test_game_on_or_after_as_of_day_left_out(self):
        rows = [row('1', '2026-09-10', 'AAA', '10', 'BBB', '20'), row('2', '2026-09-17', 'AAA', '30', 'BBB', '20'),
                row('3', '2026-09-24', 'AAA', '30', 'BBB', '20')]
        self.assertEqual(len(P.team_games(rows)['AAA']), 3)
        tg = P.team_games(rows, as_of='2026-09-17')
        self.assertEqual([x['date'] for x in tg['AAA']], ['2026-09-10'], 'the as-of day itself is not counted yet')
        self.assertEqual(P.stats(tg['BBB'])['record'], '1–0')
        self.assertEqual(P.team_games(rows, as_of='2026-09-10'), {}, 'nothing played before the first game day')

    def test_rebuilding_nov_29_today_matches_the_frozen_nov_29_file(self):
        # fixtures/reasons-2026-11-29/games.csv is games.csv as it was on Nov 29 (that day's games not yet final).
        # Today's games.csv has more scores in it; capped at Nov 29 it must give the very same season numbers.
        frozen = P.load(os.path.join(ROOT, 'app', 'test', 'fixtures', 'reasons-2026-11-29', 'games.csv'))
        today = P.load(os.path.join(ROOT, 'data', 'nflverse', 'games.csv'))
        then = P.team_games(frozen)
        self.assertNotEqual(P.team_games(today), then, 'today has games the Nov 29 file did not')
        now = P.team_games(today, as_of='2026-11-29')
        self.assertEqual(now, then)
        names = {t: t for t in now}
        for t in then:
            self.assertEqual(P.team_form(t, now, {}, names), P.team_form(t, then, {}, names), t)


    def test_records_through_is_the_newest_game_counted(self):
        today = P.load(os.path.join(ROOT, 'data', 'nflverse', 'games.csv'))
        for day in ('2026-11-29', '2026-11-30', '2026-12-01', '2026-12-07'):
            counted = [x['date'] for gs in P.team_games(today, as_of=day).values() for x in gs]
            self.assertEqual(P.records_through(today, day), max(counted), day)

    def test_empty_as_of_is_none_and_dates_are_cut_to_the_day(self):
        import datetime
        self.assertEqual(P.team_games(ROWS, as_of=''), TG)
        self.assertEqual(P.records_through(ROWS, ''), P.records_through(ROWS, None))
        want = P.team_games(ROWS, as_of='2026-11-29')
        for d in (datetime.date(2026, 11, 29), datetime.datetime(2026, 11, 29, 23, 59), '2026-11-29T18:00:00Z', '2026-11-29 23:59'):
            self.assertEqual(P.team_games(ROWS, as_of=d), want, repr(d))
            self.assertEqual(P.records_through(ROWS, d), '2026-11-27', repr(d))


class AppData(unittest.TestCase):
    def test_every_upcoming_game_has_form_and_the_date_line(self):
        self.assertEqual(TEAMS['recordsThrough'], P.records_through(P.load(os.path.join(ROOT, 'data', 'nflverse', 'games.csv')), TEAMS['asof']))
        for g in TEAMS['upcoming']:
            self.assertIn('form', g, g['id'])
            self.assertLessEqual(len(g['form']['meetings']), 3)


if __name__ == '__main__':
    unittest.main()
