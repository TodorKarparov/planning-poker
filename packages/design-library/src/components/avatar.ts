import { numericValues, type NumericInput } from './card-artwork/geometry';

export interface AvatarPresentation {
  name?: string;
  initial?: string;
  size?: 'lg' | 'sm';
  host?: boolean;
  currentUser?: boolean;
  voted?: boolean;
  revealed?: boolean;
  value?: NumericInput | null;
}

export function resolveAvatar(presentation: AvatarPresentation) {
  const { name = '', initial, size = 'lg', host = false, currentUser = false,
    voted = false, revealed = false, value = null } = presentation;
  if (!['lg', 'sm'].includes(size)) throw new RangeError(`Unsupported Avatar size: ${size}`);
  const occupied = Boolean(name.trim());
  if (occupied && value !== null && !numericValues.includes(String(value) as typeof numericValues[number])) throw new RangeError(`Unsupported avatar value: ${value}`);
  if (occupied && revealed && voted && value === null) throw new TypeError('A revealed vote requires a value, including zero.');
  const first = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(name.trim())][0]?.segment ?? '';
  const glyph = !occupied ? '' : revealed ? voted ? String(value) : '-' : initial ?? first.toLocaleUpperCase();
  const description = occupied
    ? [name, currentUser ? 'You' : '', host ? 'Host' : '', revealed ? voted ? `Vote: ${value}` : 'Did not vote' : voted ? 'Has voted' : 'Has not voted'].filter(Boolean).join('. ') + '.'
    : 'Empty seat';
  return { occupied, name, glyph, size, host: occupied && host, currentUser: occupied && currentUser,
    voted: occupied && voted, revealed: occupied && revealed, description };
}

export interface AvatarUpdateOptions {
  /** Omit for a normal update; use none to explicitly settle running motion. */
  motion?: 'none' | 'vote' | 'reveal';
  /** Opaque application event identity; required when requesting motion. */
  eventKey?: string;
}

const presentations = new WeakMap<HTMLElement, AvatarPresentation>();
const events = new WeakMap<HTMLElement, Partial<Record<'vote' | 'reveal', string>>>();
type RunningMotion = { signature: string; settle: () => void };
const running = new WeakMap<HTMLElement, RunningMotion>();

function previousPresentation(element: HTMLElement): AvatarPresentation {
  return presentations.get(element) ?? {
    name: element.querySelector('[data-avatar-name]')?.textContent ?? '',
    initial: element.dataset.avatarInitial || undefined,
    size: element.dataset.avatarSize as 'lg' | 'sm',
    host: element.dataset.avatarHost === 'true', currentUser: element.dataset.avatarCurrentUser === 'true',
    voted: element.dataset.avatarVoted === 'true', revealed: element.dataset.avatarRevealed === 'true',
    value: element.dataset.avatarRevealed === 'true' && element.dataset.avatarVoted === 'true'
      ? element.querySelector('[data-avatar-glyph]')?.textContent as NumericInput : null,
  };
}

function prepare(element: HTMLElement, patch: Partial<AvatarPresentation>, options: AvatarUpdateOptions) {
  if (!element.matches('[data-avatar]')) throw new TypeError('Expected an Avatar root.');
  if (options.motion && !['none', 'vote', 'reveal'].includes(options.motion)) throw new TypeError('Unsupported Avatar motion.');
  if (options.motion && options.motion !== 'none' && !options.eventKey) throw new TypeError('Avatar motion requires an application eventKey.');
  const previous = resolveAvatar(previousPresentation(element));
  const next = { ...previousPresentation(element), ...patch };
  const state = resolveAvatar(next); // Validate before changing the DOM or cancelling motion.
  return { element, previous, next, state, options };
}

type Prepared = ReturnType<typeof prepare>;
function signature(state: Prepared['state']) {
  return JSON.stringify([state.occupied, state.glyph, state.size, state.voted, state.revealed, state.currentUser]);
}
function timelineNow(): number | undefined {
  const time = document.timeline.currentTime;
  return typeof time === 'number' ? time : undefined;
}

function startMotion(update: Prepared, motion: 'vote' | 'reveal', startTime: number | undefined) {
  const { element, previous, state } = update;
  const rotor = element.querySelector<HTMLElement>('[data-avatar-rotor]')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches || typeof rotor.animate !== 'function') return;
  const animations: Animation[] = [];
  const oldGlyphs = [...element.querySelectorAll<HTMLElement>('[data-avatar-old-glyph]')];
  const record: RunningMotion = {
    signature: signature(state),
    settle() {
      if (running.get(element) !== record) return;
      running.delete(element);
      reduced.removeEventListener('change', onPreferenceChange);
      for (const animation of animations) animation.cancel();
      for (const glyph of oldGlyphs) { glyph.hidden = true; glyph.textContent = ''; }
      element.removeAttribute('data-avatar-motion');
    },
  };
  function onPreferenceChange() { if (reduced.matches) record.settle(); }
  running.set(element, record);
  reduced.addEventListener('change', onPreferenceChange);
  element.dataset.avatarMotion = motion;
  const animate = (target: Element, frames: Keyframe[], duration: number, easing: string) => {
    const animation = target.animate(frames, { duration, easing, fill: 'both' });
    if (startTime !== undefined) animation.startTime = startTime;
    animations.push(animation);
    return animation;
  };
  let main: Animation;
  if (motion === 'vote') {
    main = animate(element.querySelector('[data-avatar-progress]')!, [
      { strokeDashoffset: '1' }, { strokeDashoffset: '0' },
    ], 600, 'ease-out');
  } else {
    // Three full turns. At 990deg (11/12 of angular progress), the last edge-on
    // crossing hides the initial-to-value change. Both faces keep text readable.
    const edge = 11 / 12;
    const show: Keyframe[] = [{ opacity: 0, offset: 0 }, { opacity: 0, offset: edge }, { opacity: 1, offset: edge }, { opacity: 1, offset: 1 }];
    const hide: Keyframe[] = show.map(frame => ({ ...frame, opacity: frame.opacity === 0 ? 1 : 0 }));
    for (const glyph of oldGlyphs) { glyph.textContent = previous.glyph; glyph.hidden = false; animate(glyph, hide, 900, 'ease-in-out'); }
    for (const glyph of element.querySelectorAll('[data-avatar-glyph], [data-avatar-back-glyph]')) animate(glyph, show, 900, 'ease-in-out');
    main = animate(rotor, [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(1080deg)' }], 900, 'ease-in-out');
  }
  // Cancel removes temporary effects, exposing the already-rendered final state.
  void main.finished.then(() => record.settle(), () => record.settle());
}

function apply(update: Prepared, startTime: number | undefined) {
  const { element, previous, next, state, options } = update;
  const existing = running.get(element);
  if (existing && (options.motion === 'none' || existing.signature !== signature(state))) existing.settle();
  const portrait = element.querySelector<HTMLElement>('[data-avatar-portrait]')!;
  const crown = element.querySelector<HTMLImageElement>('[data-avatar-crown]')!;
  element.dataset.avatarSize = state.size;
  for (const key of ['host', 'currentUser', 'voted', 'revealed'] as const) {
    element.setAttribute(key === 'currentUser' ? 'data-avatar-current-user' : `data-avatar-${key}`, String(state[key]));
  }
  element.dataset.avatarOccupied = String(state.occupied);
  element.dataset.avatarInitial = next.initial ?? '';
  for (const glyph of element.querySelectorAll('[data-avatar-glyph], [data-avatar-back-glyph]')) glyph.textContent = state.glyph;
  element.querySelector('[data-avatar-name]')!.textContent = state.name;
  element.querySelector('[data-avatar-name]')!.setAttribute('title', state.name);
  crown.src = portrait.dataset[state.size === 'lg' ? 'crownLg' : 'crownSm']!;
  crown.width = state.size === 'lg' ? 48 : 36;
  crown.height = crown.width;
  const diameter = state.size === 'lg' ? 80 : 60;
  const progress = element.querySelector<SVGCircleElement>('[data-avatar-progress]')!;
  progress.ownerSVGElement!.setAttribute('viewBox', `0 0 ${diameter} ${diameter}`);
  progress.setAttribute('cx', String(diameter / 2)); progress.setAttribute('cy', String(diameter / 2));
  progress.setAttribute('r', String(diameter / 2 - 1.5));
  progress.setAttribute('transform', `rotate(-90 ${diameter / 2} ${diameter / 2})`);
  if (element.hasAttribute('data-avatar-auto-label')) element.setAttribute('aria-label', state.description);
  if (element.hasAttribute('data-avatar-auto-hidden')) {
    if (state.occupied) element.removeAttribute('aria-hidden'); else element.setAttribute('aria-hidden', 'true');
  }
  presentations.set(element, next);
  const motion = options.motion;
  if (!motion || motion === 'none') return;
  const seen = events.get(element) ?? {};
  if (seen[motion] === options.eventKey) return;
  seen[motion] = options.eventKey;
  events.set(element, seen);
  const eligible = previous.occupied && state.occupied && (motion === 'vote'
    ? !previous.voted && state.voted && !state.revealed
    : !previous.revealed && state.revealed);
  if (eligible) startMotion(update, motion, startTime);
}

/** Patch presentation in place. Motion is explicit; initial renders/reconnects stay static. */
export function updateAvatar(element: HTMLElement, patch: Partial<AvatarPresentation>, options: AvatarUpdateOptions = {}): void {
  apply(prepare(element, patch, options), timelineNow());
}

/** One shared document-timeline timestamp keeps all participants' reveals synchronized. */
export function updateAvatars(updates: readonly { element: HTMLElement; presentation: Partial<AvatarPresentation> }[], options: AvatarUpdateOptions = {}): void {
  const prepared = updates.map(({ element, presentation }) => prepare(element, presentation, options));
  const startTime = timelineNow();
  for (const update of prepared) apply(update, startTime);
}
