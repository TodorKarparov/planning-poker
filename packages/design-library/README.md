# Planning Poker design library

A private Astro UI workspace containing 12 reusable components, shared tokens,
and optional native browser presentation helpers. The application continues to
own room state, validation, networking, voting, and navigation. The application now consumes these components through the public package exports.
See the root README for integration checks and visual-review limits.

## Start here

From the repository root, use Node.js 22.22 or newer, then:

```sh
npm ci
npm run dev:design-library
```

Open the URL printed by Astro to review the component showcase. See
[SETUP.md](SETUP.md) for browser installation, all validation commands, and the
package structure; [WORKSPACE.md](WORKSPACE.md) covers workspace integration.
Follow [AGENTS.md](AGENTS.md) when developing components.

For the developer-led application integration, use [INTEGRATION.md](INTEGRATION.md):
replacement mapping, native update contracts, CSS retirement and acceptance criteria.

Run `npm run test:consumer --workspace=planning-poker-design-library` to build and
exercise an isolated Astro app against the actual packed library. See
[SETUP.md](SETUP.md#independent-package-consumer-smoke-test) for its coverage,
browser setup and limits; it complements the component and browser suites.

## Component inventory

| Component | Purpose and documentation |
| --- | --- |
| Button | [Native button or navigation anchor; primary/secondary, lg/sm](BUTTON.md) |
| TextField | [Labelled native input, hints and errors](TEXTFIELD.md) |
| CardArtwork | [Decorative dynamic numeric SVG artwork](CARD_ARTWORK.md) |
| VotingCard | [Native selectable card button](VOTING_CARD.md) |
| YourCard | [Deck trigger with fixed-position artwork and header transition](YOUR_CARD.md) |
| VotingDeck | [Card row with original prototype opening/closing motion](VOTING_DECK.md) |
| Avatar | [Participant states, host crown, vote and reveal motion](AVATAR.md) |
| InformationPill | [Non-interactive Small status indicator](INFORMATION_PILL.md) |
| InlineAlert | [Form feedback with title and optional description](INLINE_ALERT.md) |
| LoadingSpinner | [Decorative or independently labelled loading indicator](LOADING_SPINNER.md) |
| FeedbackPanel | [Title, description, indicator and actions composition](FEEDBACK_PANEL.md) |
| Dialog | [Native modal wrapper, dismissal and focus management](DIALOG.md) |

## Public exports

There is no package-root barrel. Use the explicit public paths:

```astro
---
import 'planning-poker-design-library/tokens';
import Button from 'planning-poker-design-library/components/Button.astro';
---
<Button>Choose a card</Button>
```

| Export | Surface |
| --- | --- |
| `planning-poker-design-library/tokens` | Complete token stylesheet |
| `planning-poker-design-library/tokens/*.css` | Individual token stylesheets |
| `planning-poker-design-library/components/*.astro` | The 12 components listed above |
| `planning-poker-design-library/your-card` | YourCard presentation helper and types |
| `planning-poker-design-library/avatar` | Avatar presentation helpers and types |
| `planning-poker-design-library/voting-deck` | VotingDeck presentation helper and types |
| `planning-poker-design-library/dialog` | Native dialog lifecycle helpers |

The package is private and targets Astro `^7.4.0`; its showcase uses locked Astro
7.4.12. The package file allowlist includes tokens, component sources and their
assets/helpers. Showcase pages, layouts, styles, tests and build output are not
part of the reusable exports or the application's routes. Component documentation
lives in this repository; use the links above during handoff.

## Native browser presentation updates

Astro props establish initial HTML; they are not reactive browser state. Import
helpers from a processed browser script and retain the existing DOM elements:

- `updateYourCard(button, patch)` updates availability, value and accessible
  presentation without replacing the button or moving its card. Zero is valid.
- `updateAvatar(element, patch, options)` and `updateAvatars(updates, options)`
  apply participant presentation. Use `motion: 'none'` for initial/reconnect
  snapshots. Request `vote` or `reveal` with an application-owned `eventKey` only
  for genuine events; batch a reveal to share its start time. These helpers do
  not infer events from repeated WebSocket snapshots.
- `updateVotingDeck(element, patch, options)` updates visibility, selection and
  disabling with cancellation-safe motion. Supply `trigger`, an available
  `fallbackFocus`, and optionally `focusOnOpen`. Await its boolean completion
  result when appropriate; `false` means a newer request superseded it.
  `animate: false` settles immediately. The root is a div containing a fieldset:
  setting a root `.disabled` property is not a substitute for the helper.
- `initializeDialog`, `openDialog` and `closeDialog` use the native modal top
  layer. Configure dismissal/initial focus through documented component props;
  supply a stable return-focus element when opening if needed. Intentional
  application actions may close a non-dismissible recovery dialog.

See the individual documents for complete signatures and DOM contracts. The
application attaches event listeners and controls voting, deck toggles, selected
values, validation and recovery. Helpers preserve reduced-motion behavior.

## Integration considerations and known limitations

- Add the workspace dependency only during the application integration task.
  Import tokens once in the application's shared layout. Review existing global
  input/button/dialog rules, focus outlines, filters and specificity against scoped
  component styles before replacing markup.
- Preserve required IDs, `data-*` hooks and form attributes. Existing scripts that
  replace child HTML, swap card images or expect a particular element type must
  be adapted to the documented helpers rather than bypassing their state.
  Do not rebuild controls on every snapshot; that can discard focus and motion.
- Button defaults to `type="button"`; opt into submit explicitly. Use `href` for
  navigation. TextField forwards native input attributes; its application-owned
  validation updates must keep `aria-invalid` and the persistent message together.
  Its message already has a polite live region: avoid duplicate announcements.
  Other feedback/loading announcements remain the application's responsibility.
- Keep approved component sizes during integration; existing application mobile
  styles may assume different dimensions. Review responsive room layouts rather
  than inventing unsupported size variants.
- Known contrast concerns remain unresolved: Small primary Button text is about
  3.02:1; TextField borders/focus and card values also need design review. Consult
  each component's accessibility notes before production. Automated browser checks
  do not establish complete accessibility or screen-reader compatibility.
- The current-user Avatar's purple voting border has intentionally low visibility
  against its purple fill. No separation ring or darker border is approved; the
  fill identifies the current user, with no visible “(you)” suffix. The accessible
  description preserves identity. Names reserve two caption lines.
- CardArtwork documents source-versus-derived numbered YourCard geometry and the
  stable Small 120 × 170px footprint. Preserve these decisions when integrating.
  FeedbackPanel titles use the approved `--color-text-primary` (#201A40), even
  where older Figma screens differ. Dialog's approved backdrop is #9381FF at 30%
  opacity with 10px blur. Other documented source discrepancies remain explicit.
- Typography depends on Google Fonts: Poppins 400/500/600/700, Lobster 400,
  Alfa Slab One 400 and **Alumni Sans 500** for card corners. CSP, offline use and
  self-hosting need integration review. Fallback fonts change artwork metrics;
  wait for fonts before visual comparisons. See the foundation reference below.

## Foundation reference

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
| `shadows.css` | `--shadow-*` | Six foundation shadows, two pressed inset shadows and InlineAlert shadow |
| `gradients.css` | `--gradient-*` | Button hover and spinner gradients |
| `typography.css` | `--font-family-*`, `--text-*` | Four font families, 15 text utility styles, and card-corner tokens |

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

The six original foundation effect definitions were retrieved through Figma MCP from the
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

The foundation shadows are supplemented by `--shadow-button-primary-pressed`,
`--shadow-button-secondary-pressed` and `--shadow-inline-alert`. Their verified
specifications are documented in [Button](BUTTON.md) and [InlineAlert](INLINE_ALERT.md).

## Gradients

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

`--gradient-spinner` is the opaque white-to-purple conic gradient used by
[LoadingSpinner](LOADING_SPINNER.md). Its approved production motion starts at
Phase 4 and loops through 2 → 3 → 4 in approximately 903ms.


## Typography

The original 15 utility styles were retrieved from their linked Figma text styles in the
[Typography frame](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=238-14913).
Figma names map to lowercase CSS names by replacing slashes and spaces with
hyphens: `Body/XS SemiBold` becomes `.text-body-xs-semibold` and the token
prefix `--text-body-xs-semibold-`.

Each original utility style exposes `font-family`, `font-size`, `font-weight`, `line-height`,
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

Among these original 15 styles, Figma `AUTO` line height is represented as CSS `normal` in nine styles. Figma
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

Card corners additionally use `--text-card-corner-lg-*` and
`--text-card-corner-sm-*` tokens: Alumni Sans Medium (500), respectively 24px/24px
and 20px/20px. These are tokens used by CardArtwork, not additional `.text-*`
utility classes; the original typography styles remain unchanged.

### Font loading

`typography.css` imports Poppins (400, 500, 600, 700), Lobster (400), and
Alfa Slab One (400), plus Alumni Sans (500), using the
[Google Fonts CSS API](https://developers.google.com/fonts/docs/css2), with
`display=swap`. No framework, build tool, or separate font installation is
required. Import the token stylesheet before other CSS rules.

The font-family tokens are `--font-family-poppins`, `--font-family-lobster`,
`--font-family-alfa-slab-one`, and `--font-family-alumni-sans`, each with a generic fallback. Font loading requires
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

Historical foundation validation checked token references, imports and samples
before components existed; its original lack of browser validation is not the
current package test status. The maintained component and browser suites now
exercise actual controls and presentation updates. Use [SETUP.md](SETUP.md) to
run them; review the foundation preview separately at desktop/mobile widths.
Neither automated suite replaces Figma visual comparison or assistive-technology testing.
