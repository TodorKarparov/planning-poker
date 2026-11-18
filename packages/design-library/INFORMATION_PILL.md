# InformationPill

A Small, non-interactive table status indicator with slot text and a transparent
background. It reuses the existing Small Button typography and matching geometry,
without rendering a Button or inheriting its interactions.

[Figma Small component](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=101-3349),
inside the [supplied Pill reference](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=100-7880).

```astro
---
import InformationPill from 'planning-poker-design-library/components/InformationPill.astro';
---
<InformationPill>Waiting for host to start voting</InformationPill>
<InformationPill id="table-message" data-state="choosing">Pick your card</InformationPill>
<InformationPill>Waiting for others to vote</InformationPill>
```

## API and semantics

The default Astro slot supplies text or inline phrasing markup. There are no
size, variant, or interaction-state props. Native span attributes (IDs, `data-*`,
ARIA, caller `class` and `class:list`) forward to the root `<span>`. Native `hidden`
is preserved.

The default component adds no button semantics, role, tab stop, live region,
keyboard handler, hover/pressed/selected/disabled appearance, animation, or client
JavaScript. Text remains readable as ordinary document text. The decorative SVG
is `aria-hidden` and not focusable. The main application owns message updates,
room/voting logic, and any necessary announcements. A caller may explicitly
provide live-region attributes or place the pill within an application-owned
status region when appropriate; none are added automatically.

## Verified Figma values and tokens

| Specification | Value | Implementation |
| --- | --- | --- |
| One-line height | 52px | Component min-height |
| Horizontal padding | 28px | Component value, matching Small Button |
| Vertical padding | 8px | `--spacing-8` |
| Border | 2px, inside | Reserved transparent CSS border + SVG stroke |
| Dash / gap | 6px / 6px, flat caps | SVG `stroke-dasharray: 6px 6px`, butt caps |
| Border color | #9689D6 | `--color-border-pill` |
| Radius | 64px | `--radius-2xl`, normalized to fit the box |
| Fill | None | Transparent |
| Typography | Poppins Medium 500, 16px/24px | Existing `text-button-sm` style |
| Letter spacing | 3% (0.48px) | Existing Small Button token/style |
| Text case | Uppercase | Existing Small Button token/style |
| Text color | #201A40 | `--color-text-primary` |
| Effects / icons / interactions | None | None added |

The source example is 209 × 52px with a 149px text layer. Its width is an example,
not a fixed component dimension. The component hugs its content: text width plus
56px horizontal padding and 4px border reservation. Browser/font rasterization
can produce insignificant fractional differences from Figma's integer text box.
Foundation spacing, typography and color values are unchanged.

A decorative SVG rect specifies the exact dash/gap lengths; browser CSS `dashed`
cannot guarantee those lengths independently of border width. The rect has no
viewBox scaling: its units stay CSS pixels as the pill resizes. It is inset 1px
with a 2px stroke, keeping the full stroke inside the outer box. CSS size-container
units derive one normalized radius from both width and height, reproducing the
uniform corner-radius constraint even for tall, narrow wrapped content. The
border wrapper's −2px inset accounts only for the physical transparent border
excluded by the containing padding box; it is not a label-positioning adjustment.
There is no ResizeObserver or browser script. This uses modern CSS size containers
and SVG geometry properties; browser validation was performed in Chrome.

## Narrow layouts

Width is `fit-content` with `max-width: 100%`, `min-width: 0`, and border-box sizing.
Text stays on one line whenever its content fits. Narrow containers wrap at words;
unbroken strings may break within a word to avoid horizontal overflow. The pill
then grows above the 52px minimum, retaining typography, padding, transparency
and dash lengths. This wrapping policy is an implementation decision requested
for narrow containers; Figma supplies only a fixed-height, single-line example.
At least 60px is required for the verified horizontal padding and border alone;
integration should leave additional room for readable text.

## Room comparison discrepancy

No separate room screenshot attachment was available in the request. The showcase
therefore uses the available Figma 1280 × 720 room (111:5406), whose table is
550 × 220px with `--color-primary-subtle` background. Its older pill instance
111:5568 reads “WAITING FOR HOST TO REVEAL CARDS” and uses **24px horizontal padding
and a 4/4 dash pattern**. The explicitly supplied Small source component 101:3349
uses **28px and 6/6**. This implementation follows the supplied component values;
it does not silently mix in the older instance overrides. The room comparison
panel demonstrates transparent fill and proportions using the requested realistic
messages, without claiming to reproduce every element of that room screen.

## Validation

The showcase includes all three requested messages, a source-room-size table
panel, and 240px/160px containers. Rendering tests verify non-interactive semantics,
slot markup, native attributes, caller classes, hidden behavior and caller-owned
live-region attributes. Browser checks verify content-hugging widths, 52px default
height, font/color/padding values, exact dash lengths, SVG bounds/radii, wrapping,
transparency, unchanged pointer appearances and absence from keyboard Tab order.
Visual comparison follows font loading; no pixel-perfect or complete accessibility
claim is made. The main application and existing Button remain untouched.

```sh
npm test --workspace=planning-poker-design-library
VOTINGCARD_BROWSER_CHANNEL=chrome npm run test:browser --workspace=planning-poker-design-library
npm run check:design-library
npm run build:design-library
```

Browser installation follows [VOTING_CARD.md](VOTING_CARD.md). The existing
`components/*.astro` export already exposes this component; no new dependency
or package export is needed.
