# LoadingSpinner

Presentational loading artwork based on the [Figma component set](https://www.figma.com/design/zDMpG9ZFF1ckkd9AcdBgKr/Planning-Poker-Design-System?node-id=263-18563).

```astro
---
import LoadingSpinner from 'planning-poker-design-library/components/LoadingSpinner.astro';
---
<div><LoadingSpinner /> Creating your room…</div>
<LoadingSpinner label="Loading room" />
```

## API and accessibility

- `label?: string`: optional accessible name. Without a name the spinner is decorative (`aria-hidden="true"`). A named spinner uses `role="img"`, with no live region or automatic announcement.
- Native span attributes, IDs, `class`, `class:list`, `data-*`, and ARIA attributes are forwarded. Explicit `aria-label`, `aria-labelledby`, `role`, and `aria-hidden` override the corresponding defaults.
- No size, phase, loading-state, or animation-control props. No JavaScript or keyboard focus stop is added. Avoid adding `tabindex` to this non-interactive artwork.
- Beside visible loading text, leave the artwork decorative. The application owns loading state, removal, announcements, and any containing live region.

## Appearance and motion

The logical box is 48 × 48px. Its centered 8px stroke has 56px outer and 40px inner diameters, extending 4px beyond each edge. Parents must allow this clearance and avoid clipping. A small SVG circle supplies the antialiased alpha mask; the gradient and motion remain CSS.

`--gradient-spinner` uses opaque `--color-background-cards` (white) and `--color-primary-main` (purple), interpolated in sRGB. The phase-2 seam is at 180deg. The center is transparent; the white gradient stop is opaque even on pale backgrounds. `--radius-full` rounds the artwork. No shadow is applied.

The production loop begins at Phase 4, then follows 4 → 2 → 3 → 4. Each pose holds for 1ms and transitions linearly for 300ms, giving a 903ms cycle. Clockwise CSS angles are -68.9030782012°, 0°, 178°, and 291.0969217988° (the starting orientation plus one turn). Different angular distances deliberately produce different speeds. Phase 1's partial-ring introduction is excluded.

With `prefers-reduced-motion: reduce`, the complete ring stays at Phase 4. The showcase also has a documentation-only static reference; it does not add a public state prop.

## Validation and limitations

Component tests cover decorative/named semantics, escaping, classes, attributes, and hidden behavior. Browser tests cover dimensions, white/pale-background gradient pixel samples, phase timing and intermediate angles, stationary layout, live reduced-motion changes, keyboard tab order, and narrow containers. Showcase screenshots at 1× and 2× display scale are compared with the Figma phase reference.

The approved CSS timing translates inspected prototype reactions and phase rotations. Figma's motion exporter returned no canvas keyframes for this Smart Animate component; comparison uses the structured prototype values and phase screenshots rather than an exported playable timeline. Browser validation uses Chrome; this does not establish cross-browser or assistive-technology compliance.
