"""Tess's checks for T14: the saved picks never change, rebuilding the day of the game shows no results, and a result
that doesn't match a saved pick stops the build without touching the app data.
Run: python3 -m pytest scripts/test_forward_results_tess.py -q"""
import hashlib, json, shutil, subprocess, sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
SNAP = 'data/snapshots/2026_12_DEN_PIT-graded-receiving.json'
GRADES = 'data/results/2026_12_DEN_PIT-receiving-grades.json'
APP = 'app/samples/app-data.json'


@pytest.fixture
def copy(tmp_path):
    """A throwaway clone with this folder's scripts and data on top."""
    to = tmp_path / 'c'
    subprocess.run(['git', 'clone', '-q', 'file://' + str(ROOT), str(to)], check=True, capture_output=True)
    for d in ('scripts', 'data'):
        shutil.copytree(ROOT / d, to / d, dirs_exist_ok=True, ignore=shutil.ignore_patterns('__pycache__'))
    return to


def run(to, day):
    return subprocess.run([sys.executable, 'scripts/build_app_data.py', day], cwd=to, capture_output=True, text=True)


def test_saved_picks_are_the_bytes_committed_before_kickoff():
    p = subprocess.run(['git', 'show', '82f98e3138b81c88e76dd9bd34389f841126ecf5:' + SNAP], cwd=ROOT, capture_output=True)
    if p.returncode:
        pytest.skip('this copy of the repo has no history that far back')
    assert p.stdout == (ROOT / SNAP).read_bytes()


def test_rebuilding_game_day_shows_no_results_and_the_next_day_does(copy):
    assert run(copy, '2026-11-27').returncode == 0
    r = json.loads((copy / APP).read_text(encoding='utf-8'))['results']
    assert len(r['forward']) == 8 and {p['status'] for p in r['forward']} == {'waiting'}
    assert not any(k in p for p in r['forward'] for k in ('result', 'actual', 'profit', 'note'))
    assert (r['forwardSummary']['waiting'], r['forwardSummary']['won'], r['forwardSummary']['lost'], r['forwardSummary']['profit']) == (8, 0, 0, 0)
    assert run(copy, '2026-11-28').returncode == 0
    r = json.loads((copy / APP).read_text(encoding='utf-8'))['results']
    assert (r['forwardSummary']['waiting'], r['forwardSummary']['won'], r['forwardSummary']['profit']) == (0, 4, -35.45)


@pytest.mark.parametrize('field,value', [('line', 41.5), ('odds', -110), ('side', 'OVER'), ('player', 'Made Up')])
def test_mismatch_stops_the_whole_build_with_a_clear_error(copy, field, value):
    g = json.loads((copy / GRADES).read_text(encoding='utf-8'))
    g['picks'][0][field] = value
    (copy / GRADES).write_text(json.dumps(g), encoding='utf-8')
    before = hashlib.sha256((copy / APP).read_bytes()).digest()
    p = run(copy, '2026-12-16')
    assert p.returncode != 0
    assert 'no saved pick has that same player, side, line and odds' in p.stderr
    assert hashlib.sha256((copy / APP).read_bytes()).digest() == before
