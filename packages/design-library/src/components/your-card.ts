import { numericValues, type NumericInput } from './card-artwork/geometry';

/** Presentation state only; callers own voting and deck state. */
export interface YourCardUpdate {
  value?: NumericInput | null;
  disabled?: boolean;
}

export function yourCardLabel(label: string, value: NumericInput | null, disabled: boolean): string {
  return value === null || value === undefined
    ? `${label}. ${disabled ? 'No vote selected.' : 'Choose a card.'}`
    : `${label}: ${value}.${disabled ? '' : ' Change your vote.'}`;
}

/** Patch the existing native button; no listeners, voting logic, or automatic deck updates. */
export function updateYourCard(button: HTMLButtonElement, update: YourCardUpdate): void {
  const root = button.closest<HTMLElement>('[data-your-card]');
  const face = button.querySelector<HTMLElement>('[data-your-card-face]');
  if (!root || !face) throw new TypeError('Expected a YourCard button.');
  const current = button.dataset.yourCardValue ?? '';
  const next = Object.hasOwn(update, 'value') ? update.value == null ? '' : String(update.value) : current;
  if (next !== '' && !numericValues.includes(next as typeof numericValues[number])) throw new RangeError(`Unsupported card value: ${next}`);
  // Validate and prepare before mutating so invalid input leaves the current presentation intact.
  const template = [...root.querySelectorAll<HTMLTemplateElement>('template[data-your-card-template]')]
    .find(node => node.dataset.yourCardTemplate === next);
  if (!template) throw new Error(`Missing YourCard artwork template: ${next}`);
  if (next !== current) face.replaceChildren(template.content.cloneNode(true));
  button.dataset.yourCardValue = next;
  button.value = next;
  if (update.disabled !== undefined) button.disabled = update.disabled;
  const hint = root.querySelector<HTMLElement>('[data-your-card-hint]');
  if (hint) {
    const showHint = button.disabled && !!hint.textContent?.trim();
    hint.setAttribute('aria-hidden', String(!showHint));
    const descriptions = new Set((button.dataset.yourCardDescription ?? '').split(/\s+/).filter(Boolean));
    if (showHint) descriptions.add(hint.id);
    if (descriptions.size) button.setAttribute('aria-describedby', [...descriptions].join(' '));
    else button.removeAttribute('aria-describedby');
  }
  if (button.hasAttribute('data-your-card-auto-label')) {
    const label = root.querySelector('[data-your-card-label]')?.textContent ?? 'Your card';
    button.setAttribute('aria-label', yourCardLabel(label, next === '' ? null : next as NumericInput, button.disabled));
  }
}
