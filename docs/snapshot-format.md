# Research snapshot format (version 1)

A snapshot is one JSON file holding everything the Best Props screen needs.
Working example: [`app/samples/demo-snapshot.json`](../app/samples/demo-snapshot.json) (made-up demo data).
Validation code: `app/src/schema.js`.

## Ground rules
- **Missing values are written as `null`**, never left out. `0` is a real value (a player can have 0 catches).
- **Times always include a timezone**, e.g. `"2026-12-06T13:00:00-05:00"` or `"...Z"`.
- **Extra fields are allowed** anywhere. Later tasks can add things like `weather`, `game_lines`, or last-5 vs total results without breaking older snapshots or this app.
- If anything required is wrong, the app shows a specific message (e.g. `markets[2].american_odds must be a number like -110 or +120`) and keeps showing the last good data.

## The five groups

(`sportsbook` matching: "BetMGM", "bet_mgm", "BetMGM Sportsbook" etc. all count as BetMGM — case, spaces and punctuation are ignored.)

### `metadata` (object)
| Field | Required | Meaning |
|---|---|---|
| `schema_version` | yes | `"1.0"` |
| `status` | yes | `"demo"` or `"imported"`. There is no "live" status. |
| `generated_at` | yes | When the research was done (with timezone). |
| `source` | yes | Who or what made the snapshot. |
| `notes` | yes, may be null | Free text. |

### `games` (list)
| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Stable, unique id. |
| `season`, `week` | yes, may be null | Whole numbers. |
| `home`, `away` | yes | Team names or codes. |
| `kickoff` | yes | Kickoff time with timezone. |
| `timezone` | optional | e.g. `"America/New_York"`, used to display times. |

### `markets` (list) — one price from one sportsbook
| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Unique id. |
| `game_id` | yes | Must match a game's `id`. |
| `player_id` | yes, may be null | Links to evidence rows. |
| `player_name` | yes | |
| `prop_type` | yes | `receiving_yards`, `receptions`, `rushing_yards`, `passing_yards` (others are allowed and shown by name). |
| `side` | yes | `"over"` or `"under"`. |
| `line` | yes | e.g. `62.5` or `5`. |
| `american_odds` | yes, may be null | Whole number at or beyond ±100, e.g. `-115`, `105`. `null` = no price (card becomes a Pass). |
| `sportsbook` | yes | `"betmgm"` is shown as BetMGM. Any other value is shown under its own name. |
| `snapshot_type` | yes, may be null | `current`, `opening`, `closing`, or `historical`. Only `current` can be judged. |
| `captured_at` | yes, may be null | When the price was copied. |
| `source_ref` | yes, may be null | Where the price came from. |

Other markets with the same game, player, prop, side and line are shown on the card as "Other prices", each under its own book name.

### `evidence` (list) — one row per player per past game
| Field | Required | Meaning |
|---|---|---|
| `player_id` | yes | Matches `markets[].player_id`. |
| `game_date` | yes | `"YYYY-MM-DD"`. |
| `opponent` | yes | |
| `stat_type` | yes | Same names as `prop_type`. |
| `value` | yes, may be null | The stat. `0` is valid; `null` = missing (shown, not counted). |
| `unit` | yes | e.g. `"yards"`, `"catches"`. |
| `role_note` | yes, may be null | Role, workload, availability. |
| `comparable_role` | yes, may be null | `false` = listed but not counted (e.g. left the game injured). |
| `source` | yes, may be null | |

### `analysis` (list) — one per candidate card (the app shows up to 3)
| Field | Required | Meaning |
|---|---|---|
| `market_id` | yes | The price this card is about. One analysis per market. |
| `rationale` | yes | Strongest reason it could hit. |
| `counterargument` | yes | Strongest reason it could miss. |
| `projection` | yes, may be null | `null` = no projection, so no edge is shown. Otherwise `{ probability (0–1), by, method, inputs: [..], uncertainty }`. |
| `takeaway` | yes | One sentence to say on camera. |

## How the app decides "Worth a look" or "Pass"
In order, a card is a **Pass** if: there is no price · the price isn't from BetMGM · the price is stale (see `docs/freshness-rule.md`) · fewer than 5 comparable past games · a projection exists and is not above break-even. Otherwise it's **Worth a look**.
Ranking: Worth a look first (projected edge highest first, then those without a projection), Pass last. Historical hit rate is never used for ranking and never treated as a win probability.
