# Avatar

A noninteractive participant/seat indicator. One Astro component composes size,
host, current-user, voting, reveal and value properties. It owns presentation only:
no room state, networking, or voting logic. The optional helper owns one-shot
SVG border drawing and surface flips using the native Web Animations API. Initial
Astro markup stays static and requires no browser JavaScript.

[Figma Seat set](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=52-3625),
inside the [supplied Avatars frame](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=51-11314).
All 34 variants were re-inspected for this implementation.

```astro
---
import Avatar from 'planning-poker-design-library/components/Avatar.astro';
---
<Avatar />
<Avatar name="Kristina Kirova" currentUser host voted />
<Avatar name="Alexandria Montgomery" size="sm" voted revealed value={0} />
<Avatar name="Samuel Wellington" revealed /> <!-- No Vote: hyphen, no border -->
```

## API

- `name?: string`: absent/blank means an empty seat; otherwise the full participant
  name is preserved for accessibility and the caption hover title.
- `initial?: string`: optional explicit initial. Otherwise derive the first Unicode
  grapheme of the name and uppercase it; emoji sequences are not split.
- `size`: `lg` (default) or `sm`.
- `host`, `currentUser`, `voted`, `revealed`: independent booleans, default false.
- `value?: NumericInput | null`: the nine Planning Poker numeric values, as number
  or string. `0` is a valid estimate. Unrevealed values are not rendered into the
  face, accessible label, or data attributes. A revealed voter requires a value;
  inconsistent input throws rather than being mislabeled “did not vote”.
- Native `id`, ARIA and `data-*` attributes, `class`, and `class:list` forward to
  the root. Default role is `img` with a single accessible name describing the
  participant, host/current-user identity, and voting/result state. Internal
  artwork and the visual caption are hidden from assistive technology to avoid
  duplicates. Caller `aria-label`, `aria-labelledby`, `aria-describedby`, and
  explicit `aria-hidden` remain supported. Empty seats are hidden by default.

No visible “(you)” suffix is added. Current-user identity appears in the accessible
name as “You”; the purple face is the intended visible identity indicator. Avatar
is not a button, has no default tab stop, and does not install a live region.
Announcements remain application-controlled.

## State mapping and accepted border decision

| Occupied state | Glyph | Border |
| --- | --- | --- |
| Empty | None | None |
| Taken (`!voted && !revealed`) | Initial | None |
| Voted (`voted && !revealed`) | Initial | Complete 3px purple |
| Vote Revealed (`voted && revealed`) | Estimate, including 0 | Complete 3px purple |
| No Vote (`!voted && revealed`) | Hyphen `-` | **None** |

Host adds a crown. Current user changes the circle fill and glyph color; it does
not change the border color or add visible identity text. Empty seats suppress
all participant decoration.

**Accepted design decision:** the current-user fill and voted border both use
`--color-primary-main` (#9381FF). Their low visibility is intentional and approved.
Do not darken the border, insert a white separation ring, create a separated ring,
or add another treatment automatically. YourCard supplies additional feedback
about the user's vote. No comparison alternative is included after this decision.

**Remaining Figma discrepancy:** the four current-user No Vote nodes
292:142, 292:147, 292:152 and 292:156 still contain a same-purple 3px stroke in the
re-inspected file. The other four No Vote variants have no stroke. The user's
explicit correction applies to every No Vote variant, so this component displays
no border for any non-voter, including the current-user combinations.

## Verified geometry and tokens

| Specification | Large | Small |
| --- | --- | --- |
| Circle | 80 × 80px | 60 × 60px |
| Avatar text | Avatar/LG: Poppins 700, 32px/36px | Avatar/SM: Poppins 700, 28px/36px |
| Caption width | 110px | 90px |
| Caption region | 36px (two 18px lines) | Same |
| Circle-to-caption gap | 8px | 8px |
| Root footprint | 110 × 124px | 90 × 104px |
| Crown frame | 48 × 48px at x16/y−34 | 36 × 36px at x12/y−24 |

Circle geometry, typography, crown frames and the 8px gap come from Figma.
Caption widths and the reserved second line are user-approved layout changes to
the original single-line examples. All states reserve the same caption column
and blank caption space, including empty seats, so browser updates cannot move
the circle. Captions use Body/XS typography (Poppins 400, 12px, normal line height),
centered text, natural word wrapping, and a two-line CSS clamp with ellipsis.
Unbroken names may wrap within a word to avoid overflow. The whole name remains
available in the accessible label and native title. No font size is reduced.

The 110/90px widths were checked against the available Figma room layouts:
231:14624 (1440 × 900; 208px adjacent seat-center spacing) and 77:15083
(1280 × 720; 188px spacing). The showcase crops those seat/table coordinates,
retaining circle centers while captions extend 15px beyond each circle edge.
Top-row captions end 6px / 2px before the table; name columns do not overlap.
The separately mentioned room-layout attachment was not present in the request,
so these available Figma layouts are the comparison reference. Actual main-app
integration and its different responsive avatar sizes remain outside this library implementation.

Colors reuse existing tokens without foundation changes:

- Empty fill: `--color-primary-empty` (#EEEDF8).
- Participant fill/text: `--color-primary-subtle` (#EFECFF) / `--color-text-primary` (#201A40).
- Current-user fill/text: `--color-primary-main` (#9381FF) / `--color-background-main` (#FCFDFD).
- Voted border: `--color-primary-main`, 3px inside-equivalent overlay. It changes
  neither circle size nor text position. The circle has no CSS shadow or hover effect.
- Circle radius: `--radius-3xl`; spacing: `--spacing-8`.

The two crown PNGs are transparent **4× source exports** from the original Figma
emoji text layers: 192 × 192px and 144 × 144px, displayed at 48 × 48px and
36 × 36px. They were rendered directly from Figma at export scale 4, not enlarged
from the earlier 1× PNGs. Figma's outlined SVG export produces a solid placeholder
rectangle, not genuine crown vectors, so it is not used. Raster emoji artwork has
a finite resolution; this is not an infinitely scalable SVG.

The earlier Large ordinary-host PNG had a fully opaque white background. That
was baked into the file, not produced by Avatar CSS. The replacement has real
alpha transparency, including completely transparent corners and antialiased
edges. The earlier Small PNG was transparent but only 1× resolution.

**Updated shadow decision:** every host crown, including non-current-user hosts,
now receives the existing current-user shadow treatment, as explicitly requested.
The source Figma effect has x0/y4, blur radius 4px and black 25%; its SVG filter
specifies Gaussian sigma 2. CSS `drop-shadow(0 4px 2px rgb(0 0 0 / 0.25))` applies
that effect once to the PNG alpha silhouette. This is not a rectangular
`box-shadow`. Shadows are not baked into either image, and current-user crowns
no longer use separate shadow-bearing files. Their visible artwork and fixed
frame dimensions, x/y positions and overlap remain unchanged.
[Asset provenance](src/components/avatar/README.md). Names and crowns stay outside
the surface markup that can support later motion. Provide headroom for the crown
and shadow; the component deliberately does not clip them.

## Native updates and explicit motion

The helper updates the existing root, never recreating the Astro component:

```astro
<script>
  import { updateAvatar, updateAvatars } from 'planning-poker-design-library/avatar';
  const avatar = document.querySelector<HTMLElement>('#participant-avatar')!;
  // Initial snapshot / reconnect: show the final state with no motion.
  updateAvatar(avatar, { name: 'Kristina Kirova', voted: true }, { motion: 'none' });
  // A new round or cleared vote resets immediately, never drawing backward.
  updateAvatar(avatar, { voted: false, revealed: false, value: null }, { motion: 'none' });
  updateAvatar(avatar, { voted: true }, { motion: 'vote', eventKey: 'round-2-vote-1' });
  // Batch takes per-participant values and one shared timeline start timestamp.
  updateAvatars([
    { element: avatar, presentation: { revealed: true, value: 0 } },
    // Other participant roots and their reveal presentations belong here.
  ], { motion: 'reveal', eventKey: 'round-2-reveal' });
</script>
```

`updateAvatar(element, patch, options?)` and `updateAvatars(updates, options?)`
accept the same optional `{ motion?: 'none' | 'vote' | 'reveal', eventKey?: string }`.
An event key is required for a motion request. It is an opaque identity supplied
by the caller; the library has no knowledge of rounds, room IDs or connections.
The last key per motion type is remembered per root; repeated keys do not replay.
The application should supply fresh keys for genuinely new events.

Omitted presentation fields are preserved. Invalid updates are rejected before
DOM mutation or animation cancellation; batch inputs are all validated first.
Omitting motion does not start an animation. Identical updates preserve an
existing animation without restarting; explicit `motion: 'none'` settles it
immediately. A changed result, size, identity palette, cleared vote or emptied
seat cancels obsolete motion and displays the latest state. Caller labels,
attributes, root nodes and event listeners remain intact.

When revealing a vote, provide its value; an unrevealed server-rendered value is
intentionally absent from the DOM. The displayed estimate can be numeric zero or
any other supported value. Non-voters reveal `-` without a voting border. The
accessible description updates immediately to the new state, independent of the
visual timeline. Duplicate front/back faces and transient initial layers remain
inside the decorative, aria-hidden portrait.

### Voting

The purple border draws clockwise from twelve o'clock once over **600ms ease-out**.
An SVG circle uses `pathLength="1"`, dash offset 1→0, and a −90° origin rotation.
Its 3px stroke is centered at radius38.5 / 28.5 inside the unchanged 80/60px circle.
During motion it replaces the static border; after completion the original static
border remains complete. No new border color, separation ring, shadow or geometry
is introduced. The same-purple current-user treatment remains intentionally subtle.

Animate only an occupied participant's false→true `voted` transition while not
revealed. Changed estimates while already voted do not redraw the border.
Clearing a vote or starting a new round cancels and resets instantly, with no
reverse animation. Reveal interrupts a partial draw by settling the border first.

### Reveal

Only the circular surface/its border rotate; the fixed portrait frame, crown,
name and root layout do not. Front/back surfaces keep text readable on both
sides. The approved initial motion setting is **900ms ease-in-out**. “Three turns”
is implemented as **three full rotations, 0→1080°**, an explicit interpretation of
the earlier prototype reference. At the final edge-on crossing (990°, 11/12 of
eased angular progress), the initial is replaced with the estimate or hyphen.
Native opacity keyframes switch both faces at that exact angular threshold; no
JavaScript timer guesses when to replace the text. The final surface returns to
its original orientation with the complete static appearance.

Animate only an occupied unrevealed→revealed transition. Batch updates give every
participant, including non-voters and both sizes, exactly the same document
timeline timestamp. Do not trigger individual updates from unrelated timers.
The application must distinguish genuine vote/reveal transitions from initial
snapshots and reconnects; use static synchronization for those. Seat identity
tracking and event selection remain outside the component.

### Reduced motion and cancellation

With `prefers-reduced-motion: reduce`, render the final state immediately without
starting native animations. Switching to reduced motion while an animation is
running cancels it and settles the current result. Listener/effect cleanup occurs
on completion and cancellation. If Web Animations is unavailable, updates stay
static. There are no automatic loops, demo hold/reset timers, or new dependencies.

The current main application is unchanged. Its positional `row.children[0].textContent`
assignment must eventually be replaced with this helper; room/networking state,
reconnect baselines, event keys, and participant-ID tracking stay application-owned.

## Validation and limits

The showcase contains the complete 34-variant matrix, all nine revealed numeric
values in both sizes, short/two-line/overflow/unbroken/Unicode names, room comparisons and interactive voting/reveal/reset controls for both sizes and
all host/current-user combinations. Rendering and browser tests verify the matrix, corrected No Vote
borders, zero, typography, colors, caption dimensions, clamping, full accessible
names, crown exports/bounds, stable static updates and explicit motion behavior. Motion regressions verify
timing/easing, clockwise origin, completion, duplicate events, cancellation, zero
and multi-digit values, edge-on glyph switching, synchronized starts and fixed
root/portrait/crown/name frames. They also test reduced motion both initially and
while an animation is running. PNG
regressions inspect alpha and 4× dimensions. Browser tests check both host types
at 100% and 200% CSS zoom on a 2× display, ensuring sufficient native pixel
density, transparent image/frame backgrounds, and one silhouette-aware shadow.
Browser screenshots are compared visually with the freshly retrieved Figma
references after Poppins loads. This does not establish full screen-reader or
accessibility compliance. The accepted same-color border remains indistinguishable
on the current-user surface; purple against the subtle face is about 2.65:1.

```sh
npm test --workspace=planning-poker-design-library
VOTINGCARD_BROWSER_CHANNEL=chrome npm run test:browser --workspace=planning-poker-design-library
npm run check:design-library
npm run build:design-library
```

Browser installation follows [VOTING_CARD.md](VOTING_CARD.md). No foundation tokens,
main application code, unrelated components, or application behavior are changed.
