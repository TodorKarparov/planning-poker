# TextField

A native, single-line input with an associated label and optional supporting text.
[Figma reference: Input Field](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=60-12909).

```astro
---
import TextField from 'planning-poker-design-library/components/TextField.astro';
---
<TextField id="name" label="Your name" name="name" required
  value="Ada" autocomplete="nickname" data-name hint="Choose a display name." />
<TextField label="Invite link" name="invite" inputmode="url"
  error="This invite is incomplete." />
```

## API and native behavior

- `label` (required): visible label, associated with the input.
- `id` (optional): input ID. If omitted, a UUID is generated once at server render;
  its label/message associations remain stable for that rendered instance. Supply
  an ID when scripts or links need a predictable value across requests or rebuilds.
- `type`: `text` (default), `email`, `url`, `tel`, or `password`. Figma specifies
  text appearance; no password reveal controls, icons, search chrome or other
  specialized input widgets are added.
- `hint` / `error`: optional strings. Error replaces hint and establishes
  `aria-invalid="true"`, even if the caller supplied `aria-invalid="false"`.
- `labelId` / `errorId`: optional overrides, defaulting to `${id}-label` and
  `${id}-error`. Keep all caller-provided IDs unique within the document.
- `wrapperClass`: optional layout class for the containing grid. Native `class`
  and `class:list` are merged onto the input, along with other native attributes.

`name`, `value`, `required`, `autocomplete`, `maxlength`, `readonly`, `disabled`,
`form`, `aria-*`, `data-*`, and other supported input attributes reach the real
input. No application limits, validation, state, networking or submission logic
is included. The component contains no browser JavaScript. Astro props establish
initial markup, rather than reactive client state.

## Messages and application updates

A single persistent paragraph with ID `errorId` contains `error || hint`.
This differs from separate hint/error nodes to keep one stable description when
an application replaces the text. The paragraph is empty and collapsed when
neither is present; a hint stays visible independently of focus. It uses
`aria-live="polite"` and `aria-atomic="true"` to announce application updates.
Actual screen-reader announcement behavior still needs assistive-technology testing.

Caller `aria-describedby` IDs are merged and deduplicated with the message ID,
even while the region is empty, so later error updates keep their association.
Externally supplied `aria-invalid` is preserved when there is no initial error.
For subsequent validation, the application owns `.value`, `aria-invalid`, and the
message region's `textContent`; clear or restore the hint when clearing an error.
The `${id}-error` default and optional `labelId` support the existing application's
DOM conventions. No automatic input/change/blur listeners are installed.

## Appearance and state mapping

The input is 56px high, with 16px horizontal padding, zero configured vertical
padding, a 1px border and a 10px radius. Outer and input widths are 100%, minimum
width is zero, and box sizing is border-box. Both label/input and input/message
gaps are 6px. These gaps and the 1px border remain component-level values; no
foundation tokens were changed. Figma's 360/362px inconsistencies are normalized
to a stable container-controlled width. Showcase examples are 360px, capped by
the available space. Labels/messages wrap for longer content; input text remains
single-line and scrolls natively. The 82px/106px reference heights apply to the
single-line labels/messages shown in Figma; longer content grows naturally.

- Label: existing Label/SM tokens; Poppins 500, 14px/20px, primary text.
- Input/value: Body/MD tokens; Poppins 400, 16px/24px, primary text.
- Placeholder: secondary text, opacity 1.
- Supporting text: Body/XS tokens; Poppins 400, 12px/normal, secondary text for
  hints and error text when `aria-invalid="true"`.
- Default: white cards background and subtle border.
- `:focus`: light-primary border and text-field-focus shadow.
- Invalid: error border; invalid `:focus` uses text-field-focus-error shadow.
- `:disabled`: disabled background, subtle border, opacity 1 and no focus ring.
  The label/placeholder colors match Figma; disabled takes precedence over invalid
  border styling when the application supplies both states (not specified in Figma).

No artificial focus/filled/error state prop exists. `:focus` suppresses the
redundant browser outline: the Figma border and outer ring are the complete
focus treatment for both pointer and keyboard navigation. No animations or
transitions are introduced. Read-only fields retain the normal visual treatment
because Figma supplies no separate design. Native browser autofill and specialized
input behaviors may affect rendering and require review during integration.

## Accessibility and integration limitations

Figma's subtle control border is approximately 1.50:1 against white; the focus
border is 2.46:1 and pale ring 1.16:1. These need design review before production.
Colors remain unchanged, and no additional browser outline is applied. The
Figma border and outer ring remain visible for pointer and keyboard focus. No
claim of complete accessibility compliance is made. Focus plus error remains visible and the error
message provides a textual cue in addition to color.

The application's global input, label, paragraph and invalid styles may conflict
with library styles. A separate integration pass is needed; application files
are unchanged. The reusable component does not implement room-name rules or
invite parsing.

The showcase demonstrates all 11 Figma combinations with the actual component.
Focus simulation is scoped to the showcase; the interactive area has real input
behavior and an externally supplied error, without a new validation demo.

Run `npm test --workspace=planning-poker-design-library`,
`npm run check:design-library`, and `npm run build:design-library` from the root.
Rendering tests verify labels/IDs, forwarded attributes, hint/error precedence,
description merging, disabled/read-only markup, and default type. Browser checks
are committed in `tests/browser/text-field.test.mjs`: label activation, real
pointer/keyboard focus and error-focus colors/rings, blur, persistent hints and
application-owned error updates, disabled/inherited-disabled and read-only
behavior, required/native submission and external form association. They also
verify geometry/typography and light/dark forced-colors behavior in Chrome. In
that emulation the system border changes on focus while shadows are suppressed;
this is not a claim of universal high-contrast or screen-reader compliance. Run
`npm run test:browser --workspace=planning-poker-design-library` for these tests.
