# Look & feel (concept v1, 2026-11-27)

Design canvas (Nebula's, private): https://claude.ai/artifact/RizPmv3Pm2qJMaokywsg3t
Screens: Best Props (home) · Prop detail with "?" help sheets · Game lines · Backtest.

Goal: looks like a carefully made sports-desk app, not an AI demo. No gradients, no emoji, no glowing cards.

- Ground `#F6F5F1` (warm paper), cards `#FFFFFF` with `1px #E2E0D8` border, radius 16px
- Ink `#121417`; secondary text `#5B5F66`
- "Worth a look" / hits: blue `#1D4ED8` (chip `#DBE6FE` on `#1E3A8A`)
- "Pass" / misses / demo warnings: orange `#C2410C` (chip `#FDE7D9` on `#9A3412`)
- Type: Inter for text; Space Grotesk with tabular numbers for every price, line and stat
- Mobile first (390px wide), touch targets ≥ 44px, bottom tab bar: Props · Games · Backtest · Learn
- "?" = round 44px button → bottom sheet with three parts: THE EVERYDAY STORY · ON THIS SCREEN · one-line rule (+ "Video explainer coming soon")
- Every screen shows data status plainly: DEMO / sportsbook / capture time
