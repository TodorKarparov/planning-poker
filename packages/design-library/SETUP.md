# Local Astro showcase

This folder is a minimal, private Astro project. Astro is pinned to 7.4.12,
the locked version documented by the Planning Poker application. No UI
framework, publishing configuration, or component implementations are included.

## Start development

Use Node.js 22.22 or newer (Node 24 LTS recommended), then run these commands
from this folder:

```sh
npm install
npm run dev
```

Open the local URL printed by Astro, normally http://localhost:4321.
Edits update automatically. Stop the server with Ctrl+C.

## Folder structure

```text
tokens/                         Existing design tokens, unchanged
src/components/                 Empty home for reusable .astro components
src/layouts/ShowcaseLayout.astro Shared HTML shell and global CSS imports
src/pages/index.astro           Showcase at /
src/styles/global.css           Showcase base styling
astro.config.mjs                Static Astro configuration
tsconfig.json                   Astro's strict TypeScript configuration
preview.html                    Existing standalone foundation preview
README.md                       Existing token documentation, unchanged
```

The layout imports `tokens/index.css` once. Every page using this layout
inherits the foundation custom properties and typography classes. Font loading
continues to use the existing Google Fonts import in the tokens; internet
access is needed to display those fonts.

When you are ready to create a component, put its `.astro` file in
`src/components/` and import it into the showcase page. Keep preview-specific
layout styles on the page and component-specific styles in each component.
No browser JavaScript is required for this initial setup.

The original `preview.html` can still be opened directly from the filesystem.
It is preserved as a standalone reference, not copied into the Astro build.

## Build and preview

```sh
npm run build
npm run preview
```

The build generates `dist/`. The preview command serves that built output;
use `npm run dev` while editing. Generated output, Astro metadata, and installed
dependencies are ignored by Git.
