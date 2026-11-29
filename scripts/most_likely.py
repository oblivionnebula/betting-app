"""How often the moneyline favorite won, by the favorite's price (Nebula, 2026-11-29: "Most likely" picks).
Free nflverse games.csv only, 0 credits. Regular season 2016-2025, both moneylines posted, no tie.
Favorite = the side with the shorter (more negative) moneyline; equal prices (pick'em) are skipped.
Money = average profit per $100 bet on the favorite at its actual closing price.
Usage: python3 scripts/most_likely.py [path/to/games.csv]   -> prints JSON"""
import csv, json, sys

FIRST, LAST = 2016, 2025
# (label, highest price, lowest price) on the favorite's American odds. "All favorites" is the three together.
BUCKETS = [('−300 or bigger', -300, None), ('−200 to −299', -200, -299), ('−100 to −199', -100, -199)]


def num(x):
    try: return float(x)
    except (TypeError, ValueError): return None


def favorite(away_ml, home_ml):
    """(price, side) of the shorter moneyline, or None for equal prices."""
    if away_ml == home_ml: return None
    return (away_ml, 'AWAY') if away_ml < home_ml else (home_ml, 'HOME')


def bucket_of(price):
    for label, hi, lo in BUCKETS:
        if price <= hi and (lo is None or price >= lo): return label
    return None


def profit(price, won):
    if not won: return -100.0
    return 100.0 * 100 / -price if price < 0 else float(price)


def buckets(path='data/nflverse/games.csv'):
    rows = {label: [] for label, _, _ in BUCKETS}
    for r in csv.DictReader(open(path)):
        if r['game_type'] != 'REG' or not (FIRST <= int(r['season']) <= LAST): continue
        a, h, res = num(r['away_moneyline']), num(r['home_moneyline']), num(r['result'])
        if a is None or h is None or res is None or res == 0: continue
        fav = favorite(a, h)
        if not fav: continue
        label = bucket_of(fav[0])
        if not label: continue
        won = res > 0 if fav[1] == 'HOME' else res < 0  # nflverse result = home score - away score
        rows[label].append((fav[0], won))
    rows['All favorites'] = [x for label, _, _ in BUCKETS for x in rows[label]]
    out = []
    for label, hi, lo in BUCKETS + [('All favorites', -100, None)]:
        b = rows[label]; n = len(b); w = sum(1 for _, won in b if won)
        out.append(dict(label=label, max=hi, min=lo, games=n, won=w,
                        winPct=round(w / n * 100, 1) if n else None,
                        per100=round(sum(profit(p, won) for p, won in b) / n, 2) if n else None))
    return dict(seasons='%d–%d' % (FIRST, LAST), source='NFL %d–%d, closing prices, free nflverse data' % (FIRST, LAST), buckets=out)


if __name__ == '__main__':
    print(json.dumps(buckets(*sys.argv[1:2]), indent=1, ensure_ascii=False))
