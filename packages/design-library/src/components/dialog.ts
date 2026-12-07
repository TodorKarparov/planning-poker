interface DialogState {
  returnFocus: HTMLElement | null;
  backdropPress: boolean;
}
const states = new WeakMap<HTMLDialogElement, DialogState>();

function available(element: HTMLElement | null): element is HTMLElement {
  return Boolean(element?.isConnected && !element.matches(':disabled') &&
    !element.closest('[inert], [hidden], dialog:not([open])') &&
    element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden');
}

/** Idempotent setup; no room state or automatic opening. */
export function initializeDialog(dialog: HTMLDialogElement): void {
  if (states.has(dialog)) return;
  const state: DialogState = { returnFocus: null, backdropPress: false };
  states.set(dialog, state);
  const dismissible = () => dialog.dataset.dialogDismissible !== 'false';
  const syncDismissal = () => dialog.setAttribute('closedby', dismissible() ? 'any' : 'none');
  syncDismissal();
  new MutationObserver(syncDismissal).observe(dialog, { attributes: true, attributeFilter: ['data-dialog-dismissible'] });
  dialog.addEventListener('cancel', event => { if (!dismissible()) event.preventDefault(); });
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (event: MouseEvent) => {
      const rect = dialog.getBoundingClientRect();
      return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
    };
    dialog.addEventListener('pointerdown', event => {
      state.backdropPress = event.target === dialog && outside(event);
    });
    dialog.addEventListener('pointercancel', () => { state.backdropPress = false; });
    dialog.addEventListener('click', event => {
      const dismiss = state.backdropPress && event.target === dialog && outside(event);
      state.backdropPress = false;
      if (!dismiss || !dismissible() || !dialog.matches(':modal')) return;
      // Older browsers must still let applications cancel backdrop dismissal.
      if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close();
    });
  }
  dialog.addEventListener('close', () => {
    if (dialog.open) return; // An earlier queued close must not steal focus after reopening.
    state.backdropPress = false;
    const target = state.returnFocus;
    state.returnFocus = null;
    if (available(target)) target.focus({ preventScroll: true });
  });
}

/** Open through the native top layer. Repeated calls preserve the current focus. */
export function openDialog(dialog: HTMLDialogElement, options: { returnFocus?: HTMLElement } = {}): void {
  initializeDialog(dialog);
  if (dialog.open) return;
  const state = states.get(dialog)!;
  const previous = dialog.ownerDocument.activeElement;
  state.returnFocus = options.returnFocus ?? (previous instanceof HTMLElement ? previous : null);
  state.backdropPress = false;
  if (!dialog.hasAttribute('aria-label') && !dialog.hasAttribute('aria-labelledby')) {
    const heading = dialog.querySelector<HTMLElement>('h1, h2, h3, h4, h5, h6');
    if (heading) {
      heading.id ||= `${dialog.id}-title`;
      dialog.setAttribute('aria-labelledby', heading.id);
    }
  }
  dialog.showModal();
  const requested = dialog.dataset.dialogInitialFocus;
  const explicit = requested ? dialog.ownerDocument.getElementById(requested) : null;
  const target = [explicit && dialog.contains(explicit) ? explicit : null,
    dialog.querySelector<HTMLElement>('[autofocus]'),
    dialog.querySelector<HTMLElement>('h1, h2, h3, h4, h5, h6')].find(available);
  if (target) {
    if (!target.matches('a[href], button, input, select, textarea, [tabindex], [contenteditable]')) target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }
}

/** Intentional application actions may close even a non-dismissible dialog. */
export function closeDialog(dialog: HTMLDialogElement, returnValue?: string): void {
  if (dialog.open) dialog.close(returnValue);
}
