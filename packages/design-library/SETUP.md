# Design-library setup and validation

This is the completed private Astro UI workspace, with 12 components and native
browser presentation helpers. The old description of an empty components folder
is obsolete. See [README.md](README.md) for the current inventory, public exports,
font requirements, known limitations and links to each component's documentation.

## Install and run

Use Node.js 22.22 or newer. Astro is pinned to 7.4.12 for development and declared
as a `^7.4.0` peer for consumers. From the **repository root**:

```sh
npm ci
npm run dev:design-library
```

Open Astro's printed local URL (normally http://localhost:4321 when available).
Changes reload during development; stop with Ctrl+C. Use the root lockfile for
all workspace installs; there is no separate package lockfile.

## Checks and tests

From the repository root:

```sh
npm test --workspace=planning-poker-design-library
npm run test:browser --workspace=planning-poker-design-library
npm run test:consumer --workspace=planning-poker-design-library
npm run check:design-library
npm run build:design-library
```

The component suite checks rendered Astro markup and component contracts. Browser
suites build isolated fixtures from the real components and test native interaction,
focus, layout and animation lifecycle. Their temporary fixtures live in ignored
`.astro/test-fixtures/` and are cleaned up. Generated metadata and `dist/` are ignored.

Install Playwright's Chromium if it is not already available:

```sh
npx playwright install chromium
```

Alternatively, use an installed Google Chrome with the existing test-suite switch
(the historical environment-variable name applies to all browser suites):

```sh
VOTINGCARD_BROWSER_CHANNEL=chrome npm run test:browser --workspace=planning-poker-design-library
VOTINGCARD_BROWSER_CHANNEL=chrome npm run test:consumer --workspace=planning-poker-design-library
```

Browser tests require permission to launch a browser and serve localhost. Internet
access to Google Fonts is needed for typography checks; a font download failure
is not evidence of visual fidelity. TextField tests include Chrome light/dark
forced-colors emulation; cross-browser and assistive-technology review remain
integration tasks. No automated suite certifies complete accessibility.

### Independent package consumer smoke test

`test:consumer` runs `tests/consumer/package.test.mjs`. It packs the library with
`npm pack --ignore-scripts`, extracts that tarball into a temporary Astro project's
own `node_modules`, and builds the checked-in `tests/consumer/fixture/` page using
only public package imports. The consumer lives outside the monorepo and has no
showcase sources or workspace-library symlink. It reuses the installed Astro
toolchain through a separate Astro symlink, avoiding downloads, new dependencies
and lockfile changes. Its temporary project/archive/cache are removed afterward.

The test verifies all 12 component exports, both token import forms, and all four
browser helper modules. Chrome checks styles, actual font loading (including
Alumni Sans), external SVG card borders, the crown SVG, the spinner mask, native form
and keyboard behavior, zero/multi-digit presentation updates, and modal focus
restoration. A `/consumer/` deployment base also exercises generated asset URLs.
Private source paths remain blocked and showcase files remain absent from the
package. Use this smoke test alongside the more detailed component/browser suites.

This is a packed-package build/browser check with the currently installed Astro
version, not a clean registry install or a compatibility matrix for all Astro
versions, browsers, deployment adapters or application CSS. External font requests
still need network access. The package remains private; this test does not publish it.

## Build and preview

```sh
npm run build:design-library
npm run preview --workspace=planning-poker-design-library
```

Preview serves the local static showcase build in `packages/design-library/dist/`.
From this package directory, the equivalent scripts are `npm run dev`, `npm test`,
`npm run test:browser`, `npm run test:consumer`, `npm run check`, `npm run build`, and `npm run preview`.

## Package structure

```text
tokens/                         Shared colors, typography, geometry and effects
src/components/                 12 Astro components, native helpers and artwork assets
src/layouts/ShowcaseLayout.astro Showcase HTML shell and shared imports
src/pages/index.astro           Development-only component showcase at /
src/styles/global.css           Showcase-only global styles
tests/*.test.mjs                Component rendering/contract tests
tests/browser/*.test.mjs        Native browser interaction/layout/motion tests
tests/consumer/                 Packed-package consumer test and isolated Astro page
astro.config.mjs                Static showcase configuration
tsconfig.json                   Strict Astro TypeScript configuration
preview.html                    Standalone foundation reference
README.md                       Inventory, exports, handoff and foundation reference
AGENTS.md                       Package-scoped development instructions
```

The showcase layout imports tokens once. Typography imports Google Fonts with
`display=swap`: Poppins 400/500/600/700, Lobster 400, Alfa Slab One 400 and Alumni
Sans 500. Both Google Fonts CSS and font-file domains must be reachable; fallback
fonts do not reproduce the intended metrics. Review self-hosting/CSP separately
when integrating.

Showcase pages, layouts and styles are development-only; they are not public
library exports or main-application pages. The private package's file allowlist
contains only tokens and component sources/assets/helpers (plus npm's automatic
metadata files). No publishing is configured. See [WORKSPACE.md](WORKSPACE.md)
for the future dependency/import step; it has not been applied to the application.

## Preserved history

The original sibling standalone library folder remains unchanged. Its
`preview.html` remains useful as a direct-file foundation reference and is not
copied into the Astro build. Historical foundation notes in the README describe
that source; use the commands above for the current monorepo workflow.
