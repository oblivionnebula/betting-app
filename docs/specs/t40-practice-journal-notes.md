# T40–T41 — Practice journal: "why" notes on practice tickets

Planner: Paige, 2026-12-20. Source: BRIEF §9 "Practice journal (paper betting)", BRIEF §1 ("Here's why I'm interested at this price, here's what could go wrong"), board item T11, DESIGN.md screen list ("Practice journal").

## What it does
Practice tickets (Calculators → practice slip → **Make my ticket**, then Progress → **Tickets / My Practice Bets**) already save pretend-money bets on this device and grade game-line legs from final scores. What's missing for a *journal* is the reason. This adds two optional short notes, written when the ticket is made:

1. **Why I like it at this price** (max 200 characters)
2. **What could go wrong** (max 200 characters)

The notes are saved with the ticket and shown on it afterwards, so after the game you can compare what you thought with what happened. That is the habit lessons 23–26 teach (estimate first, what would change your mind).

## Who uses it
Nebula and anyone practicing. All pretend money, no real bets, no accounts. Notes stay in this browser only, under the same `fts.tickets.v1` key the tickets already use.

## Screens / steps
1. Practice slip: below the stake, above **Make my ticket**, there are two optional labeled text boxes (the names above), with a small "0/200" counter. The notes are not required, and the ticket works without them.
2. Tap **Make my ticket**. The notes are trimmed and saved on the ticket. Blank notes count as no note.
3. Ticket confirmation and the **My Practice Bets** card show a "What I wrote" block with both notes (only the ones filled in), plus the time the ticket was made.
4. **Copy as text** adds the notes under the legs. The ticket picture (PNG) is not changed in this task.
5. Notes can't be edited after the ticket is made. They are a record of what you thought before the game, like "What we wrote before kickoff" on the Broncos–Steelers cards. Deleting the ticket deletes the notes.

Out of scope: Our Slip (Nebula's real weekly parlay), the ticket picture, live odds, any word filtering of the user's own text, and sharing.

## Data
On the ticket: `note: { why: string|null, risk: string|null }`, or no `note` field at all. Old tickets without `note` load exactly as before. A bad `note` (wrong type, too long) is dropped, and the ticket still loads. `makeTicket(...)` takes the note as an optional last argument, so Our Slip's call stays unchanged.

## Acceptance checks
1. When I type "Their QB is back" in **Why I like it at this price**, leave the other box empty and make a ticket, I see "What I wrote: Why I like it at this price: Their QB is back" on the ticket in My Practice Bets, and no empty "What could go wrong" line.
2. When I make a ticket with both boxes empty, I see the ticket exactly as it looks today (no "What I wrote" block).
3. When I try to type a 201st character, the box stops at 200 and the counter reads "200/200".
4. When I type `<b>hi</b>` as a note, I see the literal text `<b>hi</b>` on the ticket, not bold text.
5. When I reload the page, I see the same notes. When storage is blocked, I can still make a ticket (notes just aren't kept), and old tickets saved before this change still show up.
6. When I tap **Copy as text**, the pasted text has the notes under the legs. At 320px and 390px the note boxes and the "What I wrote" block fit with no sideways scrolling, and everything works with the keyboard only.

## Tasks
- **T40 (logic + tests):** `app/src/slip.js` handles the optional note (trim, blank → null, ≤200 chars, type check), `isTicket` accepts tickets with or without a note, `ticketText` adds the note lines, and there are unit tests for checks 1–5 at the logic level. Our Slip tests unchanged.
- **T41 (screen, after T40):** text boxes + counters on the practice slip, the "What I wrote" block on the ticket card, escaping, and browser tests at 320/390/1280. Dahlia does a design check after the build.
