# Planning Poker Design Tokens

Reusable CSS custom properties for the Planning Poker application live in `tokens/`.
`colors.css` defines all 17 colors from the Figma reference, grouped into Primary,
Background, Text, Border, and Error. Exact hexadecimal values are preserved,
including the confirmed `#62626A` and `#9689D6` values.

## Import the tokens

Import the file at the top of your application's main CSS file (adjust the path
relative to that stylesheet):

```css
@import "./tokens/index.css";
```

Alternatively, link it from your HTML (adjust the path relative to the page):

```html
<link rel="stylesheet" href="./tokens/index.css" />
```

## Use the tokens

The custom properties are declared on `:root`, making them available throughout
the application after the stylesheet is loaded. Reference them with `var()`:

```css
body {
  background-color: var(--color-background-main);
  color: var(--color-text-primary);
}
```

Names follow `--color-<category>-<name>`: the Figma name `primary / main`
becomes `--color-primary-main`. Use these shared tokens instead of repeating
hexadecimal values in application styles.

## Token files

`index.css` imports every token file. You can also import individual files when
only one category is needed. Existing color and spacing values are unchanged.

| File | Custom properties | Purpose |
| --- | --- | --- |
| `colors.css` | `--color-*` | Primary, background, text, border, and error colors |
| `spacing.css` | `--spacing-*` | Existing spacing scale, from 0px to 128px |
| `radii.css` | `--radius-*` | Border radii, preserving Figma names |
| `shadows.css` | `--shadow-*` | Six Figma effect styles for `box-shadow` |
| `gradients.css` | `--gradient-primary-button-hover` | Complete layered hover background |
| `typography.css` | `--font-family-*`, `--text-*` | Font loading, 15 text styles, and `.text-*` classes |

## Border radii

| Figma name / CSS property (with `--` prefix) | Value |
| --- | --- |
| `radius-xs` | 4px |
| `radius-sm` | 6px |
| `radius-md` | 10px |
| `radius-lg` | 20px |
| `radius-xl` | 30px |
| `radius-2xl` | 64px |
| `radius-3xl` | 100px |
| `radius-full` | 9999px |

## Shadows

All six exact effect definitions were retrieved through Figma MCP from the
[Effects frame](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=190-10074).
Each is a single visible drop shadow with normal blending. Dimensions below are
in pixels; opacity is the shadow color's alpha (shown rounded for readability).
The stylesheet rounds RGB percentages to at most two decimal places and removes
floating-point noise from alpha. Focus colors use their 8-bit hex equivalents.
Shadow offsets, blur, and spread remain unchanged. The largest RGB channel change
is less than 0.004 on a 0–255 scale.

| Token | X | Y | Blur | Spread | Opacity |
| --- | --- | --- | --- | --- | --- |
| `--shadow-elevation-sm` | 0 | 3 | 6 | 0 | 100% |
| `--shadow-button-hover` | 0 | 4 | 10 | 0 | 30% |
| `--shadow-card-selected` | 0 | 0 | 4 | 4 | 25% |
| `--shadow-modal` | 0 | 4 | 30 | -2 | 20% |
| `--shadow-text-field-focus` | 0 | 0 | 0 | 4 | 100% |
| `--shadow-text-field-focus-error` | 0 | 0 | 0 | 4 | 100% |

Figma enables `showShadowBehindNode` for elevation, selected card, and modal,
and disables it for button hover and both focus styles. CSS `box-shadow` has
no equivalent switch: outer shadows are clipped inside the border box. Use
these tokens on opaque surfaces to match the documented samples.

## Gradient

`--gradient-primary-button-hover` represents the Figma paint style `primary-button-hover`:
a linear gradient from white at stop 0 to purple (approximately `#9381FF`)
at stop 1, with 50% paint opacity, over an opaque solid purple base.
Both original stop colors have 100% alpha; the CSS stop alpha incorporates the
50% paint opacity. All paints use normal blending, and the source node opacity
is 100%.

The gradient uses a 180-degree direction with stops at 0% and 100%, removing
floating-point noise from the source transform. Purple is normalized to
`#9381FF`; the opaque base reuses `--color-primary-main`. The 50% overlay opacity
and two-layer composition are preserved. When importing `gradients.css` alone,
import `colors.css` first because the base references that shared color token.

Use the token as `background-image` or `background`. It contains two image layers
so the base fill is included. Do not apply `opacity: 0.5` to the element, since
that would also fade its content and base fill.

```css
.example-surface {
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-elevation-sm);
}

.example-hover:hover {
  background-image: var(--gradient-primary-button-hover);
  box-shadow: var(--shadow-button-hover);
}
```

No Figma shadow or gradient values are missing, and no placeholders are used.


## Typography

All 15 styles were retrieved from their linked Figma text styles in the
[Typography frame](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=238-14913).
Figma names map to lowercase CSS names by replacing slashes and spaces with
hyphens: `Body/XS SemiBold` becomes `.text-body-xs-semibold` and the token
prefix `--text-body-xs-semibold-`.

Each style exposes `font-family`, `font-size`, `font-weight`, `line-height`,
`letter-spacing`, and `text-transform` custom properties under its prefix.
The matching class applies all six properties and normal font style.
Classes set typography only; they do not set colors, margins, or layout.

| Figma style | CSS class | Font family | Size | Weight | Line height | Letter spacing |
| --- | --- | --- | --- | --- | --- | --- |
| Display/Hero | `.text-display-hero` | Lobster | 80px | 400 | 80px | 0em |
| Display/Welcome | `.text-display-welcome` | Lobster | 36px | 400 | normal | 0em |
| Heading/LG | `.text-heading-lg` | Poppins | 32px | 600 | normal | 0.03em |
| Heading/MD | `.text-heading-md` | Poppins | 20px | 500 | normal | 0em |
| Body/MD | `.text-body-md` | Poppins | 16px | 400 | 24px | 0em |
| Body/SM | `.text-body-sm` | Poppins | 14px | 400 | normal | 0em |
| Body/XS | `.text-body-xs` | Poppins | 12px | 400 | normal | 0em |
| Body/XS SemiBold | `.text-body-xs-semibold` | Poppins | 12px | 600 | normal | 0em |
| Card/Value LG | `.text-card-value-lg` | Alfa Slab One | 48px | 400 | normal | 0em |
| Card/Value SM | `.text-card-value-sm` | Alfa Slab One | 34px | 400 | normal | 0em |
| Label/SM | `.text-label-sm` | Poppins | 14px | 500 | 20px | 0em |
| Avatar/LG | `.text-avatar-lg` | Poppins | 32px | 700 | 36px | 0em |
| Avatar/SM | `.text-avatar-sm` | Poppins | 28px | 700 | 36px | 0em |
| Button/LG | `.text-button-lg` | Poppins | 24px | 500 | normal | 0.03em |
| Button/SM | `.text-button-sm` | Poppins | 16px | 500 | 24px | 0.03em |

Figma `AUTO` line height is represented as CSS `normal` in nine styles. Figma
provides no fixed numeric line height for those styles; browser font metrics
control their rendered height, which can differ from Figma. The six explicit
pixel line heights are preserved exactly. No numeric line heights were guessed.

Figma percentage letter spacing is relative to font size, so 3% becomes
`0.03em` (0.96px at 32px, 0.72px at 24px, and 0.48px at 16px). Zero percent
becomes `0em`. Both button styles preserve Figma's uppercase text transform;
all other styles retain original casing with `text-transform: none`.

After importing `tokens/index.css` (or `tokens/typography.css` on its own), apply
a text class to any appropriate HTML element:

```html
<h1 class="text-display-hero">Welcome to Scrum Poker</h1>
<p class="text-body-md">Choose a card to vote.</p>
<span class="text-card-value-lg">6.5</span>
<span class="text-body-xs-semibold">67%</span>
```

You can also apply the individual custom properties in your own stylesheet:

```css
.your-text-style {
  font-family: var(--text-heading-lg-font-family);
  font-size: var(--text-heading-lg-font-size);
  font-weight: var(--text-heading-lg-font-weight);
  font-style: normal;
  line-height: var(--text-heading-lg-line-height);
  letter-spacing: var(--text-heading-lg-letter-spacing);
  text-transform: var(--text-heading-lg-text-transform);
}
```

### Font loading

`typography.css` imports Poppins (400, 500, 600, 700), Lobster (400), and
Alfa Slab One (400) using the
[Google Fonts CSS API](https://developers.google.com/fonts/docs/css2), with
`display=swap`. No framework, build tool, or separate font installation is
required. Import the token stylesheet before other CSS rules.

The font-family tokens are `--font-family-poppins`, `--font-family-lobster`, and
`--font-family-alfa-slab-one`, each with a generic fallback. Font loading requires
network access to `fonts.googleapis.com` and `fonts.gstatic.com`; fallback fonts
appear while loading or if the request fails. For offline or self-hosted use,
replace the Google Fonts import with local `@font-face` declarations for the
same families and weights, keeping the token values unchanged.

All requested typography properties were retrieved. No styles or properties
are missing; the nine automatic line heights are intentional source settings.


## Foundation preview and validation

Open [preview.html](preview.html) directly in a modern browser. It imports
`tokens/index.css` and displays Colors, Typography, Spacing, Border Radii,
Shadows, and Gradients. No build step or framework is required. JavaScript
reads labels and values from computed custom properties; the visual samples
use the variables and existing typography classes directly. Without JavaScript,
the samples and token names remain visible, while computed value labels and
diagnostics are unavailable.

The preview keeps typography at its specified size on mobile, allowing text to
wrap rather than changing the scale. Spacing bars show actual pixel lengths;
`--spacing-0` is indicated by a baseline marker. Radius samples are wide enough
to distinguish 100px from a fully rounded shape. Gradient text sits below the
sample so it does not obscure the fill.

The status panel checks resolved token values against browser CSS support,
reports font download failures, and checks for page-level horizontal overflow.
Font loading requires network access; fallback fonts do not faithfully represent
the typography. Nine Figma AUTO line heights remain browser-dependent `normal`.
CSS outer shadows do not reproduce Figma's `showShadowBehindNode` switch.

Source validation confirmed unique custom property names, resolved references,
complete imports, all sample counts, and unchanged protected token files and
shadow dimensions. No browser connection was available during this review,
so visual rendering and font downloads still need a browser check. Open the
preview at desktop and mobile widths and review its status panel.
