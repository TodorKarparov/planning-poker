# VotingDeck

A presentational row of actual `VotingCard` buttons for 0, 1, 2, 3, 5, 8, 13,
21, and 34. The application owns voting availability, selected values, visibility,
and event listeners. The component installs no voting/toggle listeners.

Motion source: the supplied `Archive.zip` from `planning-poker-prototype`.
`index.html` supplies card variables, `style.css` defines `deal-card`, and
`app.js` defines the separate `closeDeck()` exit. This restores prototype motion,
not a new Figma specification. Approved [VotingCard](VOTING_CARD.md) artwork,
hover/selection shadow, and focus appearance remain unchanged.

```astro
---
import VotingDeck from 'planning-poker-design-library/components/VotingDeck.astro';
---
<VotingDeck id="deck" size="lg" selectedValue={0} open={false} />
```

## API and browser updates

- `size`: `lg` (default; 118 × 167px cards) or `sm` (100 × 142px).
- `open`: default false. Initial rendering is static, without an entrance animation.
- `selectedValue`: default null; any supported numeric value as number/string.
  Zero is valid. Closing/disabling never clears the value.
- `disabled`: default false, native fieldset disabling independent of selection.
- `label`: default “Choose your voting card”, the accessible fieldset legend.
- Native div attributes, classes, and IDs forward. Missing IDs are generated.
  Root visibility semantics are managed by the component/helper.

```ts
import { updateVotingDeck } from 'planning-poker-design-library/voting-deck';
const deck = document.querySelector<HTMLElement>('#deck')!;
const trigger = document.querySelector<HTMLButtonElement>('#own-card')!;
const options = {trigger, focusOnOpen: true};
// Application's voting-start handler enables YourCard, then opens automatically:
await updateVotingDeck(deck, {open: true}, options);
// Application records a vote, updates YourCard, then closes:
await updateVotingDeck(deck, {selectedValue: 0, open: false}, options);
```

Patches preserve omitted fields. Invalid values reject before DOM changes.
Use the helper rather than independently changing its data attributes.
Options: `trigger` synchronizes `aria-expanded` / `aria-controls` and receives
return focus; `fallbackFocus` supplies a focusable fallback if it is unavailable.
Effective disabled state is checked with `:disabled`, including inherited
fieldset disabling and its native first-legend exception. Hidden, inert and
unavailable targets are skipped; if focusing the trigger fails, the helper tries
the fallback. Provide an enabled, visible, focusable fallback outside the deck.
`focusOnOpen` defaults false and optionally focuses the selected/first enabled
card after opening; `animate: false` immediately settles the requested state.
The promise resolves false if superseded, true on completion/no new transition.
Identical visibility or selection-only updates do not restart motion.

Closed and moving decks are inert, disabled, and excluded from the accessibility
tree. Focus moves out before closing/disabling a focused deck. Only the deck's
horizontal viewport scrolls to expose a focused card, avoiding page scrolling.
Reduced motion settles immediately, including preference changes during motion.
No animation framework or timers are used.

## Restored animations

For index `i` (0–8), markup retains the archive variables:
`--spread: 360 − 70i` px; `--tilt: (i − 4) × 1.5` deg;
`--settle: −5px` for indices 0–4, otherwise `5px`; `--i: i`.
Transform origin is `50% 85%` in both sequences.

Opening: **680ms per card**, delay `i × 55ms` (1120ms total).

| Progress | Translation | Rotation | Scale | Opacity | Easing to next frame |
| --- | --- | --- | --- | --- | --- |
| 0% | `spread, 155px` | tilt | .86 | 0 | `cubic-bezier(.16,.75,.25,1)` |
| 65% | `settle, −7px` | tilt × −.12 | 1 | 1 | `ease-out` |
| 100% | `0, 0` | 0 | 1 | 1 | — |

Closing is **not** reversed opening. Like the archived `closeDeck()`, it captures
each current computed transform/opacity, then animates to
`translate(spread × .22, 130px) rotate(tilt × .65) scale(.92)`, opacity 0.
Duration **340ms per card**, delay `(8 − i) × 22ms` (516ms total),
easing `cubic-bezier(.4,0,.65,1)`, fill `both`. No YourCard origin measurement,
convergence, stacking, fixed-position layer, or DOM reparenting remains.

## Lifecycle and interruptions

One optional native browser helper owns both sequences via Web Animations;
there is **no competing CSS animation** that could reappear/restart when a closing
effect is removed. New effects are constructed idle and started on one shared
clock. Before replacing a batch, the request ID changes and the current computed
poses are captured; all obsolete effects are cancelled. Obsolete completions
cannot hide, focus, or reset a newer request.

Closing interrupted opening uses the current pose exactly as the archive does.
Reopening interrupted closing starts at the current visible pose, then follows
the opening overshoot/settle frames with the original timings. That continuity
rule extends the prototype, whose original YourCard was not interactive. Normal
closed-to-open cycles always use the unmodified `deal-card` frames.

Completion hides the closed fieldset **before** cancelling its fill effects;
otherwise the underlying opaque static card style could be exposed. Cancellation
clears the batch and motion flag. Repeated close requests do not create another
batch. Browser regressions record timelines, opacity, effect counts, and cleanup
visibility, rather than checking only final screenshots.

## Layout and showcase

The prototype scaled a fixed 1440 × 900 canvas and used 120 × 169px cards.
The reusable deck retains the approved Large/Small card sizes, a 10px gap,
unchanged motion values in CSS pixels, and horizontal scrolling on narrow layouts.
It does not scale the entire UI. Motion outside the scroll viewport is clipped.
The reserved height remains 346px Large / 321px Small, including 12px top padding
and room below for the original movement. Opening/closing never changes the
reserved area or YourCard's fixed position.

The existing showcase adds voting-start → automatic opening, YourCard toggling,
selection → close, clearing the selection, and Escape → close as caller behavior.
Tests retain native semantics, focus, zero/multi-digit values, reduced motion,
fixed layout, responsive scrolling, repeated cycles, and interrupted/rapid updates.
Rendered intermediate transforms/opacity are compared directly to the archive.
No application files, shared card appearances, tokens, or dependencies change.
