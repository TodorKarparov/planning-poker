# Planning Poker design-library integration handoff

This guide is for the developer integrating the completed library. **Integration
has not been performed.** The application has no library dependency or imports
yet. The instructions and examples below describe future application changes;
they do not authorize redesigning components or moving business logic into them.

Figma and documented approvals define appearance. Application code defines room
state, voting rules, validation, navigation, HTTP/WebSocket communication, timers,
recovery, and when presentation transitions occur. Use native browser JavaScript;
no frontend framework is required. Follow [AGENTS.md](AGENTS.md) for library work.

**Where to start:** run the [showcase](SETUP.md#install-and-run) to explore the
components and interactions, then consult the linked
[component documentation](#2-component-inventory) for the APIs you need. Follow
the [recommended integration sequence](#6-recommended-developer-integration-order)
in small stages rather than replacing the whole application at once.

## 1. Getting started

Use Node.js 22.22 or newer and the repository's npm workspaces/root lockfile.
The application uses Astro `^7.4.0`; the library declares the same peer range and
uses Astro 7.4.12 for development. From the repository root:

```sh
npm ci
npm run dev:design-library
```

Review the showcase independently of the application. When beginning integration,
add `"planning-poker-design-library": "*"` to the root application's
`dependencies`, then run `npm install` at the root and review the lockfile change.
npm links the local workspace; no registry publishing is needed. See
[WORKSPACE.md](WORKSPACE.md) and [SETUP.md](SETUP.md) for setup details.

Use public entry points, not relative paths into the package:

```astro
---
import 'planning-poker-design-library/tokens';
import Button from 'planning-poker-design-library/components/Button.astro';
import TextField from 'planning-poker-design-library/components/TextField.astro';
---
<TextField id="name" labelId="name-label" label="Your name"
  name="name" autocomplete="nickname" required data-name />
<Button type="submit">Enter room</Button>
<Button href="/" variant="secondary">Go to homepage</Button>
```

Import tokens in the application's shared layout. Individual stylesheets are
also exported, e.g. `planning-poker-design-library/tokens/colors.css`; there is no
package-root barrel. Components import their required token styles too. Browser
helper imports belong in processed Astro `<script>` blocks or application TS
modules, not unprocessed inline scripts containing bare package specifiers.

Token typography loads Google Fonts with `display=swap`: **Poppins
400/500/600/700, Lobster 400, Alfa Slab One 400, and Alumni Sans 500**. Alumni Sans
is required for card corners. Consolidate the older font link in
[Layout.astro](../../src/components/Layout.astro), which omits Alumni Sans, rather
than maintaining two font-loading definitions. External delivery requires
`fonts.googleapis.com` and `fonts.gstatic.com`; self-hosting/CSP is a deployment
decision still to resolve. Fallback fonts change text metrics and artwork.

Assets are bundled from the package; do not copy card borders, crowns or spinner
masks into the application's `public/` folder. Showcase pages/layouts/styles are
development-only and excluded from reusable exports/package files.

## 2. Component inventory

Astro props establish initial HTML, not reactive client state. Native attributes
and caller classes are supported on the documented element; IDs should be
explicit wherever application scripts depend on them. Follow each linked API for
attribute ownership and full specifications.

| Component | Intended use | Key props / slots |
| --- | --- | --- |
| [Button](BUTTON.md) | Actions and navigation | `variant`: `primary` / `secondary`; `size`: `lg` / `sm`; default label slot; `href` renders an anchor, otherwise native button with default `type="button"` |
| [TextField](TEXTFIELD.md) | Labelled single-line input | Required `label`; `hint`, `error`, `labelId`, `errorId`, `wrapperClass`; native input attributes. `id`/`class` target the input |
| [CardArtwork](CARD_ARTWORK.md) | Decorative numeric SVG composition | Required `value`; `size`, `context` (`deck` / `your-card`), `selected`; no interaction or accessible control semantics |
| [VotingCard](VOTING_CARD.md) | Native vote-choice button | Required `value`; `size`, `selected`, native `disabled`; selection derives `aria-pressed`, artwork is decorative |
| [YourCard](YOUR_CARD.md) | Deck-toggle button with fixed artwork position | `value` or `null`, `size`, `disabled` (default true), `label`, `hint`; native expanded/controls attributes; `id` targets the button |
| [VotingDeck](VOTING_DECK.md) | Row of all nine VotingCards | `size`, `selectedValue`, `open`, `disabled`, `label`; `id` targets a div containing the native fieldset |
| [Avatar](AVATAR.md) | Empty/occupied participant seat | `name`, optional `initial`, `size`, `host`, `currentUser`, `voted`, `revealed`, `value`; empty name means empty seat |
| [InformationPill](INFORMATION_PILL.md) | Non-interactive Small table status | Default text/phrasing slot; no state/size props or automatic announcements |
| [InlineAlert](INLINE_ALERT.md) | Form-level error | Required `title`; `description` or default description slot; no dismissal or default live region |
| [LoadingSpinner](LOADING_SPINNER.md) | Loading artwork | Decorative by default; optional standalone accessible `label`; no loading-state logic or keyboard stop |
| [FeedbackPanel](FEEDBACK_PANEL.md) | Standalone feedback or dialog content | Required `title`; numeric `headingLevel` (default 2); default description slot and named `indicator` / `actions` slots |
| [Dialog](DIALOG.md) | Blocking modal wrapper | `dismissible` (default true), `initialFocus` element ID, default content slot; open imperatively through helpers, not an `open` prop |

The numeric set is `0, 1, 2, 3, 5, 8, 13, 21, 34`. Components accept supported
number/string values. Preserve native semantics: explicit submit buttons, anchors
for navigation, and native disabled controls. Do not expose artificial hover or
pressed props; use the existing CSS interactions.

## 3. Application replacement map

Paths below are current source locations. Keep IDs where compatible; change
markup, script selectors and ARIA references together where structure changes.

| Application source | Replace with / preserve |
| --- | --- |
| [Home page](../../src/pages/index.astro): `#show-create`, `#show-join`, invite-form actions | Button, with existing navigation/screen-toggle behavior |
| [NameForm](../../src/components/NameForm.astro): name input, field message, actions, `#form-error` | TextField, Button and InlineAlert. Preserve `#name-form`, `#name`, `#name-label`, `name="name"`, `data-name` and `#name-error` associations |
| Home `#team-name`, `#invite-link` | TextField; preserve `name="teamName"`, optional team-name validation and invite parsing. Use `errorId="invite-error"` for the latter |
| Home `.deck-options` default numeric preview | CardArtwork if replacing the old SVG image. Keep native radio inputs/labels; do not nest VotingCard buttons in radio labels |
| [Room page](../../src/pages/room.astro): invite, host, copy, retry and navigation actions | Button. Preserve `#invite`, `#host-action`, `#retry`, `data-copy` and destinations |
| Room `.own-card`, `#own`, `#own-art` | YourCard. Keep `#own` on its button and a separate application-owned `#vote-status` announcement node |
| Room `fieldset#deck`, `.cards`, `[data-card]` buttons | VotingDeck, which composes VotingCard and CardArtwork. Keep `#deck` on the new root and delegated `data-card` listeners |
| Room `#participants` seat contents | Avatar inside eight application-owned seat wrappers; retain positioning/list semantics outside the component |
| Room `#summary` waiting/choosing presentation, `.waiting-label` | InformationPill for approved status states; retain the stable `#summary` heading/focus target and plain invitation/result headings |
| Room `#unavailable .entry-card` | FeedbackPanel with navigation actions and a page-appropriate heading level |
| Room `#recovery`, `#recovery-art`, title/copy/actions | Dialog containing FeedbackPanel, decorative LoadingSpinner and Button actions; retain recovery/retry application logic |

Keep joined copy-link inputs (`#link`, `#table-link`) and their labels unchanged
initially: their composition differs from TextField. Keep the invitation popover
and its close control native; converting them to a modal or a pill Button would
be a separate design/interaction decision. Results charts, table illustrations,
confetti and page layouts remain application-owned.

## 4. JavaScript integration contracts

The primary migration is [room.ts](../../src/scripts/room.ts). Retain `ready`,
`pending`, acknowledgement timeouts, socket identity guards, reconnect/backoff,
host permissions, timer calculations and server-confirmed vote state. Do not
delay commands or processing a newer snapshot while waiting for an animation.

### YourCard and VotingDeck

Public imports and an example **after a server snapshot confirms value zero**:

```ts
import { updateYourCard } from 'planning-poker-design-library/your-card';
import { updateVotingDeck } from 'planning-poker-design-library/voting-deck';

const own = document.querySelector<HTMLButtonElement>('#own')!;
const deck = document.querySelector<HTMLElement>('#deck')!;
const summary = document.querySelector<HTMLElement>('#summary')!;

updateYourCard(own, { value: 0, disabled: false });
void updateVotingDeck(deck, { selectedValue: 0, open: false, disabled: false }, {
  trigger: own, fallbackFocus: summary, focusOnOpen: false,
});
```

- In the real renderer use `self.card ?? null` and availability derived from
  `ready` and the voting phase. The protocol currently uses string `"0"`, which
  is truthy; avoid introducing numeric-zero bugs through truthiness checks.
- YourCard patches its existing button/artwork without replacing the control.
  Disabled selected cards retain numbered artwork. Set phase-appropriate hint
  text through `[data-your-card-hint]` before synchronizing availability; helper
  copy for disconnect/revealed states needs approval. Preserve separate network
  announcements such as “Sending vote…” in the application's live region.
- Keep deck-open state in the application. On a genuine voting-start/new-round
  transition, open as required; repeated snapshots must not reopen a manually
  closed deck. Preserve the existing saved-vote behavior on reconnect.
- On `[data-card]` activation, validate application readiness, send the existing
  command and close immediately. Keep accepted selection/artwork based on the
  authoritative snapshot, not an invented optimistic acknowledgement.
- Replace direct `.hidden`, root `.disabled` and per-card selection writes with
  `updateVotingDeck()`. Its helper owns animation, fieldset disabling, inertness,
  visibility and `aria-pressed`; `trigger` synchronizes expanded/controls ARIA.
- Provide visible, focusable `fallbackFocus` outside the deck, such as the
  existing `#summary[tabindex="-1"]`. Effective disabled triggers (including
  disabled fieldsets) are skipped. Pass `focusOnOpen` explicitly: true for an
  intentional keyboard handoff/toggle, false for unsolicited snapshot updates.
- `animate: false` synchronizes instantly. The promise resolves false when
  superseded; stale completion must not trigger application focus/state changes.
  Initial/reconnect synchronization should not replay historical entrance motion.

### Avatars and WebSocket snapshots

```ts
import { updateAvatar, updateAvatars } from 'planning-poker-design-library/avatar';
```

Render persistent Avatar roots and track participant IDs independently of seat
indices. Supply complete presentation when a seat changes occupant; reset an
emptied/reassigned seat silently before applying the new identity. Do not replace
roots or assign `row.children[n].textContent`.

| Application event | Helper request |
| --- | --- |
| First snapshot or reconnect baseline | `motion: 'none'`; synchronize final values without replay |
| Genuine same-participant, same-round `voted: false → true` | `updateAvatar` / batch with `motion: 'vote'` and a fresh application-owned `eventKey` |
| Genuine live voting → revealed transition | One `updateAvatars()` batch for all occupied participants, with `motion: 'reveal'` and a round-specific event key |
| Repeated snapshot | No new motion request; an identical patch without motion preserves a running animation |
| New round / cleared vote | `motion: 'none'`, `voted: false`, `revealed: false`, `value: null` |

Explicit `motion: 'none'` settles running motion, so do not apply it to every
duplicate live snapshot. Event keys must include sufficient round/participant or
transition identity to avoid replay or suppressing a later genuine event.

Map `host` / `currentUser` from IDs, `voted` from the snapshot and `revealed` from
the phase. Pass the estimate when revealing, including zero; non-voters reveal
`-` without a border. Keep other participants' hidden estimates private as the
existing [protocol](../../shared/protocol.ts) and
[server snapshot](../../worker/state.ts) require. The library handles cancellation,
stationary crowns/names and reduced motion; it does not detect network events.

### Dialog and feedback updates

```ts
import { initializeDialog, openDialog, closeDialog } from 'planning-poker-design-library/dialog';
```

Compose `Dialog id="recovery" dismissible={false}` with FeedbackPanel and call
`openDialog(recovery, { returnFocus: summary })`. Initialization is idempotent;
the component initializes dismissal listeners too. The helper supplies initial
focus and native `showModal()` containment; do not add another Tab trap.

Keep retry, offline/online listeners and error routing in `room.ts`. Update
heading/description leaves and spinner `hidden` state without rebuilding the
dialog. FeedbackPanel heading/description IDs derive from its root ID: update
selectors and `aria-labelledby` / `aria-describedby` together. A slotted paragraph
can retain `#recovery-copy` or `#unavailable-reason` where useful.

On recovery success, restore room visibility/controls before `closeDialog()` so
the summary is available. On terminal failure, coordinate dialog closure and
the final unavailable-heading focus so the queued close event cannot move focus
back into a hidden game. Navigation actions remain native links.

### Forms, status text and announcements

[forms.ts](../../src/scripts/forms.ts) already updates `${input.id}-error` and
`aria-invalid` for `[data-name]` inputs. Preserve names, IDs, required/optional
rules, `novalidate`, first-invalid focus and validation ownership. TextField's
persistent message is already a polite live region; do not duplicate the old
field `role="alert"` announcement. Restore a hint when clearing an error if used.

For InlineAlert update `[data-inline-alert-title]` and
`[data-inline-alert-description]`, and toggle root `hidden` explicitly. Do not
assign `textContent` to the structured root. Replace old `#form-error` writes
atomically; keep that ID on a text leaf only if useful, not on an alert root
which the old code would clear. Select the form's submit button explicitly,
rather than relying on the first button after markup changes.

Give InformationPill a slotted application text span and update that span. Keep
`#summary` as a stable heading/focus anchor with separately toggled plain/pill
content; do not clear its children on every snapshot. The application decides
which status changes to announce. InlineAlert, InformationPill, FeedbackPanel,
Dialog and LoadingSpinner do not automatically announce operation changes.

## 5. Verified incompatibilities and CSS retirement

These are verified source contracts, not merely speculative visual differences:

| Existing code | Incompatibility / required change |
| --- | --- |
| `room.ts`: `deck` typed as fieldset; `.disabled`, `.hidden`, `showDeck()` and direct `aria-pressed` writes | Library root is a div and its helper controls internal fieldset/animation state. Migrate these together |
| `#own-art.src` and manual accessible-name updates | YourCard replaces complete artwork through its helper; there is no `#own-art` image |
| Participant `row.children[0..2]` writes | Would destroy Avatar internals; use ID-aware helper updates instead |
| Bare `#form-error` / `#summary` text replacement | Would remove structured InlineAlert/Pill markup unless redirected to text leaves |
| Direct recovery `showModal()` / manual focus and raster spinner swapping | Bypasses the library helper's focus contract and assumes an image rather than LoadingSpinner |

Retire or scope these rules in [app.css](../../src/styles/app.css) as each consumer
migrates. Scoped library CSS is not protection against every global/ID selector.

| Legacy selectors | Migration timing / conflict |
| --- | --- |
| `button, .button`, `.secondary`, `button:disabled`, `button:hover:enabled, .button:hover`, `:focus-visible`, `.hero-actions button`, `header button`, `#host-action` | Scope to unconverted controls before Button migration. The hover brightness filter adds unapproved effects; keep visible focus for remaining native controls |
| `input`, `input[aria-invalid=true]`, `.entry-card label`, `.entry-card p`, `.form-error`, `#form-error:not(:empty)` | With TextField/InlineAlert: remove old error decoration and descendant typography overrides. Use application wrapper spacing rather than modifying input geometry |
| `.actions`, `.actions .button`, `.entry-card`, `.entry-card h1` | Keep only appropriate form/page layout. Do not wrap FeedbackPanel in the old shadowed card or carry old action typography/spacing into its slots |
| `.avatar`, `.participant-name`, `#participants .self/.voted` descendants, `#participants .host:before` | With Avatar: retain seat positioning only; remove legacy border, name and crown presentation. Adjust the old 100px seat wrapper for approved 110/90px captions |
| `.card`, `.card img`, `.card[aria-pressed=true]`, `.own-card*`, `#own-art[...]`, `#deck`, `.cards*` | With YourCard/VotingDeck: retire old clipping, selection translation/outline, image sizing, margins and grid layout. Scope any still-needed radio-preview rules separately |
| `.waiting-label` | Remove when the appropriate statuses use InformationPill |
| `dialog`, `dialog::backdrop`, `dialog h2/p`, `dialog .actions`, `.spinner`, `@keyframes spin` | With Dialog/LoadingSpinner: remove obsolete styling. The legacy dialog shadow can otherwise remain on the transparent library shell |
| Short-height `@media (min-width:801px) and (max-height:800px)` and affected `max-width:800px` overrides | Stop shrinking converted avatars/cards/buttons. The short-height rules affect desktop 1280×720 and 1366×768 too; the width rules can affect portrait tablets |

Keep `.sr-only`, `[hidden]`, results/confetti, illustrations and application layout
rules while they have consumers. Remove assets only after checking all references.
Do not solve cascade conflicts by changing library tokens or approved styles.
Verify computed styles and real focus states; selector overlap alone does not
prove which rule wins in an integrated page.

## 6. Recommended developer integration order

Each stage should be a small reviewable change with its own application browser
regressions. Run the validation commands in section 8 after each stage.
Visually significant stages must also be reviewed against Figma with the designer
before being considered complete, after fonts and assets have loaded. Resolve
or explicitly record approval for discrepancies; passing tests alone is not
visual acceptance.

| Stage / likely files | Behavior to preserve / dependencies | Acceptance criteria |
| --- | --- | --- |
| **1. Package boundary:** root `package.json` / lockfile, `src/components/Layout.astro`, `src/styles/app.css` | Workspace imports; consolidate fonts; scope generic CSS without removing unconverted controls' styles | Application build/check/tests pass; fonts/assets resolve; no showcase styles/pages enter application output |
| **2. Ordinary Button actions:** both pages, `NameForm.astro`, corresponding CSS | Preserve IDs, submit types, native links, copy hooks, host/retry disabling; depends on CSS boundary | Keyboard/pointer actions work; no accidental form submits; navigation and disabled behavior unchanged |
| **3. Forms:** TextField + InlineAlert; `NameForm.astro`, home page, `forms.ts`, form handlers in `room.ts`, CSS | Preserve defaults, name limits, optional team name, invite parser, first-error focus and pending submit state | Create/join/error/clear cycles pass; correct associations and announcements; alert artwork survives repeated updates |
| **4. Feedback:** FeedbackPanel + Dialog + LoadingSpinner; room page, recovery/unavailable handlers, CSS | Preserve non-dismissible recovery, backoff, saved seat/vote, terminal routing and focus restoration; depends on stable headings/IDs | Actual modal keyboard/backdrop behavior passes; repeat updates do not reopen/steal focus; reconnect and terminal focus are correct |
| **5. Cards together:** YourCard + VotingDeck (VotingCard/CardArtwork internally); room page, `room.ts`, CSS; optional home radio preview | Preserve new-round opening, manual toggle, immediate close on choice, authoritative vote, zero, disabled selected value; retire old deck controller in the same change | Original motion retained; no duplicate close/reappearance; fixed card rectangle across states; closed/moving deck non-interactive; no snapshot-driven reopen |
| **6. Seats and status:** Avatar + InformationPill; room page, snapshot renderer, CSS | Preserve eight seats, identity, host/current-user semantics, vote privacy, timer/results; event detection belongs to application | Correct no-vote/zero/multi-digit states; stationary crown/name; no replay on reconnect; shared reveal timing; stable summary focus |
| **7. Layout and cleanup:** application CSS/layout and browser regressions | Approved desktop geometry; only existing component sizes; remove obsolete selectors/assets incrementally | Figma comparison after fonts load; no clipped artwork/focus/actions; agreed desktop targets pass; tablet assessment documented |

Keep HTTP, protocol and server rules unchanged for this presentation integration.
Application-specific error routing must remain intact: room-full failures already
follow different join/resume paths. Do not change workflows simply to reuse a
feedback example. The invitation popover, native radio semantics, results and
timer are not new library components to invent during this work.

## 7. Desktop-first layout requirements

**Approved primary references:** 1440×900 Large and 1280×720 Small room layouts
(Figma nodes 231:14624 and 77:15083; see [Avatar room comparison](AVATAR.md#verified-geometry-and-tokens)).
Use 1366×768 as an intermediate desktop regression viewport. Compare current
Figma references during implementation; the handoff is based on documented
approvals and source inspection, not a newly integrated visual baseline.

- Preserve component geometry; select existing `lg`/`sm` deliberately. The exact
  switching breakpoint is a designer decision, not an inferred new Figma value.
- Large/Small deck rows need about 1166/1004px including viewport padding. With
  YourCard and a 24px application gap, the combined width is about 1358/1148px.
  These are layout calculations, not new fixed widths or spacing tokens.
- Reserve the existing deck motion area: 346px Large / 321px Small, including
  when closed. Keep YourCard's stable card region and header reservation; do not
  reintroduce content-driven movement, negative-margin fixes or viewport scaling.
- Preserve 110/90px two-line Avatar captions and crown clearance; position seat
  centers from the approved room layout, not old portrait dimensions alone.
- Assess tablets at 1180×820 and 1024×768 with touch as well as keyboard. Tablet
  support is exploratory, not guaranteed. Use existing sizes and deck scrolling;
  do not invent a smaller variant. Portrait tablet scope needs approval.
- Mobile phones are out of scope. Do not add phone-specific variants, layouts or
  redesigns. Existing narrow-width CSS must not leak into converted desktop/tablet
  controls simply because a breakpoint also covers phones.

Integrated total height, remaining cascade effects and tablet fit are **potential
risks**, not verified rendering failures. If a composition needs scrolling or
cannot retain its approved proportions, bring measured screenshots/options to
the designer rather than shrinking artwork or adding new animation layers.

## 8. Testing and acceptance

From the repository root, run application validation:

```sh
npm test
npm run check
npm run build
```

Keep the library and independent consumer checks passing:

```sh
npm test --workspace=planning-poker-design-library
npm run test:browser --workspace=planning-poker-design-library
npm run test:consumer --workspace=planning-poker-design-library
npm run check:design-library
npm run build:design-library
```

Browser installation and the `VOTINGCARD_BROWSER_CHANNEL=chrome` alternative are
documented in [SETUP.md](SETUP.md). The consumer test verifies the packed package,
public imports, assets and native helpers in a separate Astro app; it does not
validate the real application's CSS, DOM or network orchestration.

Run `npm run dev` in one terminal, then `npm run test:local` in another against
the local application (default `http://localhost:8787`; configurable `POKER_URL`).
This HTTP/WebSocket test uses separate cookie jars; it is **not** browser DOM
automation. Do not point it at production. Add application browser scenarios
using the existing Playwright tooling; no such application E2E suite exists yet.

Acceptance scenarios at the desktop targets and agreed tablet targets:

- Separate host/guest sessions: create, join, optional team name, invalid invite,
  invalid names, full/unavailable/expired rooms, retry and direct invite navigation.
- Start permissions, disabled/hidden host actions, copy success/fallback, invitation
  keyboard dismissal, native submit/link behavior, first-error focus and error clear.
- All nine votes, including zero and multi-digit values; change vote, sending,
  rejection, acknowledgement timeout, stale round, reveal, abstention and next round.
- Original deck timings and intermediate frames; open/close/reopen, rapid toggles,
  interrupted motion, selected-to-close, no reappearing cards, no closed-card focus.
- Measure YourCard rectangles before/during/after availability and artwork changes
  for both sizes; verify crowns/names stay still through Avatar reveal.
- Initial/repeated/reconnect snapshots, restored votes and no accidental replay;
  one genuine vote draw and one synchronized reveal; reduced-motion final states.
- Offline/online, retry exhaustion, modal containment, dismissal blocking, focus
  restoration and terminal failure while a recovery dialog is open.
- Loaded fonts/assets, no duplicated crowns/outlines, caption wrapping, focus-ring
  clearance, and no unintended page-wide horizontal overflow. Use screenshots and
  computed styles; test pointer, keyboard and relevant tablet touch interactions.
- Verify accessible names, errors and live-region behavior with assistive technology.
  Automated assertions alone do not establish full accessibility compliance.

## 9. Known limitations and decisions

| Status | Item / action |
| --- | --- |
| **Designer review before production** | Small primary Button text is about 3.02:1 contrast; its hover and other documented Button, TextField and numeric-card contrast concerns remain unresolved. Preserve colors pending approved changes; consult component accessibility notes |
| **Designer approval required** | Large/Small switching breakpoint, minimum supported tablet viewport/orientation, and any necessary desktop-height scrolling or application composition changes |
| **Designer approval required** | YourCard helper copy for disabled/revealed/disconnected states and precise table states/copy represented by InformationPill |
| **Deployment decision** | External versus self-hosted fonts and CSP. The application has an existing self-hosting TODO; the library currently uses Google Fonts. Wait for actual font loading before visual acceptance |
| **Accepted design—preserve** | Current-user Avatar has purple fill, no visible “(you)”, and the same low-visibility purple voting border, with no separation ring. Accessible description retains identity; names reserve two lines |
| **Accepted design—preserve** | FeedbackPanel title uses `--color-text-primary` (#201A40). Dialog backdrop is #9381FF at 30% opacity with 10px blur. Responsive action wrapping is intentional |
| **Documented source limitation** | Numbered YourCard values other than Figma's example 5 use documented derived positioning; Small retains a 120×170px footprint. See [CardArtwork](CARD_ARTWORK.md) |
| **Validation boundary** | Existing package/browser verification uses Astro 7.4.12 and Chrome; it is not a clean registry-install test, full Astro/browser compatibility matrix, application integration proof or accessibility certification |

No additional component/API or token changes are established as necessary by this
handoff. Demonstrate an integration problem before proposing library changes;
bring visual decisions to the designer rather than silently normalizing them.

## Final integration acceptance checklist

- [ ] Public package imports build successfully; required fonts and assets load.
- [ ] Application and library checks, builds, component/browser tests and consumer
  verification pass; real application interaction scenarios in section 8 pass.
- [ ] State, validation, networking and voting rules remain application-owned;
  snapshot updates preserve control identity, focus and vote privacy.
- [ ] Keyboard, error, disabled, modal, reconnect and reduced-motion behavior is
  verified; motion does not replay or overlap unexpectedly.
- [ ] Desktop 1440×900 and 1280×720 visuals, including significant integration
  stages, are reviewed against Figma with the designer; discrepancies are resolved
  or explicitly approved.
- [ ] Conflicting legacy CSS is retired for migrated elements; approved geometry,
  tokens, artwork and fixed card positioning remain intact.
- [ ] Tablet scope and unresolved design/accessibility/font-delivery decisions
  are recorded, with production blockers resolved before release; phones remain
  out of scope.
