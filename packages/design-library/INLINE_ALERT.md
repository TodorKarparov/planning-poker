# InlineAlert

A compact, non-interactive error message for forms. It presents an error icon,
a title, and an optional description; the parent controls its width.

[Figma component](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=282-27069).
The final room-full example is [282:27096](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=282-27096).

```astro
---
import InlineAlert from 'planning-poker-design-library/components/InlineAlert.astro';
---
<InlineAlert title="This room is full."
  description="Ask the host if a spot becomes available." />

<InlineAlert title="Room creation failed">
  We couldn’t create your room.<br />Please try again.
</InlineAlert>
```

## API

- `title: string`: required visual title, plain text, using Label/SM.
- `description?: string`: optional plain-text description, using Body/XS.
- Default slot: optional inline description markup, such as `<br />` or emphasis.
  When present it overrides `description`. No description means no message gap.
- Native div attributes, IDs, classes / `class:list`, `hidden`, `data-*`, roles,
  and ARIA attributes forward to the root. The `title` prop supplies visible copy
  rather than a browser tooltip. No generated ID or automatic ARIA labeling is
  needed for this plain content container.
- Native scripts can update `[data-inline-alert-title]` and
  `[data-inline-alert-description]` with `textContent`, and change root `hidden`,
  without destroying the icon or border. Clearing the description hides its
  empty paragraph. The library adds no JavaScript or event listeners.

No severity variants, dismiss action, timers, error-code mappings, or form logic
are included. This is an inline structure, not a transient Toast.

## Verified appearance

The 358px Figma width is a reference container, not a fixed component width.
The component uses `width: 100%`, `min-width: 0`, border-box sizing, natural
wrapping, and a content-driven height. At that reference width:

| Content | Height |
| --- | --- |
| Short title only | 60px (derived from the 36px icon and 12px vertical padding) |
| Title + one-line description | 64px (Figma reference) |
| Title + two-line description | 82px (Figma room-creation failure) |

Figma specifies 12px vertical / 16px horizontal padding, a 14px icon-to-text gap,
a 2px title-to-description gap, 10px outer radius, white fill, and a 1.5px red
inside stroke. An absolutely positioned decorative SVG draws that stroke without
consuming layout space. Its centerline is inset .75px with radius 9.25px, giving
an outer radius of 10px. This also avoids Chrome rounding a CSS 1.5px border down
to 1px on 1x displays. The SVG adapts to width and multiline height without JS.

The downloaded Figma `alert-circle` SVG is rendered at its original 18 × 18px
size within the 36 × 36px pale-red circle. It remains a vector asset; the main
application's raster warning asset is not imported or changed. Both the circle
and title/description group are vertically centered, as in Figma.

Existing tokens supply background/cards, error/background, error/border,
text/primary, text/secondary, Label/SM, Body/XS, spacing 2/8/12/16, radius/md,
and radius/full for the circle. The 14px gap and specific icon geometry remain
component-level values; no foundation spacing or typography values change.

`--shadow-inline-alert` adds the exact Figma drop shadow: `0px 8px 24px 0px
rgb(211 93 93 / 0.12)`. The generated Figma reference expresses this as a filter
with 12px standard deviation; the equivalent box-shadow blur radius is 24px.

## Accessibility and integration

There is **no default role, live region, focus stop, or automatic announcement**.
The icon and SVG border are decorative. The title and description remain normal
readable text, not an extra heading or interactive control.

The application decides how urgent an error is and whether it should be announced.
It can pass `role="alert"` or `role="status"` / `aria-live="polite"` when appropriate.
Avoid announcing the same error through this component and a field's existing
live message simultaneously. Actual screen-reader announcement behavior has not
been verified by static/browser DOM assertions.

Use TextField's message for field-level validation and InlineAlert for an error
applying to the form or operation. Do not set `textContent` on the entire root:
that would replace its presentation. No validation, retry, or networking moves
into the library. There are no animations; reduced motion needs no special path.

The fixed icon and padding require at least 82px before any text space remains.
Real form layouts should provide room for readable text; typography and icon
sizes are preserved rather than silently reduced at extreme widths. Long words
and URLs wrap with `overflow-wrap: anywhere`.

The showcase includes all requested examples plus a 240px container. Component
and Chrome tests cover forwarding, escaped text, slots, native hidden behavior,
non-interactive semantics, fonts, reference geometry, vector loading, and narrow
layouts. Visual review checks normal and high-density displays against Figma.
