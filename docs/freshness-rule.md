# Freshness rule (proposal — for Nebula's review)

**Status:** proposed by the team on 2026-11-27. Not yet approved by Nebula. Code: `app/src/freshness.js`.

A price is only judged when it is fresh. If it isn't, the card says **Pass** and gives the reason. No edge is shown for a Pass on price grounds.

## The rule
A price is **stale** (→ Pass) if any of these is true:
1. There is no price (`american_odds` is null).
2. It is an opening, closing, or historical price, not a current one.
3. We don't know when it was captured.
4. It was captured at or after kickoff.
5. The game has already started.
6. It is **more than 12 hours old**.
7. Its capture time is more than an hour later than "now" (the data or the device clock is off).

Separately, a price that isn't from BetMGM is also a Pass, with the reason "No BetMGM price".

## What "now" means
- **The built-in demo** (the "Load demo" button): "now" is frozen at the demo's `generated_at` time, so the examples look the same every day.
- **Anything pasted or imported:** "now" is the clock on the device viewing the app, even if the file says `"status": "demo"`. So a snapshot from last week will show its prices as stale. A file can't switch off this check by calling itself a demo.

## Questions for Nebula
- Is 12 hours the right limit? (Lines can move a lot on game day; a shorter limit like 3 hours on game day may be safer.)
- Should a fresh price from another book ever get a verdict when BetMGM is missing, or always Pass (current behavior)?
