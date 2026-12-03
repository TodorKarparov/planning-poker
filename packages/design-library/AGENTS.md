# Planning Poker — Design Library Instructions

These instructions apply only to `packages/design-library/` and its descendants.

## 1. Project context

This directory contains the reusable design system for the Planning Poker application.

The library is developed within the Planning Poker monorepo as a separate Astro UI package.

Its purpose is to provide accurate, reusable, accessible, and maintainable UI components that follow the Figma design system.

**Figma is the source of truth for visual design specifications.** The existing codebase is the source of truth for implementation conventions and application integration requirements.

### Responsibilities

The design library owns:

- Design tokens and shared visual styles
- Reusable Astro UI components
- Component variants, properties, and visual states
- Reusable presentation behavior and accessibility
- Component documentation, previews, and tests

The main application owns:

- Pages and application-specific layouts
- Room and participant state
- Voting and timer logic
- HTTP and WebSocket communication
- Backend interactions and application workflows

Do not move application-specific business logic into the design library.

## 2. Technology and architecture

- Use Astro, TypeScript, HTML, and CSS.
- Follow the existing package structure and conventions.
- Do not introduce React, Vue, Svelte, or additional UI frameworks unless explicitly requested.
- Prefer native HTML elements and CSS for standard interactions.
- Introduce JavaScript only when reusable component behavior requires it.
- Keep components independent of application state and networking.
- Ensure reusable components can be imported into the main Astro application.
- Do not modify the main application's code unless explicitly requested.

Before implementing a component, inspect existing components and utilities to avoid duplication.

## 3. Figma inspection — required workflow

When provided with a Figma component link, inspect the design using Figma MCP before writing code.

### Step 1 — Identify the component structure

Retrieve and document:

- Component sets and variants
- Component properties and default values
- Available sizes
- All visual and interaction states
- Text and icon properties
- Nested components
- Layout constraints and Auto Layout settings
- Relevant prototype interactions, where available

Do not inspect only the default variant.

If a Figma component contains multiple variants, inspect all relevant variants and combinations.

### Step 2 — Retrieve visual specifications

Use Figma MCP to retrieve:

- Dimensions and sizing behavior
- Padding and gaps
- Typography
- Colors and gradients
- Borders and border radii
- Shadows and other effects
- Icons and assets
- Alignment and responsive constraints

Retrieve screenshots alongside structured design information.

Never infer exact values from screenshots when structured Figma data is available.

### Step 3 — Map specifications to tokens

Inspect the existing files in `tokens/` before creating styles.

Reuse existing design tokens wherever they accurately match the Figma specification.

Do not:

- Approximate colors
- Substitute nearby spacing values
- Invent new typography styles
- Replace Figma values with preferred defaults
- Duplicate existing tokens unnecessarily
- Modify established foundation tokens without approval

If a required value is missing, determine whether it should be a reusable token or remain a component-specific value.

Prefer component-level values for one-off geometry and reusable tokens for shared design decisions.

Document missing tokens and any proposed additions.

## 4. Implementation workflow

For every new component, follow this sequence:

1. Inspect the Figma component and its variants.
2. Inspect the existing code and relevant application integration requirements.
3. Identify reusable design tokens.
4. Propose the component API and state mapping.
5. Identify missing or ambiguous specifications.
6. Implement the component.
7. Add it to the component showcase.
8. Test visual appearance, interactions, and accessibility.
9. Compare the rendered result against Figma.
10. Report results and remaining discrepancies.

**For a new component, present the proposed API, variant mapping, and unresolved design decisions before implementation.**

Do not begin implementation until the proposal has been reviewed, unless the user explicitly requests implementation in the same task.

For subsequent revisions to an approved component, proceed directly when requirements are sufficiently clear.

## 5. Component design principles

### Reusability

- Create one reusable component with properties rather than separate implementations for every visual variant.
- Use typed Astro props.
- Provide sensible defaults based on Figma.
- Keep component APIs minimal.
- Do not introduce unsupported variants or features.
- Reuse existing components where appropriate.
- Avoid duplicating CSS across variants.

### Native HTML behavior

Prefer the correct semantic HTML element.

For example:

- Buttons should use native `<button>` elements.
- Form fields should use native inputs and associated labels.
- Links should use anchors.
- Dialogs should use appropriate dialog semantics and accessible behavior.

Forward relevant native attributes, including IDs, form attributes, ARIA attributes, data attributes, and caller-provided classes.

Preserve keyboard interactions, focus behavior, disabled semantics, and native form behavior.

Avoid unnecessary DOM wrappers that could interfere with existing application scripts.

### Component states

Distinguish between transient interaction states and application-controlled states.

Use CSS pseudo-classes for native states where appropriate:

- `:hover`
- `:active`
- `:focus-visible`
- `:disabled`

Use props or documented data attributes for persistent or externally controlled states, such as selected, invalid, expanded, or loading.

Do not expose unnecessary public props solely to reproduce transient Figma states.

Do not assume a visual pressed state represents an ARIA toggle state.

### Styling

- Prefer scoped component CSS.
- Use the existing design tokens.
- Avoid hardcoded values when an appropriate token exists.
- Prevent layout shifts between interaction states.
- Preserve intended sizing and alignment.
- Support reduced motion where relevant.
- Do not introduce global styles that could unintentionally affect the main application.
- Consider existing application CSS specificity when documenting integration.

## 6. Design accuracy

The goal is faithful implementation, not redesign.

Do not independently:

- Change brand colors
- Change typography
- Modify component dimensions
- Add decoration
- Remove visual elements
- Invent animation effects
- Change padding or spacing for aesthetic reasons
- Introduce different interaction patterns

If Figma contains minor numerical inconsistencies, report them and recommend normalization rather than silently changing the design.

If a design decision is missing, clearly distinguish between:

1. Values retrieved from Figma
2. Existing design-system conventions
3. Proposed implementation decisions

Do not present an approximation or assumption as a verified Figma specification.

## 7. Accessibility

Accessibility is required for every applicable component.

Check:

- Semantic HTML
- Keyboard navigation and activation
- Visible keyboard focus
- Accessible names and labels
- Disabled behavior
- Appropriate ARIA attributes
- Text and UI contrast
- Reduced-motion support
- Screen-reader-relevant states

If the Figma design does not meet an accessibility requirement, report the issue and recommend a solution.

**Do not silently change the established Figma design to resolve accessibility issues.**

Use a safe, accessible implementation where possible without inventing a conflicting visual style. Flag unresolved design conflicts for review before production integration.

Do not claim accessibility compliance based only on static inspection.

When Figma provides a custom visible focus treatment, use that treatment consistently for pointer and keyboard focus. Do not layer an additional browser-default or global focus outline over it. Remove native outlines only when an equivalent visible and accessible focus indicator is present. Validate the actual focused state in a browser, not just a simulated showcase state.

## 8. Component showcase

Every new visual component should have a preview in the existing Astro showcase.

The showcase should demonstrate:

- All supported variants
- All supported sizes
- Relevant visual states
- Relevant combinations of component properties
- Real interactive behavior where applicable
- Accessibility-related states such as focus and disabled

Use the actual reusable component in the showcase.

Static state simulation may be used for documentation, but keep simulation-specific properties and styles outside the public component API.

Keep the showcase focused on reviewing components.

Do not add unnecessary technical demonstrations to the visible showcase when the same behavior can be validated through automated tests.

Showcase pages and layouts are development-only and must not become part of the main application's pages or public library exports.

## 9. Validation and testing

After implementation:

### Code validation

- Run the available library TypeScript/Astro checks.
- Run the library build.
- Run relevant automated tests.
- Check for duplicated styles and unnecessary dependencies.
- Verify that package exports remain correct when changed.

Use the scripts defined in the repository's `package.json` rather than assuming command names.

### Visual validation

When browser automation is available:

- Render the component in the showcase.
- Wait until fonts and assets have loaded.
- Compare against Figma at matching viewport dimensions.
- Check colors, typography, dimensions, spacing, borders, shadows, gradients, and alignment.
- Test relevant interaction states.

Use screenshots and computed browser styles where appropriate.

Automated CSS assertions do not replace visual comparison.

### Interaction validation

Test relevant behaviors, such as:

- Hover and active states
- Keyboard focus and activation
- Disabled behavior
- Native form behavior
- Property and attribute forwarding
- Application-controlled states where applicable

Do not claim a test passed unless it actually ran successfully.

If browser automation, Figma MCP, or other validation tools are unavailable, report the limitation. Do not substitute an unsupported claim of visual accuracy.

## 10. Documentation

Document each completed component with:

- Component name and purpose
- Figma reference link
- Supported props and defaults
- Variants and states
- Relevant design tokens
- Example usage
- Accessibility considerations
- Known limitations or unresolved design decisions

Keep documentation concise and useful for the developer integrating the components.

Update existing documentation instead of creating unnecessary duplicate documents.

## 11. Git and change management

Work on the current feature branch unless instructed otherwise.

- Never commit directly to `main`.
- Do not modify unrelated application files.
- Preserve existing functionality.
- Do not overwrite unrelated changes.
- Keep changes focused on the requested component.
- Do not automatically commit or push unless explicitly requested.
- Never push or merge without explicit authorization.

When a component is complete, report which files were created or modified and which checks passed.

## 12. Communication and reporting

Be concise but transparent.

Before implementation, summarize:

- What was found in Figma
- Proposed component API
- Relevant tokens
- Missing specifications or conflicts

After implementation, summarize:

- Files created or modified
- Variants and states implemented
- Validation performed
- Tests passed or failed
- Differences from Figma
- Outstanding accessibility or integration issues

Do not claim pixel-perfect fidelity, complete accessibility, or successful integration unless these have actually been verified.

**Primary objective: Create reliable reusable components that faithfully represent the Figma design system and can be integrated into Planning Poker without unnecessary redesign or duplicated application logic.**
