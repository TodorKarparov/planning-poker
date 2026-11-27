# Design library workspace

This package was copied from the standalone `planning-poker-design-library`
folder. The original folder is unchanged. `README.md`, `SETUP.md`, `preview.html`,
all tokens, and all Astro showcase sources are preserved from that project.
`SETUP.md` describes the original standalone setup; use the workspace commands
below when working in this repository.

## Development and validation

From the repository root, run `npm ci` once, then:

```sh
npm run dev:design-library
npm run check:design-library
npm run build:design-library
```

Alternatively, use `npm run dev`, `npm run check`, or `npm run build` from this
package directory. `npm run preview --workspace=planning-poker-design-library`
serves the locally built showcase. The root lockfile manages all workspace
installs; there is no separate package lockfile here.

The showcase remains in this package's `src/pages/`, with its original layout
and styles. It is development-only and is not part of the application's pages,
production build, or deployment. Its local build output is `packages/design-library/dist/`.
Dependencies, Astro metadata, build output, and logs are ignored by Git.

## Reusable package surface

The package name remains `planning-poker-design-library`. Explicit exports expose
only tokens and future Astro components. A file allowlist limits package assets
to `tokens/` and `src/components/`; showcase pages, layouts, styles, and built
output are excluded. The package remains private, with no registry publishing
configured. Astro is a peer dependency and a development dependency for the
standalone showcase.

When application integration is requested, add `"planning-poker-design-library":
"*"` to the root application's dependencies and run `npm install` from the root.
npm will link this local workspace. Tokens can then be imported in Astro:

```astro
---
import 'planning-poker-design-library/tokens';
// Or import an individual stylesheet:
// import 'planning-poker-design-library/tokens/colors.css';
---
```

Future components can live in `src/components/` and be imported using
`planning-poker-design-library/components/ComponentName.astro`. The first component,
`Button.astro`, is documented in [BUTTON.md](BUTTON.md).
The application has no library dependency or imports yet.

The `TextField.astro` component is documented in [TEXTFIELD.md](TEXTFIELD.md).

The presentational `CardArtwork.astro` component is documented in
[CARD_ARTWORK.md](CARD_ARTWORK.md). The presentational `VotingCard.astro` button is documented in
[VOTING_CARD.md](VOTING_CARD.md). The `YourCard.astro` component and optional browser presentation helper are documented in
[YOUR_CARD.md](YOUR_CARD.md).

The `Avatar.astro` component and optional browser presentation helper are documented in
[AVATAR.md](AVATAR.md), including explicit one-shot voting and synchronized reveal animations.

The non-interactive Small `InformationPill.astro` component is documented in
[INFORMATION_PILL.md](INFORMATION_PILL.md).

The `VotingDeck.astro` component and original-prototype native browser motion helper are
documented in [VOTING_DECK.md](VOTING_DECK.md).

The form-level `InlineAlert.astro` component is documented in
[INLINE_ALERT.md](INLINE_ALERT.md).

The presentational `LoadingSpinner.astro` component is documented in
[LOADING_SPINNER.md](LOADING_SPINNER.md).

The composable `FeedbackPanel.astro` component is documented in
[FEEDBACK_PANEL.md](FEEDBACK_PANEL.md).

The native `Dialog.astro` wrapper and optional browser presentation helper are
documented in [DIALOG.md](DIALOG.md).
