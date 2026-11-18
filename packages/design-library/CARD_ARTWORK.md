# Numeric card artwork

`CardArtwork.astro` is decorative, presentational SVG artwork. It does not render
buttons, own voting/deck state, or implement YourCard/VotingCard interactions.

Sources: [Card set 78:4481](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=78-4481)
and [numbered YourCard examples](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=71-4047).

```astro
---
import CardArtwork from 'planning-poker-design-library/components/CardArtwork.astro';
---
<CardArtwork value={0} />
<CardArtwork value="13" size="sm" selected />
<CardArtwork value="5" context="your-card" size="sm" />
```

## API

- `value` (required): `0`, `1`, `2`, `3`, `5`, `8`, `13`, `21`, or `34`, as a
  number or string. Zero is valid. Unsupported values throw during rendering.
- `size`: `lg` (default) or `sm`.
- `context`: `deck` (default) or `your-card` (numbered artwork only).
- `selected`: default false. Adds `--shadow-card-selected` for deck artwork only;
  ignored in the YourCard context, which has no automatic selection glow.
- Caller classes and ordinary span attributes are forwarded. The wrapper is
  always `aria-hidden="true"`; the internal SVG is decorative and not focusable.

A future interactive parent must supply its own accessible name and keyboard
behavior. The showcase identifies the decorative artwork through table headers.
This component has no client JavaScript. Changing an Astro prop does not create
reactive client state; future application integration needs a presentation-update
contract and remains outside Stage 1.

## Composition and geometry

External SVG files contain the white card face, outer border, and two open inner
border segments. The source cubic curves are retained from Figma exports; only
the straight intervals hidden by the original white cover rectangles are removed.
There are no masking rectangles, clipping overlays, or baked-in numbers. Long
paths stay in the assets, never in the Astro component.

The component renders one SVG coordinate system containing an external `<image>`
and three dynamic `<text>` elements. Bottom-right text retains Figma's translated
180-degree rotation. Per-value deck positions and text baselines are recorded in
`src/components/card-artwork/text-positions.json`, extracted with live-text SVG
exports (`svgOutlineText: false`). No CSS absolute positioning is used.

Nine external profiles cover deck Large/Small single/double digits, the distinct
Small zero, and numbered YourCard Large/Small single/double digits. Imports use
`?url&no-inline` so production builds emit real SVG files. The existing package
allowlist includes these assets and their private geometry helper under
`src/components/`; showcase files are not exported or packaged.

| Context | Size | Layout footprint | Center font | Corner font |
| --- | --- | --- | --- | --- |
| Deck | lg | 118 × 167px | Alfa Slab One 400, 48px | Alumni Sans 500, 24px |
| Deck | sm | 100 × 142px | Alfa Slab One 400, 34px | Alumni Sans 500, 20px |
| Numbered YourCard | lg | 140 × 200px | Alfa Slab One 400, 56px | Alumni Sans 500, 28px |
| Numbered YourCard | sm | 120 × 170px outer; 118.3 × 169px artwork | Alfa Slab One 400, 48px | Alumni Sans 500, 24px |

Figma's strokes are OUTSIDE the frame. The external exports include their bleed;
SVG overflow remains visible to preserve this geometry without shrinking the
artwork. Keep sufficient surrounding space to avoid clipping outside strokes or
the selected glow. External SVG intrinsic dimensions are preserved, with the
original export-origin offset accounted for in the composition.

Small YourCard artwork is centered within the approved 120 × 170px footprint,
with 0.85px horizontal and 0.5px vertical content offsets. Large YourCard's
140.000015px width is represented as 140px. Existing per-value deck geometry,
including Small zero's slightly different scaling and corner asymmetries, is
preserved rather than silently normalized.

## Verified source versus derived YourCard values

All nine deck values have measured Large and Small coordinates. Figma supplies
only the value 5 in the numbered YourCard examples. That value uses its exact
exported baselines and positions. Other YourCard values use the deck's measured
horizontal per-value offsets scaled to the YourCard font size, keeping the
measured YourCard baselines. Double-digit gap width uses the source deck's
30/25 ratio. These compositions are explicit derivations, not independently
verified YourCard variants. Review them visually before interactive integration.

## Tokens and fonts

Existing central Card/Value LG and SM typography tokens are unchanged. The
foundation adds Alumni Sans Medium loading, its family token, and corner LG/SM
font/size/weight/line-height/tracking tokens. The font-loading approach remains
the existing Google Fonts import; network access is required to load the fonts.
YourCard's 56px central and 28px corner overrides remain component-level values.
SVG text uses exported baselines; CSS line-height is not used to guess placement.

Text uses `--color-primary-light`. External geometry preserves the corresponding
Figma hex values: #A798FD decoration, #C6BFE9 outer border, and a white face.
The selection glow uses the existing `--shadow-card-selected` token.

## Validation and remaining limitations

The showcase contains 54 compositions: nine values across both deck sizes in
Default/Selected appearance, plus both numbered YourCard sizes. Automated tests
verify all values, live SVG text, external asset emission, open border paths,
footprints, rotation markup, and decorative semantics. Existing component tests
remain part of the same suite.

Chrome validation checks both actual fonts loaded, all external assets, sizes,
typography, colors, rotation, selection shadows and responsive table scrolling.
Rendered single/double-digit rows are compared visually with original Figma PNG
exports. SVG/font rasterization can vary between Figma and browsers; no universal
pixel-perfect claim is made. The original light-purple numeric text is preserved
and needs contrast review before production integration. No interactive control
accessibility or screen-reader behavior is claimed for this decorative artwork.

Run from the root:

```sh
npm test --workspace=planning-poker-design-library
npm run check:design-library
npm run build:design-library
```
