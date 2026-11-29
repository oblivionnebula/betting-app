# For the Streets – Betting Lab (app)

## How to try it (no Terminal needed)
1. On GitHub, switch to the branch for the night (for example `night/2026-11-27`).
2. Open the `app` folder, then click `index.html`.
3. Click the **Download raw file** button (the down-arrow icon at the top right of the file).
4. Find the downloaded `index.html` and double-click it. It opens in your browser.

Everything on screen is **demo data**: made-up players, teams and prices. Nothing connects to a sportsbook and no bets are placed.

## What to try
- Read the three Best Props cards. Two say "Worth a look", one says "Pass" (its price is old).
- Tap **Show price & evidence** on a card to see what needs to happen, the break-even %, the projection, and past games.
- Tap **Copy** under "Say it on camera". It should say "Copied".
- Tap any underlined word for a short meaning, then "Tap for more".
- Tap the round **?** in the corner to ask a question (try "what is a push?") and the **%** to use the odds calculator.
- Tap **Add to parlay** on two cards, then open the **Practice** tab: you'll see the combined odds, the % needed to break even, and what a stake would pay. Add your own legs, mark one as a push, or open the **four-leg example**. Practice only: no real bets.
- Tap **Paste data** (under "Practice data"), paste something broken like `{ hello`, and press **Check & load**: you'll see an error and the cards stay the same.

## For builders
- Source lives in `app/src/` (plain JavaScript, no packages). `app/index.html` is generated: run `node app/build.js` after any change.
- Public site version: `node app/build.js --public` writes `dist/public/index.html` without real sportsbook prices (`--public --with-prices` keeps them). `dist/` is not committed.
- Lesson videos live in `app/videos/` as separate files (never inlined into `index.html`); `--public` copies them to `dist/public/videos/`. If the videos folder isn't next to `index.html`, the video box simply hides.
- Tests: `node --test` from the repo root. A test fails if `app/index.html` is out of date.
- Snapshot format: `docs/snapshot-format.md`. Freshness rule: `docs/freshness-rule.md`.
