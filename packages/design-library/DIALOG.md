# Dialog

A native modal shell for slotted [FeedbackPanel](FEEDBACK_PANEL.md) content. It adds no feedback layout, error variants, room state, navigation, or announcements.

Figma references: [connection-loss overlay](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=282-24710), [connection-lost content](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=282-24711), and [reconnection failed](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=282-24748).

## API and composition

- `dismissible?: boolean = true`: permits Escape and backdrop dismissal. `false` prevents both, while intentional application actions can still close the modal.
- `initialFocus?: string`: ID of an element **inside** the dialog. Otherwise, focus goes to a usable `[autofocus]` element, then the first heading. If necessary, a heading gets `tabindex="-1"` for programmatic focus. With no suitable target, native dialog focus applies.
- Native attributes, IDs, classes, `class:list`, and ARIA/data attributes are forwarded. A unique root ID is generated when omitted.
- Default slot: compose FeedbackPanel with its description, indicator and actions slots. Content is not duplicated or re-styled.
- `open` is deliberately excluded and filtered: setting this HTML attribute alone would create a non-modal dialog. Use `openDialog()` instead. `closedby` is library-controlled: `any` when dismissible, `none` otherwise.

```astro
---
import Dialog from 'planning-poker-design-library/components/Dialog.astro';
import FeedbackPanel from 'planning-poker-design-library/components/FeedbackPanel.astro';
import LoadingSpinner from 'planning-poker-design-library/components/LoadingSpinner.astro';
import Button from 'planning-poker-design-library/components/Button.astro';
---
<Button id="show-connection">Show connection status</Button>
<Dialog id="connection" dismissible={false}
  aria-labelledby="connection-content-title" aria-describedby="connection-content-description">
  <FeedbackPanel id="connection-content" title="Connection lost">
    Trying to reconnect.<br />Please, wait...
    <LoadingSpinner slot="indicator" />
    <Button id="leave-room" slot="actions" size="sm" variant="secondary">Leave Room</Button>
  </FeedbackPanel>
</Dialog>
<script>
  import { openDialog, closeDialog } from 'planning-poker-design-library/dialog';
  const dialog = document.querySelector<HTMLDialogElement>('#connection')!;
  document.querySelector('#show-connection')!.addEventListener('click', () => openDialog(dialog));
  document.querySelector('#leave-room')!.addEventListener('click', () => closeDialog(dialog, 'leave'));
  // The application handles leaving/reconnecting and may listen for native close/cancel events.
</script>
```

## Browser behavior

`openDialog(element, { returnFocus?: HTMLElement })` initializes once, remembers the active element (or the supplied return target), calls native `showModal()`, and sets initial focus. Opening an already-open dialog is a no-op. If no accessible name is supplied, the helper associates the first heading using its existing or generated stable ID. Provide an explicit label when content has no heading; provide `aria-describedby` when appropriate for the description's structure.

`closeDialog(element, returnValue?)` calls native `close()`. Native `dialog.close()`, Escape, and forms with `method="dialog"` are also supported. The close listener restores a connected, visible, enabled return target without scrolling. Supply `returnFocus` for a stable application fallback if an opener will be removed or disabled. Unusable return targets are not forcibly focused; native browser fallback remains. Queued close events do not steal focus after an immediate reopen.

The component's small browser script attaches dismissal/close listeners idempotently. Call the exported helper to get its initial-focus and return-target behavior; calling `showModal()` directly uses the browser's own initial-focus and restoration defaults. Native modal top-layer behavior provides focus containment and makes background controls inert; no custom Tab trap or document-wide focus handlers are added. Browser chrome remains accessible.

Browsers supporting `closedBy` handle backdrop dismissal natively. Other browsers use a pointer fallback requiring both the press and click outside the dialog's rectangle. Content clicks, scrollbars and inside-to-outside drags do not dismiss it. Both paths dispatch a cancellable `cancel` event before closing; applications may prevent it, just as they may prevent Escape. Live `data-dialog-dismissible` changes synchronize `closedby` without rebuilding the element. The cancel guard also protects non-dismissible dialogs in browsers that ignore `closedby`. Dismissal does not run business logic or emit an invented room event.

## Appearance and responsive behavior

The shell is transparent, has no border, padding or shadow, and centers unchanged FeedbackPanel content at up to 545px. It reserves 16px of viewport clearance on all sides and scrolls vertically when content exceeds the available dynamic viewport height. Modal and backdrop scroll containment progressively prevents scrolling the underlying page where supported, without removing its scrollbar. FeedbackPanel retains ownership of its fill, radius, typography, spacing, and wrapping actions. No modal animation is added; a slotted LoadingSpinner respects reduced motion independently.

**Approved backdrop:** `--color-primary-main` (`#9381FF`) at **30% opacity**, with **10px background blur**. CSS `color-mix()` preserves the existing token without adding a new foundation value. Inspection found the original Figma overlay uses a darker purple; this implementation follows the explicitly approved brighter color. The opacity and blur belong to `::backdrop`, leaving foreground content opaque and sharp.

## Validation and boundaries

The showcase opens connection-lost and reconnection-failed examples and lets reviewers enable or disable Escape/backdrop dismissal. Leave Room closes the preview; Try Again switches to the connection example. These are showcase behaviors only.

Tests cover native modal semantics, attribute forwarding and package exports; actual keyboard focus, restoration, initial-focus targets, native form closure, Escape/backdrop cancellation, pointer drags, repeated initialization and immediate reopen; desktop centering, the 545 × 306px / 545 × 226px Figma compositions, short mobile viewports, and reduced motion. Visual review uses loaded fonts and desktop/mobile screenshots. Chrome validation does not establish complete assistive-technology or cross-browser compliance.

No main-application dialog, selectors, recovery handling or networking has been integrated or changed. Its existing recovery code currently blocks Escape and restores focus to a stable room heading; preserve those application requirements during a separate integration task.
