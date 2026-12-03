# YourCard

A native deck-toggle button with a stable card position, optional selected value,
and the complete numbered `CardArtwork`. The application owns voting, value,
deck visibility, networking, and focus transfer into/out of the deck.

[Figma component set](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=71-4047).

```astro
---
import YourCard from 'planning-poker-design-library/components/YourCard.astro';
---
<YourCard id="own" value={0} size="sm" disabled={false}
  aria-expanded="false" aria-controls="deck" />
```

## API

- `value?: NumericInput | null`: absent/null is the question mark; all nine existing
  numeric values work as numbers or strings. Numeric zero is a selection.
- `size`: `lg` (default) or `sm`.
- `disabled`: native boolean, default true to match Figma's initial state. It never
  clears a selected value. Disabled numbered artwork remains undimmed.
- `label`: default “Your card”.
- `hint`: default “Available once voting starts”. Shown while disabled; reserve
  one line in Large or two in Small. Use suitable short application copy for
  disconnection, revealed votes, or other reasons voting is unavailable.
- `type`: native button type, default `button`; explicit submit is supported.
- Native attributes, `id`, ARIA, `data-*`, and caller `class` / `class:list` are
  forwarded to the button. IDs are generated when absent. External descriptions
  merge with the hint ID while unavailable. Default accessible names include
  selection and whether it can be changed; caller accessible names are preserved.
- Native `aria-expanded` (initially false) and `aria-controls` describe the deck.
  There is no `aria-pressed` or automatic expanded-state update.

## Fixed layout and presentation

| Size | External dimensions | Reserved header | Card region |
| --- | --- | --- | --- |
| lg | 168 × 250px | 168 × 42px | 140 × 200px |
| sm | 120 × 238px | 120 × 60px | 120 × 170px |

The disabled Figma header space is retained in **every** state. A two-row grid
holds the label and helper; a separate fixed row anchors the button. An 8px gap
separates the header and card. Enabling moves the label down 22px / 40px to the
bottom of its region and fades the helper. Neither node is removed from layout.
The outer dimensions, button, and artwork footprint stay fixed during every
availability/value transition. The helper is removed from the accessible
description immediately when enabled; its visual fade completes independently.

The fixed-region transition is user-approved prototype behavior, rather than the
content-driven arrangement in static Figma variants. **200ms ease** is an
implementation choice, not a retrieved Figma timing. Reduced-motion preferences
remove all label/helper transitions. Long translated labels or hints exceeding
the reserved rows require layout review; no responsive size switching is added.

Question marks use existing tokens: Card/Value LG (Alfa Slab One 400, 48px),
`--color-text-secondary`, `--radius-sm`, `--shadow-elevation-sm`, and a 1px inside
border. Empty uses `--color-primary-subtle` / `--color-border-cards`; disabled uses
`--color-primary-empty` / `--color-border-subtle`. Label and helper use Label/SM,
Body/XS, and the matching text colors. No foundation tokens change.

Selected artwork reuses `CardArtwork` with `context="your-card"` and no selection
shadow. Small retains the approved 120 × 170px outer footprint around the original
118.3 × 169px composition. Outside strokes remain visible. The original numbered
artwork's contrast limitation and derived positioning for non-5 YourCard values
remain documented in [CARD_ARTWORK.md](CARD_ARTWORK.md).

Keyboard focus uses the approved card convention: 2px solid
`--color-primary-main`, 3px offset, on `:focus-visible`. Pointer clicks do not add
an outline. No new hover, pressed, or selected glow is introduced. This focus
choice is an existing library convention, not a YourCard Figma specification.
The outline is about 3.08:1 against white; validate the eventual integration
background and surrounding spacing. No complete accessibility claim is made.

## Native browser presentation updates

Import the optional typed helper in the application's existing Astro client
script. It installs no listeners and owns no application state:

```astro
<script>
  import { updateYourCard } from 'planning-poker-design-library/your-card';
  const button = document.querySelector<HTMLButtonElement>('#own')!;
  // Application snapshot/controller calls:
  updateYourCard(button, { disabled: false, value: 0 });
  updateYourCard(button, { value: 13 });
  updateYourCard(button, { disabled: true }); // retains 13
  updateYourCard(button, { value: null });    // clears it
  // Caller also synchronizes aria-expanded and deck.hidden when toggling.
</script>
```

Updates are patches: omitted fields are preserved. Invalid values throw before
any DOM mutation. The helper changes only the decorative face's children, the
native value/disabled attributes, and accessible presentation. It preserves the
button node, event listeners, focus when enabled, caller names, and deck ARIA
attributes. Native disabling can remove focus as expected; no forced refocusing
is performed. Use this helper for state updates rather than separately mutating
attributes, so names and descriptions remain synchronized.

Each instance includes inert templates produced by the actual CardArtwork for
all nine values, plus the question-mark face. The helper clones the requested
face; SVG paths and rendering are not duplicated in client JavaScript. External
border files are shared browser assets. This trades additional inert markup for
simple, synchronous updates with no fetches, client renderer, or second artwork
implementation. Astro renders the initial state without requiring client JS.
The helper is a TypeScript package entry intended for Astro/Vite bundling.

The existing main app is unchanged. Future integration must replace its
`#own-art.src` mutation with this presentation update contract; retain application
ownership of `#own`, deck toggling, availability, live vote status, and focus.

## Validation

The showcase includes both sizes in all four value/disabled combinations and a
real availability/select/clear demo, plus a showcase-only deck disclosure.
Browser regression tests sample the button, face, and external wrapper rectangles
each animation frame before/during/after both directions and artwork switches.
They also check intermediate animation frames, reduced motion, all values,
focus/listener/node retention, attributes, names, descriptions, native keyboard
activation, disabled behavior, and explicit form submission. Rendering tests
cover initial markup, zero, selected-disabled artwork, forwarding, and unique IDs.

From the repository root:

```sh
npm test --workspace=planning-poker-design-library
VOTINGCARD_BROWSER_CHANNEL=chrome npm run test:browser --workspace=planning-poker-design-library
npm run check:design-library
npm run build:design-library
```

Browser setup follows [VOTING_CARD.md](VOTING_CARD.md). Showcase scripts are
application examples only and are excluded from public library exports.
