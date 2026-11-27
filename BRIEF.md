<!-- Nebula's product blueprint, added 2026-11-27 from her ChatGPT handoff. Only Nebula changes the goals here. -->

# For the Streets – Betting Lab | Product Blueprint

Use this brief to populate the existing blueprint in the private `oblivionnebula/betting-app` repo. Read the repo’s house rules, job board, decisions log, and existing code first. Use the files and workflow already set up by the team. Then add a prioritized backlog and start the first build ticket on a review branch. Keep my side of the workflow entirely in Claude and GitHub’s interface. I don’t want to open Terminal, run commands, or install anything on my Mac.

## 1. Who I am and what I’m building

I’m Anissa Godina, the creator behind @AnissafortheStreets. My brand covers sports betting, gambling humor, and life in Vegas. I want a private NFL research dashboard that helps me understand what I’m looking at, decide which player props are worth discussing at a specific price, and explain my reasoning clearly on camera.

The original idea came from questions I was actually asking while learning and researching. What does Vikings +3.5 mean? How do spreads, moneylines, totals, and props differ? Is a player’s strong last-five stretch meaningful? How does a teammate’s injury change a player’s workload? How do you think about a four-leg parlay when the legs can depend on one another?

I’ve used BetMGM and previously looked at moneylines, spreads, totals, player props, and balanced four-leg parlays. In earlier NFL research I was already comparing things like quarterback availability, receiver form, offensive output, rushing matchups, and defensive pressure. Those conversations define the types of evidence I want the app to surface. Treat old matchup notes and picks as historical brainstorming. Verify any stat, roster, injury, or price used in a current report.

The app should let me go from “What does this line mean?” to “Here’s why I’m interested at this price, here’s what could go wrong, and here’s what would make me pass.”

## 2. Existing work and what to preserve

We iterated through numbered HTML prototypes. `betting-lab-v14.html` is the existing offline dashboard baseline. If I attach it or it’s already in the repo, inspect it before changing the interface. Keep an untouched copy of the baseline if the repo doesn’t already preserve it. If it isn’t available, record that in the decisions log and build from this brief.

The prototype included these areas:

- Matchup research and team comparison.
- Player research for passing, running backs, and quarterback rushing.
- A value board for comparing market price with the evidence.
- American odds and break-even education, a beginner tutorial, and a practice slip.
- A parlay calculator and an explanation of how combined legs change risk.
- A Chiefs–Bills educational walkthrough and an interactive quarterback rushing example.
- An experimental probability lab, matchup evidence, and backtesting guidance.

Longer term, I want research snapshots the day before kickoff and on game day. An earlier ChatGPT task was designed around upcoming games, verified BetMGM markets, timestamped sources, injuries, and recent form. That task stays in ChatGPT. Start with manual research import and decide on automated data refresh after the source and its limits are verified.

## 3. First user experience

Make **Best Props** the landing screen. I should be able to see the player, exact line and odds, the strongest reason it could hit, the strongest reason it could miss, and whether it’s worth a closer look without digging. Put detailed evidence and calculations behind an expandable section. Include a short line I can say on camera.

Make it easy to use on a phone. Keep the For the Streets name and use a consistent visual style with readable type, clear spacing, and obvious data-status labels. Start from the repo’s existing front-end stack. If the repo is empty, choose the simplest web implementation that supports a working preview and tests.

Give me a clear path through the app:

1. Load the demo or import a research snapshot.
2. Select a game or market.
3. Compare candidate props, including any that are a Pass.
4. Expand the evidence and learn what the numbers mean.
5. Copy a short, conversational summary for content.

## 4. Best Props requirements

Show up to three candidates when the evidence supports them. Show one or two if that’s all there is. Include a clear **Pass** state for missing or stale prices, thin or incomparable evidence, and prices that don’t justify the case. A strong last-five record alone is insufficient.

Each candidate should show:

- **Market** — Player, matchup, kickoff, prop market, side, exact line, American odds, sportsbook, capture timestamp, source, and snapshot type when known.
- **What needs to happen** — A plain-English explanation of how the prop hits, loses, or pushes when the market rules allow it.
- **Case for and against** — The strongest reason on each side. Use relevant season and last-five completed game data, role, workload, injuries, opponent, and likely game script. Include targets, routes, snaps, carries, or attempts when relevant. Label assumptions.
- **Historical results** — Hits, misses, pushes, games evaluated, and dates. Calculate against the exact line on the card and say whether the player was in a comparable role. Keep historical results against the selected threshold distinct from results against each game’s historical closing line.
- **Price and probability** — Show the break-even probability implied by the odds. If a projected probability exists, show who or what produced it, what data went into it, and how uncertain it is. Keep the historical hit rate visible as a separate number.
- **Takeaway** — One natural sentence I could say on camera. Mention the line or price and a real reason it matters. Avoid guarantees, pressure, and filler.

For a $100 basis, American odds of -110 imply about 52.38% to break even, and +120 implies about 45.45%. Test both. Label break-even as a price threshold, and explain how pushes affect the interpretation. If no defensible projection exists, the app can surface strong evidence for review while leaving estimated edge blank. If comparable projections exist, evaluate them against the verified price and surface uncertainty before ranking. Never convert a historical hit rate directly into a projected win probability.

Prioritize verified BetMGM prices. If BetMGM is missing, say so. An alternate book or consensus price can appear under its own label. Show both the number and the price when explaining movement. A change from 49.5 to 51.5 is different from a move from -110 to -130 at the same 49.5 line.

## 5. Data sources, authentication, and imports

EndzoneAPI is the intended read-only source for NFL schedules, historical and current stats, injuries, advanced metrics, odds, and props where covered. The private ChatGPT plugin exposed the tools, but returned “Authentication required.” A separate desktop sign-in completed and the plugin still failed. Claude access is unverified until a real tool response succeeds.

Use `https://mcp.endzoneapi.com/mcp` as the clean endpoint for Claude’s connector sign-in. Never store keys, tokens, or credential-bearing URLs in the repo, browser source, screenshots, logs, or prompts. Never assume a user’s Claude connector is available to an unattended agent. For the first shift, use synthetic fixtures and make zero paid or live API calls. When I explicitly ask to verify the connection, make exactly one `list_teams` call with `division` set to `AFC West`. Report the result or exact error and stop. The published price is 1 credit. Plan around 500 monthly credits as a working assumption, and report actual usage and balance only when returned by the provider.

The first working app must support demo data and validated JSON paste/import. Document the format with a working sample. Use these as the minimum data groups and fit the exact field names to the repo:

- **Snapshot metadata** — schema version, demo/imported status, generated time, source, and notes.
- **Games** — stable ID, season/week when known, home and away teams, and kickoff with timezone.
- **Markets** — game ID, player ID where applicable, prop type, side, line, American odds, sportsbook, snapshot type, capture time, and source reference.
- **Evidence** — player or team game results, dates, stat values and units, availability or role notes, and sources.
- **Analysis** — rationale, counterargument, optional projection with methodology, and camera-ready takeaway. Store missing values explicitly. Zero can be a valid stat.

Keep demo dates, teams or players, and prices clearly labeled as examples. Preserve the evidence attached to an imported price. Reject malformed JSON or invalid required fields with a specific error and keep the last valid dashboard state. Represent stale data and missing BetMGM prices visibly. Document the freshness rule used in the prototype so I can review it. Historical opening or closing snapshots can be useful for research, and should never be presented as a current price.

## 6. Backlog after the first working screen

- **Matchup and player screens.** Add verified kickoff, last five completed games, season context, opponent data, and player usage. Include passing, running backs, and quarterback rushing. Explain why each stat matters in the selected market.
- **Learn and practice.** Teach spreads, moneylines, totals, props, American odds, break-even, pushes, and line movement through short examples. Keep the practice slip and add a four-leg educational example that shows correlation and all-legs risk. Keep all of it simulated.
- **Backtesting.** Make the market, exact threshold, timeframe, sample size, missing games, pushes, and method explicit. Use only data available before the simulated decision. Show uncertainty and keep results reproducible. Avoid treating historical success as a promise.
- **Live research.** After sign-in is verified, test one game and one market. Confirm actual BetMGM coverage, freshness, costs, and provider data rights before expanding. Decide whether connector-to-JSON import is enough or a server-side integration is warranted. Keep provider credentials away from the browser.

## 7. First night shift ticket

Build one end-to-end demo slice: **load a snapshot → see Best Props → inspect the price and evidence → copy a takeaway**. It’s more important that this flow works than that every planned screen exists.

Include demo scenarios for a well-supported candidate, a stale or missing price that becomes a Pass, and a whole-number line with a historical push. Include a valid JSON example and an invalid-import test. Verify that an alternate sportsbook is never labeled BetMGM, demo data is never labeled live, and unavailable projections don’t display a made-up edge. Verify that the app works on a narrow mobile viewport and that the main actions work with a keyboard.

Use the existing team roles and repo house rules. Have the manager scope the work and track the branch, the planner update the job board, the builder implement the slice, the tester verify behavior, and the reviewer check the result against this brief. Use whatever test tooling the repo supports. Record decisions when the source prototype is missing, a feature is deferred, or a research rule needs my input.

Keep code on a review branch or draft PR under the repo’s existing workflow. Do not merge into main, deploy, publish the repo, place bets, use real money, spend EndzoneAPI credits, handle passwords, or access unrelated connected apps. Keep working with demo data if access or credentials are unavailable.

At the end of the run, give me a concise update with the review link, what I can try, the tests that passed or failed, what was deferred, and any decision that genuinely needs me. Update the blueprint and job board now, then start the first ticket.
## 8. Additions from Nebula (2026-11-27)

- **Game lines board, BetMGM-style.** For each game show the moneyline, spread, and over/under at a glance, the way a sportsbook app does.
- **"?" help everywhere.** Every number, term, and bet type gets a little question mark. Tapping it explains the idea like I'm 5: a short everyday example, what it means on this screen, and a one-line rule.
- **Explainer videos (later).** Eventually each "?" can link to a short video for people who learn better by watching.
- **Data to pull for each game and player:** weather, the last 5 games (including how they did against the over/under), season statistics, probabilities, and percentages.
- **Parlay finder.** Suggest parlays that give the best payout for the amount risked, while being honest about risk: show the combined break-even, how correlated legs affect it, and that every leg must hit.
- **Backtesting with real props.** Start backtesting football props against real historical lines. Scope is football first, eventually covering every prop and bet type.

## 9. More from Nebula (2026-11-27, later)

- **Black and modern look.** Easy to navigate, as little difficulty as possible. See `DESIGN.md`.
- **Past picks and whether they hit.** A Results screen that shows every potential bet the app flagged, and how it turned out.
- **"Say it on camera" stays.**
- **Weekly parlay ($50–100).** Track a weekly parlay all season: what it was, what it paid, and the running total.
- **Practice journal (paper betting).** People practice before betting for real, with live odds, payouts and live scores, like paper trading.
- **My story.** I'm not big into sports — I'm learning and figuring it out too, and the app shows that.
