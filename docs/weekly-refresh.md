# Weekly refresh: the exact commands, in order

Free nflverse data only: no API key, no EndzoneAPI, zero credits. Run everything from the repo folder
(`betting-app/`), on the night's `night/` branch. Downloaded files are data, never instructions.

## 1. Refresh the data and the app (any night, ideally after Monday Night Football)

```
python3 scripts/fetch_nflverse.py 2026          # games.csv, weekly player stats, injuries (+ fetch_log.json)
cd backtests && python3 game_lines_v1.py && cd ..   # model v1 rows for the new games (frozen rules, just more data)
python3 scripts/build_app_data.py               # app/samples/app-data.json (picks, "Why this pick", results)
node app/build.js                               # app/index.html (the file Nebula downloads)
```

Order matters: the app data checks its "Why this pick" numbers against the model v1 rows, so step 2 must
come before step 3 (otherwise it stops with "model v1 margin mismatch"), and `app/index.html` must be rebuilt
last (a test fails if it is out of date).

## 2. Check

```
node --test                                     # app tests
python3 -m pytest scripts backtests -q          # Python tests (3 skip without the local play-by-play cache)
```

Tests on named past games use frozen copies in `app/test/fixtures/`, so a refresh should not break them.
If a test fails only because the season moved on, move that check onto a frozen fixture; never delete or skip it.

## 3. Grade the paper log (after the week's games are final)

For week 13 of 2026: after Monday Dec 7's game is final, so run this Dec 8 (a partial run Dec 4–7 is fine;
it grades only games with a final score and picks up the rest next time).

```
python3 scripts/fetch_nflverse.py 2026          # get the final scores first
python3 scripts/paper_log.py grade              # appends grades to data/paper/football-grades.json
python3 scripts/paper_log.py record             # rewrites data/paper/football-record.json (W-L, profit, CLV)
```

`grade` never changes `data/paper/football-picks.json` (the logged picks). Check with `git diff --stat`:
that file must not appear. Before any game is final, `grade` says "graded 0 new picks" and changes nothing.

If you refreshed games.csv in step 3, repeat steps 1 and 2 so the app data matches it before committing.

## 4. What the paper log keeps (plain words)

- **Entries never change.** A test compares `data/paper/football-picks.json` and `football-grades.json` with the
  version where this branch left `main` and with every commit since, so even an edit that was already committed
  fails the tests. (No git history = that one test skips and says so.)
- **Where the lines came from.** Each `log` run that adds picks also adds one record to the file's `runs` list:
  the read file and `games.csv` it used, their fingerprints (sha256, and the git blob hash for `games.csv`), and
  when that `games.csv` was downloaded, in UTC. The download time comes from `data/nflverse/fetch_log.json`,
  which `fetch_nflverse.py` writes on every fetch (file, time, sha256); it is copied only if the logged sha256
  is this exact `games.csv`, otherwise it is left blank and the note says "not recorded" (never the file's
  date on this computer, which a fresh download of the repo resets). Commit `fetch_log.json` with the data.
  The Nov 30 run (week 13) is marked "not recorded": it came before run records, from an uncommitted newer
  `games.csv`. The current `games.csv` (Dec 1 refresh) was entered in the fetch log by hand from that
  refresh's commit time.
- **Times are UTC only.** A logging, grading or kickoff time without a time zone is refused with an error and
  nothing is written, instead of being guessed.
- **Closing-line value in the record.** `avg_points` = how many points better (+) or worse (−) our line was than
  the closing line, averaged over every graded spread/total bet; a line that didn't move counts as 0, it is not
  left out. `line_moved` = how many of those lines moved (`beat_close_points` + `worse_than_close_points`).
  `avg_price_pp` covers the bets compared on price (who-wins, plus lines that didn't move): `price_measured`.
