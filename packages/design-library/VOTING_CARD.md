# VotingCard

A presentational native button around the unchanged `CardArtwork.astro` deck
artwork. [Figma card reference](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=51-11315).
The owner confirmed that Figma's Selected appearance is also the Hover design.

```astro
---
import VotingCard from 'planning-poker-design-library/components/VotingCard.astro';
---
<VotingCard value={0} />
<VotingCard value="13" size="sm" selected data-card="13" />
<VotingCard value={21} selected disabled aria-label="Vote twenty-one" />
```

## API and ownership

- `value` (required): the existing numeric values as numbers or strings, including
  zero. It also becomes the native button's `value` for explicit form submission.
- `size`: `lg` (default), 118 × 167px; `sm`, 100 × 142px.
- `selected`: false by default. Determines `aria-pressed="true"` or `"false"`.
  A caller cannot override it with a conflicting `aria-pressed` attribute.
- Native button attributes are forwarded, including `id`, `name`, `disabled`,
  `form`, submit overrides, `aria-*`, and `data-*`. Caller `class` and `class:list`
  are merged onto the button. Default type is `button`; explicit `submit` works.
- Accessible name defaults to `Vote ${value}`; provide `aria-label` or
  `aria-labelledby` to customize it. The artwork is decorative and hidden from
  assistive technology, so keep a meaningful name on the enclosing button.

The component has no browser JavaScript. Activation never changes selection,
sends a vote, or closes the deck. Application scripts own click handling and
selection. Astro props establish the initial rendered state. A subsequent client
update may set the button's `aria-pressed` attribute to synchronize persistent
visual selection with its accessible state. No state is stored by the component.
`data-card` is forwarded when supplied; it is not added automatically.

## Visual and interaction states

| Selected | Enabled pointer hover | Button shadow |
| --- | --- | --- |
| No | No | None |
| No | Yes | `--shadow-card-selected` |
| Yes | No | `--shadow-card-selected` |
| Yes | Yes | The same single `--shadow-card-selected` |

Hover is limited to enabled buttons on hover-capable devices. The persistent
selector uses `aria-pressed` regardless of disabled state. Disabling a selected
card preserves selection and the glow; disabling an unselected card removes
hover feedback. No opacity reduction, movement, extra active style, animations,
or transitions are introduced.

The glow lives only on the native button. Nested `CardArtwork` always receives
its default deck appearance without selection. Button dimensions, zero padding,
and zero border preserve the artwork footprint even in stretching flex layouts.
The button uses the existing 6px radius token. Fonts, colors, gapped borders,
corner rotation, and typography remain owned by the shared artwork.

The owner-approved keyboard focus treatment is a 2px solid outline using
`--color-primary-main` (#9381FF), offset by 3px. It applies only to
`:focus-visible`; ordinary pointer clicks do not show an outline. This is an
explicit implementation decision, rather than a retrieved Figma specification.
The outline is separate from the hover/selection glow, including on selected
cards, and does not change dimensions. The showcase uses a white background;
the purple outline has approximately 3.08:1 contrast against white. Check its
visibility again on the application's eventual surrounding background.
Native disabled behavior and Enter/Space activation are preserved. No full
accessibility-compliance claim is made; the unchanged artwork text contrast
remains a known production-review issue.

## Showcase and validation

Both sizes have default, hover, selected, selected+hover, focused,
selected+focused, disabled, and selected+disabled reference examples. Simulation
styles live only in the showcase. The separate interactive examples use actual
CSS interaction states and fixed selection props; they do not select themselves
on activation. No voting/deck application logic is included.

Rendering tests cover native markup, zero, default type, forwarding, custom
names, selection ownership, disabled state, and the unselected nested artwork.
Permanent Chrome/Chromium regression tests cover actual hover/leave, persistent
selection, no stacked shadow, disabled changes and activation, pointer-less touch
behavior, keyboard focus/activation, Tab order, accessible names and native form
submission. These use an isolated temporary fixture, not a visible showcase form.

From the repository root:

```sh
npm test --workspace=planning-poker-design-library
npm run check:design-library
npm run build:design-library
npm run test:browser --workspace=planning-poker-design-library
```

Browser tests use Playwright, added only as a library development dependency.
For its bundled Chromium, install the browser once:

```sh
npm exec --workspace=planning-poker-design-library -- playwright install chromium
```
Alternatively, with Google Chrome installed:

```sh
VOTINGCARD_BROWSER_CHANNEL=chrome npm run test:browser --workspace=planning-poker-design-library
```

The repository lockfile records this development dependency. No application
source or shared artwork changes are needed. Test fixture files and build/cache
output stay inside the ignored `.astro/` directory and are cleaned up after tests.
