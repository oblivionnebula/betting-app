# Design concepts gallery (D1)

`index.html` is ONE self-contained file (fonts and the FTS flask bundled; no internet). To try it: download `index.html` and open it in a browser.

**Do not edit `index.html` by hand.** Edit `src/` and rebuild:

```
node design/concepts/build.js
```

## Files
- `SPEC.md` — the Designer's spec (copy, motion, each concept). Source of truth.
- `src/shell.html` — gallery page, phone frames, moment switch, Replay, Reduce-motion toggle, and the shared framework (`G`): shared copy/markup for the 3 moments, underlined words, Bet Slip sheet, fly-to-slip, count-ups, glow layers, logo intro.
- `src/NN-slug.js` (+ optional `src/NN-slug.css`) — one concept each.
- `shots/NN-slug.png` — 390-wide screenshot of each concept's "Our pick" moment.

## Add a concept (e.g. 6–10)
1. Create `src/06-street-poster.js` (and `src/06-street-poster.css`; scope every rule under `.k-street-poster`).
2. Add `'06-street-poster'` to the `CONCEPTS` list at the top of `build.js`. That list is the gallery order.
3. Rebuild. Copy `src/05-arcade.js` as a starting point. The shape is:

```js
G.register({
  id: '06', slug: 'street-poster', name: 'Street Poster', tag: 'brutalist',
  why: ['Line 1 of rationale.', 'Line 2.'],
  breaks: 'hard edges …',            // '' if none
  decorate: function (m, c) {},       // optional: add/alter markup after each render (m = 'a' | 'b' | 'c')
  play: { a: fn(c), b: fn(c), c: fn(c) }, // entrance animation per moment
  add: function (c, btn) {}           // optional: custom "add to slip"; default = arc fly + badge bump + sheet
});
```

Useful helpers on `c`: `anim(el, keyframes, opts)` (Web Animations, fill "backwards" so the DOM is the resting state), `stagger`, `wait`, `intro(fn)` (logo intro, capped at 1.6s, tap to skip), `fly(el, opts)`, `markAdded`, `bump`, `openSheet(opts)`, `count` + `prime` (text-only count-ups), `glow`, `rect`, `E` (easings from the CSS variables).

Rules (SPEC §1): animate `transform`/`opacity` only. Reduce motion is handled by the shell (plays are skipped, a 150ms fade is used, the pick doesn't fly), but any CSS keyframe loop you add must stop under `.rm` (see `.rm .k-terminal .tk-track`).
