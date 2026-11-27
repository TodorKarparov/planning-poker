# FeedbackPanel

Reusable presentation for feedback pages and dialog content. It owns no error mapping, loading state, navigation handlers, announcements, or dialog behavior.

## References

- [Error Template](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=263-18696), including both templates.
- [Room ended](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=282-24672).
- [Connection lost](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=282-24711).

## API

| Property | Default | Purpose |
| --- | --- | --- |
| `title: string` | Required | Plain-text heading, safely escaped. |
| `headingLevel?: 1 \| 2 \| 3 \| 4 \| 5 \| 6` | `2` | Semantic heading level; appearance stays Heading/MD. |
| Native section attributes | — | IDs, classes, `class:list`, `data-*`, ARIA attributes, `hidden`, etc. |

The default slot is the description and may contain plain text or paragraphs. Optional named slots are `indicator` (after the content) and `actions` (last). Missing slots produce no wrappers or reserved gaps. Slot content retains its native semantics and behavior.

```astro
---
import FeedbackPanel from 'planning-poker-design-library/components/FeedbackPanel.astro';
import LoadingSpinner from 'planning-poker-design-library/components/LoadingSpinner.astro';
import Button from 'planning-poker-design-library/components/Button.astro';
---
<FeedbackPanel id="connection-feedback" title="Connection lost" headingLevel={2}>
  Trying to reconnect.<br />Please, wait...
  <LoadingSpinner slot="indicator" />
  <Button slot="actions" size="sm" variant="secondary" id="leave-room">Leave Room</Button>
</FeedbackPanel>
```

The application attaches any Leave Room behavior. Use Button’s native anchor rendering for styled navigation, such as `<Button slot="actions" href="/" size="sm" variant="secondary">Go to Homepage</Button>`. Ordinary native anchors are also supported; FeedbackPanel does not attach navigation handlers.

## Layout and tokens

The panel fills its container up to 545px, uses border-box sizing and no fixed height, border, or shadow. It preserves 24px vertical / 48px horizontal padding (`--spacing-24`, `--spacing-48`), a 20px radius (`--radius-lg`), and `--color-background-main`.

Heading/MD and Body/MD use the existing typography classes, with `--color-text-primary` and `--color-text-secondary`. Content is centered. The title-to-description gap is `--spacing-16`; section gaps use `--spacing-32`. Actions use a centered wrapping flex row with a `--spacing-16` gap.

Long words can wrap. Slotted actions are constrained to the content width. Direct existing Small/Large Buttons retain their 52px/80px minimum heights and grow vertically if their labels must wrap; these layout overrides are scoped inside FeedbackPanel. Button artwork and dimensions are shared between native buttons and anchors. Keep action controls directly in the slot (use an Astro Fragment for multiple actions); custom wrapper elements must handle their own internal layout.

## Accessibility and integration

The root is a section named by its heading, without automatic `alert`, `status`, live-region, modal, autofocus, or keyboard behavior. Choose heading levels for the surrounding document. Caller-specified `aria-labelledby` overrides the default.

The root gets a unique ID once when rendered if no ID is provided. Heading and description IDs are `${id}-title` and `${id}-description` (description only when supplied). These associations stay stable during native browser updates; supply an explicit ID when another element, such as a future Dialog, needs predictable references. Callers may supply `aria-describedby` themselves.

The spinner remains decorative beside the visible description and respects reduced motion. Native links and buttons keep their keyboard interactions and focus outlines. Announcements, modal focus management, retries, reconnect logic, navigation, and error state remain application-owned. Existing application selectors and recovery-dialog behavior are unchanged; integration has not been performed.

## Verified differences and limitations

- **Approved title color for every FeedbackPanel: `--color-text-primary` (`#201A40`).** This standardizes the standalone screens that previously used `#2A1E2A`. The Figma screen will be updated separately; no special color prop, new token, or old-color override is needed.
- The final room-ended Figma action row is 460px wide inside 449px of content. Actions here wrap within the content area instead of overflowing its padding. The showcase now uses Button-styled native anchors. The two full navigation labels wrap onto separate rows at 545px rather than reproducing the Figma overflow.
- The room-creation-failure showcase is a composition example. The latest final form uses InlineAlert for this error; it does not establish a separate FeedbackPanel variant.
- Small primary Button text contrast remains the known unresolved Button design issue. Its colors have not been changed by this task.

Component tests cover headings, generated IDs, slots, attributes, escaping, and explicit ARIA semantics. Browser tests cover loaded-font geometry, colors, spacing, responsive wrapping, real keyboard focus/activation, native links, hidden behavior, and reduced-motion composition. Visual review compares the connection example with Figma at 545px, plus desktop/mobile screenshots at 1× and 2× display scale. Validation uses Chrome and does not establish full assistive-technology or cross-browser compliance.

## Future Dialog backdrop (documentation only)

The [connection-lost overlay, node 282:24710](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=282-24710) has a purple solid fill at **30% opacity** and a **10px background blur**. The fill opacity applies to the backdrop, not the panel or its contents; the blur affects the scene behind it. These are verified Figma specifications reserved for the upcoming Dialog wrapper. No backdrop styles, tokens, or Dialog implementation are added to FeedbackPanel.
