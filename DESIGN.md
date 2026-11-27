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
