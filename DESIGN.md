# Look & feel (concept v1, 2026-11-27)

Design canvas (Nebula's, private): https://claude.ai/artifact/RizPmv3Pm2qJMaokywsg3t
Screens: Best Props · Prop detail with "?" help · Game lines · Backtest · Practice journal (paper bets + live score) · Results (past picks + weekly parlay log).

Goal: looks like a carefully made sports-desk app, not an AI demo. No gradients, no emoji, no glowing cards.

**v2 (2026-11-27): black and modern.**

- Ground `#0A0A0B`, cards `#141416` with `1px #26262A` border, inset/track `#222226`, radius 16px
- Text `#F5F5F4`; secondary `#A1A1AA`
- Primary buttons: light `#F5F5F4` with dark `#0A0A0B` text
- "Worth a look" / hits: blue `#6B9BFF` (chip `#1E2A4A` on `#A9C1FF`)
- "Pass" / misses / live / demo warnings: orange `#F08A4B` (chip `#3A1F12` on `#FDBA8C`)
- Type: Inter for text; Space Grotesk with tabular numbers for every price, line and stat
- Mobile first (390px wide), touch targets ≥ 44px, bottom tab bar: Props · Games · Practice · Results · Backtest
- "?" = round 44px button → bottom sheet: THE EVERYDAY STORY · ON THIS SCREEN · one-line rule (+ "Video explainer coming soon")
- Every screen shows data status plainly: DEMO / sportsbook / capture time
- Voice: Anissa is learning out loud — "I'm not a sports girl. I'm learning this out loud, and every pick shows my work."

## Rules added 2026-11-27 (Nebula)

- **Odds always come with their percentage.** Anywhere American odds appear, show the break-even % right next to it (e.g. `−115 53.5%`, blue). Applies to cards, game lines, parlays, practice bets and results.
- **Odds calculator on every screen.** Round `%` button fixed bottom-right (above the tab bar). Opens a sheet: inputs Odds (accepts −, – or − signs and +) and Stake; outputs Must win (break-even %), Profit if it hits, Total back, plus one plain-English sentence. Invalid odds → friendly message.
- **Break-even "?" uses this exact explanation** (Nebula approved):
  - Story: You and a friend flip coins. Every loss you pay her $110, every win she pays you $100. Win exactly half and you still lose money. To come out even you must win a little more than half: 52.4% of the time.
  - On this screen: The odds are the cost of the bet; break-even turns that cost into a percentage.
  - Table: −110 = risk $110 to win $100 → 52.4% · −115 = risk $115 to win $100 → 53.5% · +120 = risk $100 to win $120 → 45.5%
  - Example: 10 bets at −110, $110 each: win 5, lose 5 → +$500 −$550 = down $50. Win 6, lose 4 → +$600 −$440 = up $160.
  - Rule: Break-even is the passing grade. Only interested if you believe it hits more often than that.
- **Hit rate "?"**: hit rate is what happened (the past); break-even is the price. Want the first comfortably above the second, over lots of games, not just 5.
- **Pass "?"**: like judging a TV deal from another store's flyer from yesterday. No fresh BetMGM price → no verdict. Pass ≠ bad bet; it means "can't judge right now."

## Plain-language rule (Nebula, 2026-11-27) — applies to every screen

This is betting for people who know NOTHING about betting. Assume the reader doesn't know what "stake", "odds", "line", "unit" or "hit" means.

- **Two help buttons on every screen**, bottom-right above the tab bar: `?` (glossary: search any word; each term opens to an everyday story, what it means in the app, and a one-line rule) and `%` (odds calculator). Every calculator field has its own `?`.
- **No jargon or abbreviations in the UI.** Write "6+ catches", not "Over 5.5 rec"; "Chiefs running back", not "KC RB1"; "Won / Lost / Tie / Skipped", not "Hit / Miss / Push / Pass" (the glossary still explains the betting words); "+$340 if you bet $100 on each", not "+3.4u".
- If a sentence needs betting knowledge to understand, rewrite it.
- Starter glossary terms: Stake, Odds, Minus odds, Plus odds, Break-even, Payout, Moneyline, Spread, Total (over/under), Prop, Line, Push, Hit/miss, Hit rate, Unit, Parlay, Leg, Pass, Sportsbook, Juice (vig), Bankroll, Backtest.
