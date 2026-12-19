"""Tests for scripts/forward_results.py (T14): results only land on exactly the pick that was saved.
Run: python3 -m pytest scripts/test_forward_results.py -q"""
import copy, json, sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'scripts'))
from forward_results import SAVED_TESTED, SAVED_WEATHER, load_grades, merge, record_line, summary, weather_line  # noqa: E402

SNAP = ROOT / 'data/snapshots/2026_12_DEN_PIT-graded-receiving.json'
GRADES = ROOT / 'data/results/2026_12_DEN_PIT-receiving-grades.json'
APP = ROOT / 'app/samples/app-data.json'


def saved():
    return [p for p in json.loads(SNAP.read_text(encoding='utf-8'))['picks'] if p['grade'] != 'PASS']


def grades():
    return json.loads(GRADES.read_text(encoding='utf-8'))


def test_app_data_has_the_graded_results_and_the_saved_reasons():
    app = json.loads(APP.read_text(encoding='utf-8'))['results']
    fields = ('player', 'side', 'line', 'odds', 'grade')
    assert [[p[k] for k in fields + ('why', 'watch')] for p in app['forward']] == [[p[k] for k in fields + ('why', 'watch')] for p in saved()]
    got = {p['player']: (p['result'], p['actual'], p['profit']) for p in app['forward']}
    assert got == {g['player']: (g['result'], g['actual'], g['profit']) for g in grades()['picks']}
    for k in ('picks', 'won', 'lost', 'pushes', 'voids', 'profit'):
        assert app['forwardSummary'][k] == grades()['summary'][k]
    note = next(p['note'] for p in app['forward'] if p['player'] == 'Darnell Washington')
    assert note == 'He played 37 offense snaps but had no catches, so the pick counts.'


def test_order_does_not_matter_and_nothing_is_edited():
    s, g = saved(), grades()
    g['picks'].reverse()
    before = copy.deepcopy((s, g))
    assert [p['player'] for p in merge(s, g)] == [p['player'] for p in s]
    assert (s, g) == before


@pytest.mark.parametrize('field,value', [('player', 'Someone Else'), ('side', 'PUSH'), ('line', 43.5), ('odds', -112)])
def test_any_difference_stops_the_build(field, value):
    g = grades()
    g['picks'][0][field] = value
    with pytest.raises(ValueError, match='no saved pick has that same player, side, line and odds'):
        merge(saved(), g)


def test_twice_or_unknown_result_stops_the_build():
    g = grades()
    g['picks'].append(g['picks'][0])
    with pytest.raises(ValueError, match='twice'):
        merge(saved(), g)
    g = grades()
    g['picks'][0]['result'] = 'WON'
    with pytest.raises(ValueError, match='Unknown result'):
        merge(saved(), g)


def test_no_file_or_no_entry_is_waiting(tmp_path):
    assert load_grades(str(tmp_path / 'none.json'), '2026-12-15') is None
    out = merge(saved(), None)
    assert {p['status'] for p in out} == {'waiting'} and not any('result' in p for p in out)
    s = summary(out)
    assert (s['waiting'], s['won'], s['lost'], s['profit']) == (8, 0, 0, 0)
    g = grades()
    del g['picks'][0]
    out = merge(saved(), g)
    assert [p['status'] for p in out] == ['waiting'] + ['graded'] * 7
    s = summary(out)
    assert (s['waiting'], s['won'], s['lost'], s['profit']) == (1, 4, 3, 64.55)


def test_rebuilding_a_day_before_the_final_shows_no_results():
    assert load_grades(str(GRADES), '2026-11-27') is None
    assert load_grades(str(GRADES), '2026-11-28')['game'] == '2026_12_DEN_PIT'


def test_weather_line_points_to_the_live_forecast_only_before_the_game_is_over():
    live, over = weather_line(SAVED_WEATHER, False), weather_line(SAVED_WEATHER, True)
    assert live == 'Outdoor game: the live forecast is on the Games tab and updates automatically.'
    assert over == "This was an outdoor game. It's over, so there's no live forecast to show."
    assert weather_line('Capped at B.', True) == weather_line('Capped at B.', False) == 'Capped at B.'
    assert any(SAVED_WEATHER in p['watch'] for p in saved())  # the saved picks still use the wording we replace


def test_record_line_says_the_40_bets_were_not_new_and_only_changes_that_wording():
    assert record_line(SAVED_TESTED) == SAVED_TESTED + ' (all 40 were reused from an earlier test, so none are new)'
    assert record_line('Another record') == 'Another record' and record_line(None) is None
    assert {p['tested_record'] for p in saved()} == {SAVED_TESTED}  # the saved picks file keeps its own wording
    shown = [p['graded']['tested'] for p in json.loads(APP.read_text(encoding='utf-8'))['realProps']['props'] if 'graded' in p]
    assert shown and set(shown) == {record_line(SAVED_TESTED)}
