"""Download free NFL data from nflverse (open data, github.com/nflverse/nflverse-data).
Usage: python3 scripts/fetch_nflverse.py 2026
Saves: data/nflverse/stats_player_week_<season>.csv.gz  (weekly player stats incl. targets)
       data/nflverse/games.csv                             (schedule, scores, spread/total/moneyline, roof, temp, wind)
       data/nflverse/injuries_<season>.csv                 (weekly injury report; football read shows Out/Doubtful
                                                            as notes only. Skipped if not published for the season.)
No API key, no credits."""
import sys, urllib.request, urllib.error, os
season = sys.argv[1] if len(sys.argv) > 1 else "2026"
base = "https://github.com/nflverse/nflverse-data/releases/download"
files = {f"stats_player_week_{season}.csv.gz": f"{base}/stats_player/stats_player_week_{season}.csv.gz",
         "games.csv": f"{base}/schedules/games.csv",
         f"injuries_{season}.csv": f"{base}/injuries/injuries_{season}.csv"}
optional = {f"injuries_{season}.csv"}
os.makedirs("data/nflverse", exist_ok=True)
for name, url in files.items():
    try:
        urllib.request.urlretrieve(url, f"data/nflverse/{name}")
    except urllib.error.HTTPError as e:
        if name not in optional:
            raise
        print("skipped", name, f"(not available: HTTP {e.code})")
        continue
    print("saved", name, os.path.getsize(f"data/nflverse/{name}"), "bytes")
