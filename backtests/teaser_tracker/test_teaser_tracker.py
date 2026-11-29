"""Unit tests for the H1 teaser tracker. Run: python3 -m pytest backtests/teaser_tracker -q"""
import csv, os, sys
from datetime import datetime, timezone
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import teaser_tracker as tt


def game(gid, spread, total, home='HOM', away='AWY', week='13', gtype='REG', day='2026-12-06', time='13:00', hs='', as_=''):
    return dict(game_id=gid, season='2026', week=week, game_type=gtype, gameday=day, gametime=time, home_team=home,
                away_team=away, spread_line=spread, total_line=total, home_score=hs, away_score=as_)


# ---- qualifying filter ----
def test_home_favorite_qualifies():
    q = tt.qualify(game('g', '7.5', '44'))
    assert q == dict(team='HOM', side='fav', line=-7.5, teased=-1.5, total=44.0)


def test_away_favorite_and_dog_edges():
    assert tt.qualify(game('g', '-8.5', '49'))['team'] == 'AWY'          # total exactly 49 allowed
    assert tt.qualify(game('g', '-8.5', '49'))['teased'] == -2.5
    q = tt.qualify(game('g', '2.5', '40'))                                  # home fav by 2.5 -> away dog +2.5
    assert (q['team'], q['side'], q['line'], q['teased']) == ('AWY', 'dog', 2.5, 8.5)
    q = tt.qualify(game('g', '-1.5', '40'))                                 # away fav by 1.5 -> home dog +1.5
    assert (q['team'], q['side'], q['teased']) == ('HOM', 'dog', 7.5)


def test_non_qualifying():
    assert tt.qualify(game('g', '8.5', '49.5')) is None   # total too high
    assert tt.qualify(game('g', '7', '40')) is None
    assert tt.qualify(game('g', '9', '40')) is None
    assert tt.qualify(game('g', '1', '40')) is None
    assert tt.qualify(game('g', '3', '40')) is None
    assert tt.qualify(game('g', '', '40')) is None        # missing line
    assert tt.qualify(game('g', '8', '')) is None         # missing total
    assert tt.qualify(game('g', '8', '40', gtype='WC')) is None  # playoffs


# ---- pairing ----
def test_pairing_by_kickoff_with_unpaired_leftover():
    legs = [dict(game_id='c', kickoff='2026-12-06T21:25:00+00:00'), dict(game_id='a', kickoff='2026-12-06T18:00:00+00:00'),
            dict(game_id='b', kickoff='2026-12-06T18:00:00+00:00')]
    p = tt.pair_legs(legs)
    assert [(x['game_id'], y and y['game_id']) for x, y in p] == [('a', 'b'), ('c', None)]
    assert tt.pair_legs([]) == []


# ---- grading ----
def test_leg_results():
    assert tt.leg_result(24, 20, -2.5) == 'cover'   # fav won by 4 vs -2.5
    assert tt.leg_result(21, 20, -1.5) == 'miss'
    assert tt.leg_result(22, 20, -2.0) == 'push'
    assert tt.leg_result(14, 22, 8.0) == 'push'     # dog lost by 8 at +8
    assert tt.leg_result(14, 21, 7.5) == 'cover'


def test_ticket_results_and_pl():
    assert tt.ticket_result('cover', 'cover') == 'win'
    assert tt.ticket_result('cover', 'miss') == 'loss'
    assert tt.ticket_result('push', 'cover') == 'push'
    assert tt.ticket_result('push', 'miss') == 'loss'
    assert tt.ticket_result('push', 'push') == 'push'
    assert tt.ticket_pl('win') == (83.33, 76.92)
    assert tt.ticket_pl('loss') == (-100.0, -100.0)
    assert tt.ticket_pl('push') == (0.0, 0.0)


def test_break_evens():
    assert round(tt.BE120, 4) == 0.7385 and round(tt.BE130, 4) == 0.7518


# ---- end to end: log, line move, no duplicates, grade, report ----
def test_end_to_end(tmp_path):
    lp, tp, rp = str(tmp_path / 'log.csv'), str(tmp_path / 'tickets.csv'), str(tmp_path / 'R.md')
    G = {g['game_id']: g for g in [
        game('g1', '8', '44', home='A', away='B', time='13:00'),
        game('g2', '-2', '41', home='C', away='D', time='13:00'),
        game('g3', '7.5', '48', home='E', away='F', time='16:25'),
        game('g4', '3', '40', home='G', away='H', time='16:25'),  # not qualifying
        game('g5', '8', '44', home='I', away='J', time='09:00', day='2026-12-01'),  # already kicked off
    ]}
    now = datetime(2026, 12, 2, 12, tzinfo=timezone.utc)
    log, tickets = tt.cmd_log(13, games=G, now=now, log_path=lp, tickets_path=tp, quiet=True)
    assert [r['game_id'] for r in log] == ['g1', 'g2', 'g3']
    assert [(t['leg1_game_id'], t['leg2_game_id'], t['ticket_result']) for t in tickets] == [('g1', 'g2', ''), ('g3', '', 'unpaired')]
    # line moves: g1 to 8.5 (still qualifies), g3 moves to 7 (drops out); rerun must not duplicate
    G['g1']['spread_line'] = '8.5'; G['g3']['spread_line'] = '7'
    log, tickets = tt.cmd_log(13, games=G, now=now, log_path=lp, tickets_path=tp, quiet=True)
    r1 = [r for r in log if r['game_id'] == 'g1'][0]
    assert len(log) == 3 and r1['line_at_log'] == '-8.5' and r1['first_seen_line'] == '-8' and r1['teased_line'] == '-2.5'
    assert [r['status'] for r in log] == ['active', 'active', 'dropped']
    assert len(tickets) == 1
    # after kickoff a line change is ignored
    later = datetime(2026, 12, 6, 19, tzinfo=timezone.utc)
    G['g1']['spread_line'] = '9.5'
    log, _ = tt.cmd_log(13, games=G, now=later, log_path=lp, tickets_path=tp, quiet=True)
    assert [r for r in log if r['game_id'] == 'g1'][0]['line_at_log'] == '-8.5'
    # grade: g1 home A wins 23-20 (+3 vs -2.5 cover); g2 home dog C loses 13-21 (-8 +8 = push) -> ticket push
    G['g1'].update(home_score='23', away_score='20'); G['g2'].update(home_score='13', away_score='21')
    log, tickets = tt.cmd_grade(13, games=G, now=later, log_path=lp, tickets_path=tp, quiet=True)
    assert {r['game_id']: r['leg_result'] for r in log if r['status'] == 'active'} == {'g1': 'cover', 'g2': 'push'}
    assert tickets[0]['ticket_result'] == 'push' and tickets[0]['pl_120'] == '0.00'
    s = tt.cmd_report(log_path=lp, tickets_path=tp, report_path=rp, now=later, quiet=True)
    assert (s['W'], s['L'], s['P'], s['tP'], s['dropped']) == (1, 0, 1, 1, 1)
    assert s['clv'] == 0.75  # g1 first seen -8, closed -9.5 -> +1.5; g2 +2 vs +2 -> 0; mean 0.75
    assert os.path.exists(rp)
