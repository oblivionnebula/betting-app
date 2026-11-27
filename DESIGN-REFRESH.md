# Design refresh: Option A "Sharp Fintech Dark" (Nebula, 2026-11-27 3:30am)

Branch: `design/2026-11-27` (built on top of PR #1's branch). Keep ALL existing functionality, calculations, demo data, interactive states and tests. Only upgrade UI polish, spacing, fonts, colors and navigation.

## Her exact spec
**Fonts** (her Google Fonts link: Inter 400/500/600, JetBrains Mono 500/600/700, Plus Jakarta Sans 600/700/800). We BUNDLE them into index.html as base64 woff2 (from npm @fontsource, SIL Open Font License; latin subset) so the app still works offline and the "no internet except weather" test stays true. Files live in app/fonts/ with OFL.txt; build.js inlines @font-face.
- Headings, screen headers, module titles, card titles: Plus Jakarta Sans, letter-spacing -0.02em.
- Body, why-it-hits/misses, lessons, definitions: Inter, line-height 1.5.
- ALL odds, %, money, stats, formulas: JetBrains Mono + `font-variant-numeric: tabular-nums` (classes .num .odds .stat .mono .formula).

**Tokens** (her CSS, use these exact names): --bg-canvas #0B0E14, --bg-surface #141923, --bg-elevated #1C2331, --border-subtle #232B3A, --text-primary #F3F5F8, --text-secondary #94A3B8, --text-muted #64748B, --accent-primary #3B82F6, --accent-primary-soft rgba(59,130,246,.14), --status-win #10B981 (+ soft .12), --status-loss #F43F5E (+ soft .12). Hairline 1px borders, no heavy shadows. Cards 16px radius, 18px padding.
- Vocab terms (.term / .vocab-term): color #93C5FD, border-bottom 1.5px dotted accent, hover → white. Tap opens the bottom sheet (#141923, #232B3A top border) with plain-English definition + monospace formula.
- Win / "why it hits" = green; Miss / "why it misses" / vig warnings = rose.

**Navigation**: 4 tabs with icons + labels — Learn, Calculators, Glossary, Progress (active #3B82F6, inactive #94A3B8). To keep every existing screen (her rule), they map like this (Manager decision while she slept — confirm in the morning report):
- **Learn** → segmented "Games | Props" (game lines first — her priority).
- **Calculators** → odds & break-even SLIDER calculator (track #232B3A, active fill #3B82F6, live odds / break-even % / payout side by side in mono) + her break-even table (−110 → 52.4%, −115 → 53.5%, +120 → 45.5% …) + the parlay builder (old Practice tab).
- **Glossary** → searchable list of every word; tap → bottom sheet.
- **Progress** → segmented "Results | Backtest".
- Corner ? and % buttons stay (her earlier rule: on every screen).
- Old tab names stay as segment ids (data-tab="games", "props", "practice", "results", "backtest") so deep links/tests keep working.

## Status
- [x] styles.css rewritten with the tokens (all old class names kept)
- [x] fonts bundled by build.js
- [x] template: 4-tab nav with SVG icons, segments, Calculators + Glossary sections
- [x] ui.js: tab→group mapping, slider calculator, glossary list, tap → sheet, formula in sheet
- [x] glossary.js: `formula` on break-even, payout, juice/vig, combined-odds, hit-rate
- [x] tests updated + new tests (nav, slider, glossary); all pass
- [x] DESIGN.md v3 + DECISIONS.md entry; screenshots in reports/; PR opened; private preview republished (artifact slug 87167a6b-5e75-48b7-9211-6e783c6d92f5)

**Done in the 3:30am session** (69 tests pass). Extra Manager decision: the ? and % buttons moved from the bottom-right to the top-right corner of a sticky header, because at the bottom they covered odds and percentages. Still on every screen. Easy to move back if Nebula prefers.
