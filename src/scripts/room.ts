import { updateYourCard } from 'planning-poker-design-library/your-card';
import { updateVotingDeck } from 'planning-poker-design-library/voting-deck';
import { updateAvatar, updateAvatars } from 'planning-poker-design-library/avatar';
import { openDialog, closeDialog } from 'planning-poker-design-library/dialog';
import type { Card, Command, ServerMessage, Snapshot } from '../../shared/protocol';
import { post } from './http';
import { results } from './results';
import { validateNames, formError } from './forms';
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const roomId = new URLSearchParams(location.search).get('id');
const endpoint = `/api/rooms/${roomId}`;
const hands = [...document.querySelectorAll<HTMLElement>('[data-hand-size]')].map(root => ({
  root, own: root.querySelector<HTMLButtonElement>('[data-your-card] button')!,
  deck: root.querySelector<HTMLElement>('[data-voting-deck]')!,
}));
const smallScreen = matchMedia('(max-width: 1399px), (max-height: 899px)');
const activeHand = () => hands[smallScreen.matches ? 1 : 0];
let deckOpen = false;
const hostAction = el<HTMLButtonElement>('host-action');
const recovery = el<HTMLDialogElement>('recovery');
let socket: WebSocket | undefined;
let state: Snapshot | undefined;
let ready = false;
let stopped = false;
let resuming = false;
let retry = 0;
let pending: Command | undefined;
let acknowledgement: ReturnType<typeof setTimeout> | undefined;
let reconnect: ReturnType<typeof setTimeout> | undefined;
let snapshotReceivedAt = performance.now();
let connectionTimeout: ReturnType<typeof setTimeout> | undefined;
let actionFocus = false;
function showRecovery(failed = false) {
  ready = false; controls();
  el('guidance').textContent = 'Connection lost. Reconnect before changing your vote.';
  el('recovery-panel-title').textContent = failed ? 'Unable to reconnect' : 'Connection lost';
  el('recovery-copy').textContent = failed ? 'Your saved seat and vote will be restored when you reconnect. Check your connection and try again.' : 'Reconnecting to restore your seat and saved vote. Votes cannot be sent yet.';
  el('retry').hidden = !failed;
  el('recovery-spinner').hidden = failed;
  el('recovery-warning').hidden = !failed;
  openDialog(recovery, { returnFocus: el('summary') });
}
function closeRecovery() {
  closeDialog(recovery);
}
function controls(animate = true, focusOnOpen = false) {
  const disabled = !ready || state?.phase !== 'voting';
  const value = state?.participants.find(p => p.id === state?.selfId)?.card ?? null;
  for (const { root, own, deck } of hands) {
    root.querySelector<HTMLElement>('[data-your-card-hint]')!.textContent = !ready
      ? 'Reconnect to confirm your saved vote.' : state?.phase === 'revealed'
      ? '' : 'Available once voting starts';
    updateYourCard(own, { value, disabled });
    void updateVotingDeck(deck, { open: deckOpen && !disabled, selectedValue: value, disabled }, {
      trigger: own, fallbackFocus: el('summary'), animate: animate && root === activeHand().root,
      focusOnOpen: focusOnOpen && root === activeHand().root,
    });
  }
  hostAction.disabled = !ready || Boolean(pending && pending.type !== 'vote') ||
    (state?.phase === 'waiting' && state.participants.length < 2) ||
    (state?.phase === 'voting' && !state.participants.some(p => p.voted));
}
function showDeck(open: boolean, focusOnOpen = false) {
  deckOpen = open;
  controls(true, focusOnOpen);
}

function tick() {
  if (!state || state.startedAt === null) return;
  const now = state.revealedAt ?? state.serverTime + performance.now() - snapshotReceivedAt;
  const seconds = Math.max(0, 300 - Math.floor((now - state.startedAt) / 1000));
  if (ready && !seconds && state.phase === 'voting') el('guidance').textContent = 'Time’s up. Voting stays open until the host reveals the cards.';
  el('timer').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
setInterval(tick, 1000);
function celebrate() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const confetti = el('confetti');
  confetti.replaceChildren();
  for (let i = 0; i < 18; i++) {
    const piece = document.createElement('i');
    piece.style.setProperty('--x', `${i * 5.8}%`);
    piece.style.setProperty('--delay', `${(i % 5) * 70}ms`);
    piece.style.setProperty('--turn', `${i * 43}deg`);
    confetti.append(piece);
  }
  setTimeout(() => confetti.replaceChildren(), 2200);
}
function render(next: Snapshot) {
  const previous = state;
  const connected = ready;
  const live = ready && previous?.roundId === next.roundId;
  const reveal = live && previous.phase === 'voting' && next.phase === 'revealed';
  state = next;
  snapshotReceivedAt = performance.now();
  ready = true; retry = 0;
  clearTimeout(connectionTimeout);
  el('connection').textContent = 'Connected';
  el('message').textContent = '';
  el('join').hidden = true;
  el('room-header').hidden = el('game').hidden = false;
  el('team-name').textContent = next.teamName;
  const host = next.hostId === next.selfId;
  const self = next.participants.find(p => p.id === next.selfId)!;
  if (pending && (pending.roundId !== next.roundId ||
      (pending.type === 'vote' ? pending.card === self.card || next.phase !== 'voting' :
       pending.type === 'start' ? next.phase === 'voting' : pending.type === 'reveal' && next.phase === 'revealed'))) {
    pending = undefined; clearTimeout(acknowledgement);
  }
  el('vote-status').textContent = pending?.type === 'vote' ? 'Sending vote…' : next.phase === 'waiting' ? 'Available once voting starts' : self.card ? `Vote ${self.card} accepted` : next.phase === 'revealed' ? 'You did not vote' : 'Choose a card';
  if (next.phase !== 'voting') deckOpen = false;
  else if (!live || previous?.phase !== 'voting') deckOpen = self.card === undefined;
  const rows = [...el('participants').children] as HTMLElement[];
  const updates = rows.map((row, i) => {
    const p = next.participants[i];
    const element = row.querySelector<HTMLElement>('[data-avatar]')!;
    const sameOccupant = row.dataset.participantId === p?.id;
    row.setAttribute('aria-hidden', String(!p));
    row.dataset.participantId = p?.id ?? '';
    const presentation = {
      name: p?.name ?? '', size: smallScreen.matches ? 'sm' as const : 'lg' as const,
      host: p?.id === next.hostId, currentUser: p?.id === next.selfId,
      voted: p?.voted ?? false, revealed: next.phase === 'revealed', value: p?.card ?? null,
    };
    if (!sameOccupant) updateAvatar(element, { name: '', voted: false, revealed: false, value: null }, { motion: 'none' });
    if (!reveal) {
      const votedNow = live && sameOccupant && next.phase === 'voting' && p?.voted &&
        previous.participants.find(old => old.id === p.id)?.voted === false;
      updateAvatar(element, presentation, votedNow
        ? { motion: 'vote', eventKey: `${next.roundId}:${p.id}:vote` }
        : !live || !sameOccupant ? { motion: 'none' } : {});
    }
    return { element, presentation };
  });
  if (reveal) updateAvatars(updates, { motion: 'reveal', eventKey: `${next.roundId}:reveal` });
  const total = next.participants.length;
  el('game').dataset.solo = String(total === 1);
  const voted = next.participants.filter(p => p.voted).length;
  el('round').textContent = next.phase === 'waiting' ? `${total} of 8 seats taken` : `${voted} of ${total} voted`;
  el('timer').hidden = next.phase !== 'voting' || next.startedAt === null;
  el('table-share').hidden = !(host && next.phase === 'waiting' && total === 1);
  hostAction.hidden = !host || (next.phase === 'waiting' && total < 2);
  hostAction.textContent = next.phase === 'waiting' ? 'Start voting' : next.phase === 'voting' ? 'Reveal cards' : 'Vote again';
  el('summary-text').textContent = next.phase === 'waiting' ? host ? total === 1 ? 'Invite your team' : 'Ready to start?' : 'Waiting for host to start voting' : !self.card ? 'Pick your card' : host ? 'Ready to reveal?' : 'Waiting for reveal';
  el('guidance').textContent = next.phase === 'waiting' ? host ? 'Share the link, then start when your team is ready.' : 'Your host will start the round.' : next.phase === 'voting' ? 'You can change your card until reveal.' : host ? 'Discuss the estimates, then vote again.' : 'Waiting for the host to start the next round.';
  const result = results(next);
  el('summary').classList.toggle('sr-only', host && next.phase === 'waiting' && total > 1 || Boolean(result?.count && result.consensus === null));
  el('game').dataset.phase = next.phase;
  const pill = !host && (next.phase === 'waiting' || next.phase === 'voting' && self.card !== undefined);
  el('summary-pill').hidden = !pill;
  el('summary-text').hidden = pill;
  el('summary-status').textContent = el('summary-text').textContent;
  el('results').hidden = true;
  el('table-icon').hidden = !(host && next.phase === 'waiting' && total === 1);
  el<HTMLImageElement>('table-art').src = '/assets/invite-icon.svg';
  if (result) {
    if (result.consensus !== null) {
      el('summary-text').textContent = `Everyone voted ${result.consensus}!`;
      el('table-icon').hidden = false;
      el<HTMLImageElement>('table-art').src = '/assets/consensus.png';
      if (reveal) celebrate();
    } else if (result.count) {
      el('summary-text').textContent = 'Let’s discuss the estimates';
      el('results').hidden = false;
      el('average').textContent = String(result.average);
      el('distribution').replaceChildren(...result.distribution.map(bin => {
        const li = document.createElement('li');
        li.setAttribute('aria-label', `${bin.card}: ${bin.count} votes, ${bin.percent}%`);
        const percent = document.createElement('span'); percent.textContent = `${bin.percent}%`;
        const track = document.createElement('span'); track.className = 'bar-track';
        const fill = document.createElement('span'); fill.className = 'bar-fill'; fill.style.height = `${bin.percent}%`;
        track.append(fill);
        const card = document.createElement('b'); card.textContent = bin.card;
        track.append(card); li.append(percent, track); return li;
      }));
    } else el('summary-text').textContent = 'No votes this round';
  }
  tick();
  controls(connected, actionFocus && !pending && deckOpen);
  closeRecovery();
  if (actionFocus && !pending) {
    actionFocus = false;
    if (!deckOpen) el('summary').focus();
  }
}
function unavailable(message: string, expired = false) {
  stopped = true; ready = false; controls();
  clearTimeout(reconnect); clearTimeout(acknowledgement); clearTimeout(connectionTimeout);
  socket?.close(); closeDialog(recovery);
  el('game').hidden = el('join').hidden = el('share').hidden = el('room-header').hidden = true;
  el('message').textContent = '';
  el('unavailable').hidden = false;
  el('unavailable-reason').textContent = message;
  el('unavailable-panel-title').textContent = expired ? 'Room expired' : 'Room unavailable';
  el('unavailable-panel-title').tabIndex = -1;
  el('unavailable-panel-title').focus();
}
function scheduleReconnect() {
  clearTimeout(reconnect);
  if (stopped) return;
  showRecovery(retry >= 3);
  if (retry < 3) reconnect = setTimeout(() => void resume(), 1000 * 2 ** retry++);
}
function connect() {
  if (stopped) return;
  ready = false; controls();
  el('connection').textContent = 'Connecting…';
  const current = new WebSocket(`${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}${endpoint}/socket`);
  socket = current;
  clearTimeout(connectionTimeout);
  connectionTimeout = setTimeout(() => current.close(), 8000);
  current.onmessage = event => {
    if (socket !== current) return;
    const message = JSON.parse(event.data) as ServerMessage;
    if (message.type === 'snapshot') render(message);
    else {
      pending = undefined; clearTimeout(acknowledgement); controls();
      el('message').textContent = message.message; el('vote-status').textContent = 'Action rejected. Choose again.';
      if (actionFocus) { actionFocus = false; el('summary').focus(); }
    }
  };
  current.onclose = event => {
    if (socket !== current || stopped) return;
    clearTimeout(connectionTimeout);
    ready = false; pending = undefined; clearTimeout(acknowledgement); controls();
    el('connection').textContent = 'Disconnected — votes cannot be sent';
    el('vote-status').textContent = 'Reconnect to confirm your saved vote.';
    if (event.code === 4004) unavailable('This room has expired. Ask the host for a new invite.', true);
    else scheduleReconnect();
  };
  current.onerror = () => current.close();
}
function send(command: Command) {
  if (!ready || socket?.readyState !== WebSocket.OPEN) return;
  if (command.type !== 'vote' && document.activeElement === hostAction) {
    actionFocus = true;
    el('summary').focus();
  }
  el('message').textContent = '';
  pending = command; controls();
  socket.send(JSON.stringify(command));
  clearTimeout(acknowledgement);
  acknowledgement = setTimeout(() => {
    el('message').textContent = 'No confirmation received. Reconnecting to check the saved state.';
    socket?.close();
  }, 5000);
}
for (const { deck, own } of hands) {
  deck.addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-card]');
    if (!button || button.matches(':disabled') || deck.inert || !state || !ready || state.phase !== 'voting') return;
    el('vote-status').textContent = 'Sending vote…';
    send({ type: 'vote', roundId: state.roundId, card: button.dataset.card as Card });
    showDeck(false); own.focus({ preventScroll: true });
  });
  own.onclick = () => showDeck(!deckOpen, true);
}
smallScreen.addEventListener('change', () => {
  const focusedHand = hands.find(({ root }) => root.contains(document.activeElement));
  controls(false);
  for (const avatar of document.querySelectorAll<HTMLElement>('[data-avatar]')) {
    updateAvatar(avatar, { size: smallScreen.matches ? 'sm' : 'lg' }, { motion: 'none' });
  }
  if (focusedHand && focusedHand !== activeHand()) {
    (activeHand().own.disabled ? el('summary') : activeHand().own).focus({ preventScroll: true });
  }
});
hostAction.onclick = () => { if (state) send({ type: state.phase === 'waiting' ? 'start' : state.phase === 'voting' ? 'reveal' : 'next', roundId: state.roundId }); };
const form = el<HTMLFormElement>('name-form');
form.onsubmit = async event => {
  event.preventDefault();
  if (!validateNames(form)) return;
  const button = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
  button.disabled = true; formError('');
  try { await post(endpoint + '/join', { name: new FormData(form).get('name') }); connect(); }
  catch (error) {
    const failure = error as Error & { status?: number };
    if (failure.status === 404 || failure.status === 410) unavailable(failure.message, failure.status === 410);
    else formError(`Unable to join. ${failure.message}`);
  }
  finally { button.disabled = false; }
};
async function resume() {
  if (resuming || stopped) return;
  resuming = true; clearTimeout(reconnect);
  try { await post(endpoint + '/join', {}); connect(); }
  catch (error) {
    const failure = error as Error & { status?: number; teamName?: string };
    if (failure.status === 401) {
      closeRecovery(); retry = 0;
      el('join').hidden = false; el('message').textContent = '';
      el('name-label').textContent = `Join ${failure.teamName ?? 'the room'} as:`;
      el<HTMLInputElement>('name').focus();
    } else if ([404, 409, 410].includes(failure.status ?? 0)) unavailable(failure.message, failure.status === 410);
    else { el('message').textContent = 'Cannot connect to the room.'; scheduleReconnect(); }
  } finally { resuming = false; }
}
function showShare(open: boolean) {
  el('share').hidden = !open; el('invite').setAttribute('aria-expanded', String(open));
  if (open) {
    const input = el<HTMLInputElement>('link');
    input.setSelectionRange(0, 0);
    input.scrollLeft = 0;
    el('share').querySelector<HTMLButtonElement>('[data-copy]')!.focus();
  } else el('invite').focus();
}
el('invite').onclick = () => showShare(el('share').hidden);
el('close-share').onclick = () => showShare(false);
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !el('share').hidden) showShare(false); });
for (const id of ['link', 'table-link']) el<HTMLInputElement>(id).value = `${location.origin}/room?id=${roomId}`;
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) button.onclick = async () => {
  const input = el<HTMLInputElement>(button.dataset.copy!);
  try { await navigator.clipboard.writeText(input.value); button.textContent = 'Copied!'; setTimeout(() => button.textContent = 'Copy link', 2000); }
  catch { input.focus(); input.select(); el('message').textContent = 'Copy the selected link.'; }
};
addEventListener('offline', () => {
  if (stopped) return;
  showRecovery(); el('connection').textContent = 'Offline — votes cannot be sent'; socket?.close();
});
el('retry').onclick = () => { retry = 0; showRecovery(); void resume(); };
addEventListener('online', () => { if (!ready && !stopped) { retry = 0; showRecovery(); void resume(); } });
if (!roomId || !/^[0-9a-f-]{36}$/.test(roomId)) unavailable('This invite is invalid. Ask the host for a new link.');
else void resume();
