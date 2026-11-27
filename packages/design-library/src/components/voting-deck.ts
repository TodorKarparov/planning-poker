import { numericValues, type NumericInput } from './card-artwork/geometry';

export interface VotingDeckPresentation {
  open?: boolean;
  selectedValue?: NumericInput | null;
  disabled?: boolean;
}
export interface VotingDeckUpdateOptions {
  animate?: boolean;
  trigger?: HTMLButtonElement;
  fallbackFocus?: HTMLElement;
  focusOnOpen?: boolean;
}

/** Exact deal-card frames from Archive.zip/style.css and index.html. */
export function votingDeckFrames(index: number): Keyframe[] {
  const spread = 360 - index * 70;
  const tilt = (index - 4) * 1.5;
  const settle = index < 5 ? -5 : 5;
  return [
    { offset: 0, opacity: 0, transform: `translate(${spread}px,155px) rotate(${tilt}deg) scale(.86)`, easing: 'cubic-bezier(.16,.75,.25,1)' },
    { offset: .65, opacity: 1, transform: `translate(${settle}px,-7px) rotate(${tilt * -.12}deg) scale(1)`, easing: 'ease-out' },
    { offset: 1, opacity: 1, transform: 'translate(0,0) rotate(0) scale(1)' },
  ];
}

type DeckState = { open: boolean; selectedValue: NumericInput | null; disabled: boolean };
type Runtime = { state: DeckState; animations: Animation[]; run: number; moving: boolean; options: VotingDeckUpdateOptions; removePreferenceListener?: () => void };
const runtimes = new WeakMap<HTMLElement, Runtime>();


function returnFocus(element: HTMLElement, options: VotingDeckUpdateOptions) {
  if (!element.contains(document.activeElement)) return;
  for (const target of [options.trigger, options.fallbackFocus]) {
    // :disabled includes inherited fieldset disabling and its native legend exception.
    if (!target?.isConnected || target.matches(':disabled') ||
      target.closest('[hidden], [inert], dialog:not([open])') || !target.getClientRects().length ||
      getComputedStyle(target).visibility === 'hidden') continue;
    target.focus({ preventScroll: true });
    if (target.ownerDocument.activeElement === target) return;
  }
}
function focusCard(element: HTMLElement) {
  const button = element.querySelector<HTMLButtonElement>('button[aria-pressed="true"]:not(:disabled)') ?? element.querySelector<HTMLButtonElement>('button:not(:disabled)');
  if (!button) return;
  button.focus({ preventScroll: true });
  // Reveal focus within this horizontal viewport without scrolling the page/YourCard.
  const viewport = element.querySelector<HTMLElement>('[data-deck-viewport]')!;
  const outer = viewport.getBoundingClientRect(), inner = button.getBoundingClientRect();
  if (inner.left < outer.left + 12) viewport.scrollLeft += inner.left - outer.left - 12;
  else if (inner.right > outer.right - 12) viewport.scrollLeft += inner.right - outer.right + 12;
}
function settle(element: HTMLElement, runtime: Runtime) {
  runtime.removePreferenceListener?.(); runtime.removePreferenceListener = undefined;
  const group = element.querySelector<HTMLFieldSetElement>('[data-deck-group]')!;
  // Finish visibility before releasing fill effects. Cancelling first exposes
  // the cards' static, opaque CSS state while the closing group is still visible.
  group.hidden = !runtime.state.open;
  for (const animation of runtime.animations) animation.cancel();
  runtime.animations = []; runtime.moving = false;
  element.removeAttribute('data-deck-motion');
  group.disabled = runtime.state.disabled || !runtime.state.open;
  element.inert = !runtime.state.open;
  if (runtime.state.open) element.removeAttribute('aria-hidden'); else element.setAttribute('aria-hidden', 'true');
}

/** Presentation only: the caller decides when to open, select, close, and send votes.
 * Resolves false if superseded, true when the requested presentation settles. */
export async function updateVotingDeck(element: HTMLElement, patch: VotingDeckPresentation, options: VotingDeckUpdateOptions = {}): Promise<boolean> {
  if (!element.matches('[data-voting-deck]')) throw new TypeError('Expected a VotingDeck root.');
  let runtime = runtimes.get(element);
  const previous = runtime?.state ?? {
    open: element.dataset.deckOpen === 'true', disabled: element.dataset.deckDisabled === 'true',
    selectedValue: (element.dataset.deckSelected || null) as NumericInput | null,
  };
  const state = { ...previous, ...patch };
  if (state.selectedValue != null && !numericValues.includes(String(state.selectedValue) as typeof numericValues[number])) throw new RangeError(`Unsupported deck value: ${state.selectedValue}`);
  if (!runtime) { runtime = { state: previous, animations: [], run: 0, moving: false, options: {} }; runtimes.set(element, runtime); }
  const settings = { ...runtime.options, ...options };
  runtime.options = settings;
  const changed = state.open !== previous.open;
  // Move focus before inert/disabled/aria-hidden can hide the active control.
  if (!state.open || state.disabled) returnFocus(element, settings);
  runtime.state = state;
  element.dataset.deckOpen = String(state.open); element.dataset.deckDisabled = String(state.disabled);
  element.dataset.deckSelected = state.selectedValue == null ? '' : String(state.selectedValue);
  for (const button of element.querySelectorAll<HTMLButtonElement>('button[data-card]')) button.setAttribute('aria-pressed', String(state.selectedValue != null && button.dataset.card === String(state.selectedValue)));
  if (settings.trigger) {
    settings.trigger.setAttribute('aria-expanded', String(state.open));
    settings.trigger.setAttribute('aria-controls', element.id);
  }
  if (!changed && options.animate !== false) {
    const group = element.querySelector<HTMLFieldSetElement>('[data-deck-group]')!;
    group.disabled = state.disabled || !state.open || runtime.moving;
    return true; // Identical or selection-only updates never restart motion.
  }
  const run = ++runtime.run;
  const group = element.querySelector<HTMLFieldSetElement>('[data-deck-group]')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const cards = [...element.querySelectorAll<HTMLElement>('[data-deck-card]')];
  const interrupted = runtime.moving;
  // As in closeDeck(): snapshot every current appearance before cancelling the
  // previous batch. No await/paint occurs between cancellation and replacement.
  const from = cards.map(card => {
    const style = getComputedStyle(card);
    return { transform: style.transform, opacity: style.opacity };
  });
  runtime.removePreferenceListener?.(); runtime.removePreferenceListener = undefined;
  if (options.animate === false || reduced.matches || typeof Animation !== 'function') {
    settle(element, runtime);
    if ((changed || interrupted) && state.open && !state.disabled && settings.focusOnOpen) focusCard(element);
    return true;
  }
  for (const animation of runtime.animations) animation.cancel();
  group.hidden = false; group.disabled = true;
  element.inert = true; element.setAttribute('aria-hidden', 'true');
  runtime.moving = true;
  element.dataset.deckMotion = state.open ? 'opening' : 'closing';
  runtime.animations = cards.map((card, index) => {
    const spread = (360 - index * 70) * .22;
    const tilt = (index - 4) * 1.5 * .65;
    const frames = state.open ? votingDeckFrames(index) : [
      from[index],
      { transform: `translate(${spread}px,130px) rotate(${tilt}deg) scale(.92)`, opacity: 0 },
    ];
    // A reopening interrupted during close begins at its visible pose; a normal
    // opening always uses the unmodified archive frames.
    if (state.open && interrupted) frames[0] = { ...frames[0], ...from[index] };
    return new Animation(new KeyframeEffect(card, frames, {
      duration: state.open ? 680 : 340,
      delay: state.open ? index * 55 : (cards.length - 1 - index) * 22,
      easing: state.open ? 'linear' : 'cubic-bezier(.4,0,.65,1)',
      fill: 'both',
    }), document.timeline);
  });
  // Idle construction avoids transient forward autoplay and play() auto-rewinds.
  // Both independent sequences advance normally; closing never reverses opening.
  const now = Number(document.timeline.currentTime);
  for (const animation of runtime.animations) {
    animation.currentTime = 0;
    animation.startTime = now;
  }
  const onPreference = () => {
    if (!reduced.matches || runtime!.run !== run) return;
    settle(element, runtime!);
    if (state.open && !state.disabled && settings.focusOnOpen) focusCard(element);
  };
  reduced.addEventListener('change', onPreference);
  runtime.removePreferenceListener = () => reduced.removeEventListener('change', onPreference);
  await Promise.allSettled(runtime.animations.map(animation => animation.finished));
  if (runtime.run !== run) return false;
  // Reduced motion may already have settled the same request.
  const wasMoving = runtime.moving;
  settle(element, runtime);
  if (wasMoving && state.open && !runtime.state.disabled && settings.focusOnOpen) focusCard(element);
  return true;
}
