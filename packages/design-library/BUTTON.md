# Button

`src/components/Button.astro` renders a native HTML button, or a native anchor when `href` is provided, with no client-side
JavaScript. It imports the existing foundation tokens; it does not import
showcase styles. The Figma source is [Buttons, node 60:12653](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=60-12653).

```astro
---
import Button from 'planning-poker-design-library/components/Button.astro';
---

<Button type="submit">Create room</Button>
<Button variant="secondary" size="sm" disabled>Invite people</Button>
<Button id="invite" aria-expanded="false" aria-controls="share">Invite people</Button>
<Button href="/" variant="secondary" size="sm">Go to Homepage</Button>
```

## API

- `variant`: `primary` (default) or `secondary`.
- `size`: `lg` (default) or `sm`.
- `href`: optional string or URL. When provided (including an empty string), renders a native anchor. Omit it or pass `null`/`undefined` for a button.
- `type`: native button type; defaults to `button` in button mode. Pass `submit` explicitly for form submission. Link mode has no default type; an explicit anchor MIME type is supported.
- Default slot: custom label. Keep content non-interactive and provide an accessible name.
- Native button attributes are forwarded, including `disabled`, `hidden`, `id`,
  `name`, `value`, `form`, `aria-*`, and `data-*`. Caller `class` and `class:list`
  are merged with the component classes. Application scripts can attach native
  DOM listeners; this component does not implement React-style callback props.

Link mode forwards native anchor attributes such as `target`, `rel`, `download`,
`hreflang`, `referrerpolicy`, IDs, classes, and ARIA/data attributes. It adds no
button role, `aria-disabled`, click handler, or form participation. Button-only
form attributes, `disabled`, `aria-disabled`, and `aria-pressed` are excluded
from anchors even if supplied through untyped spreads. Button type values
`button`, `submit`, and `reset` are also excluded from anchors. There is no
disabled-link mode: render a disabled native button or ordinary text when
navigation is unavailable. The typed API rejects `disabled` in link mode.

There is no state prop, icon API, loading state, or automatic
responsive size switching. Transient pressed appearance is not a persistent
`aria-pressed` toggle. Native ARIA attributes may be supplied by the caller.

## Geometry and styling

Large buttons are 80px high with 44px horizontal padding. Small buttons are 52px
high with 28px horizontal padding. Both have a 64px radius, configured 8px vertical
padding, and centered content. Secondary borders are 3px and included in the
specified height using `box-sizing: border-box`. Width follows the label and
includes padding and any border. Fractional Figma exceptions are normalized;
no example-label widths are hardcoded. Labels remain on one line. Long labels
and constrained containers require layout decisions by the consumer.

Button typography uses the existing `--text-button-lg-*` and
`--text-button-sm-*` tokens, with uppercase styling and 3% tracking. Large line
height remains `normal`, matching Figma Auto; small line height is 24px.

All colors match Figma, including #FCFDFD primary text, #C6BFE9 disabled primary
fill (the existing `--color-border-cards` token), #73699B disabled labels, and
#AAA3CD disabled secondary borders. Disabled buttons use opacity 1. Secondary
default and disabled fills are transparent. Hover uses the existing gradient
and hover-shadow tokens. Pressed states use the two new inset-shadow tokens:
`--shadow-button-primary-pressed` and `--shadow-button-secondary-pressed`.
No changes were made to the foundation spacing scale.

## Interaction and accessibility

Hover applies to enabled buttons and native links on hover-capable devices.
`:active` overrides hover using the same styles for both elements. Native `disabled` prevents activation and removes
the control from normal keyboard navigation, including when disabled by an
ancestor fieldset. `:focus-visible` uses an automatic browser outline; no custom
focus design has been invented. Enter/Space, forms, labels, and native disabled
behavior are handled by the browser. Anchors retain native link activation
(Enter, mouse navigation, browser context menus and modifier-key behavior);
Space does not activate a link. Links inside disabled fieldsets remain links.
No transitions or animations are used.

**Contrast issue — resolve before production integration:** the small primary
button's Figma colors (#FCFDFD text on #9381FF) have approximately 3.02:1 contrast.
At 16px/500, that is below the 4.5:1 normal-text target. The lighter hover gradient
also needs contrast review. These colors are deliberately preserved, not fixed
silently. The showcase repeats this warning. Large-button hover contrast also
needs review before production use.

Focus combinations, custom focus styling, responsive wrapping, loading, icons,
and transition timing are not specified by Figma. The component adds no values
for those features. Disabled takes precedence over interactive states; focus
remains independent of hover/active.

The development showcase uses this actual component for all examples. Static
states are simulated by CSS only in `src/pages/index.astro`, using forwarded
`data-preview-state` attributes and private styling variables. Those selectors
are not part of the library component or public state API. The interactive
section has no simulation selectors. Native form semantics are verified by
automated component-rendering tests, separate from the visual showcase.

Run `npm test --workspace=planning-poker-design-library` from the repository
root. The tests build an isolated temporary Astro fixture using the actual
Button component and check default/explicit types, disabled behavior attributes,
form attributes, accessible attributes, custom classes, and slot labels, native anchor rendering, attribute forwarding, and button-only
attribute filtering. Browser tests exercise both variants and sizes through
actual hover, pressed and keyboard focus states; they also check native link
activation and button form submission. The
fixture is removed after the test run and never becomes a showcase route.

The application's global button rules include filters, opacity and contextual
sizes that can conflict with the library. Production adoption needs a separate
integration pass; this change does not modify application code or styles.
