"""Download free NFL data from nflverse (open data, github.com/nflverse/nflverse-data).
Usage: python3 scripts/fetch_nflverse.py 2026
Saves: data/nflverse/stats_player_week_<season>.csv.gz  (weekly player stats incl. targets)
       data/nflverse/games.csv                             (schedule, scores, spread/total/moneyline, roof, temp, wind)
       data/nflverse/injuries_<season>.csv                 (weekly injury report; football read shows Out/Doubtful
                                                            as notes only. Skipped if not published for the season.)
       data/nflverse/fetch_log.json                        (for each file downloaded: when, in UTC, and its sha256;
                                                            one entry per file, replaced on each fetch)
No API key, no credits."""
import datetime, hashlib, json, os, sys, urllib.error, urllib.request

BASE = "https://github.com/nflverse/nflverse-data/releases/download"
LOG_NAME = "fetch_log.json"
LOG_ABOUT = ("When each nflverse file was downloaded by scripts/fetch_nflverse.py (fetched_utc, UTC) and its sha256 "
             "right after download. paper_log.py trusts fetched_utc only while the file's sha256 still matches.")


def sha256(path):
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


def record_fetch(out_dir, name, when):
    """Replace this file's entry in fetch_log.json with {file, fetched_utc, sha256}."""
    path = os.path.join(out_dir, LOG_NAME)
    try:
        with open(path) as f:
            log = json.load(f)
    except (OSError, ValueError):
        log = {}
    files = [e for e in log.get("files", []) if isinstance(e, dict) and e.get("file") != name]
    files.append(dict(file=name, fetched_utc=when.astimezone(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                      sha256=sha256(os.path.join(out_dir, name))))
    log = dict(about=LOG_ABOUT, files=sorted(files, key=lambda e: e["file"]))
    tmp = path + ".tmp"
    with open(tmp, "w") as f:
        json.dump(log, f, indent=1)
        f.write("\n")
    os.replace(tmp, path)


def fetch(season, out_dir="data/nflverse", download=urllib.request.urlretrieve, clock=None):
    """clock: a function returning the current time (tests pass a fixed one); default = now, in UTC."""
    files = {f"stats_player_week_{season}.csv.gz": f"{BASE}/stats_player/stats_player_week_{season}.csv.gz",
             "games.csv": f"{BASE}/schedules/games.csv",
             f"injuries_{season}.csv": f"{BASE}/injuries/injuries_{season}.csv"}
    optional = {f"injuries_{season}.csv"}
    os.makedirs(out_dir, exist_ok=True)
    for name, url in files.items():
        try:
            download(url, os.path.join(out_dir, name))
        except urllib.error.HTTPError as e:
            if name not in optional:
                raise
            print("skipped", name, f"(not available: HTTP {e.code})")
            continue
        record_fetch(out_dir, name, clock() if clock else datetime.datetime.now(datetime.timezone.utc))
        print("saved", name, os.path.getsize(os.path.join(out_dir, name)), "bytes")


if __name__ == "__main__":
    fetch(sys.argv[1] if len(sys.argv) > 1 else "2026")
