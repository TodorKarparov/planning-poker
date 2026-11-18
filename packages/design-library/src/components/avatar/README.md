# Crown artwork and export provenance

Source file: `zDMpG9ZFF1ckkd9AcdBgKr`.

| Asset | Figma node | Source frame | PNG resolution | Display size |
| --- | --- | --- | --- | --- |
| crown-lg.png | 51:10057 | 48 × 48px | 192 × 192px | 48 × 48px |
| crown-sm.png | 51:10043 | 36 × 36px | 144 × 144px | 36 × 36px |

Both files are direct native exports of the original emoji text nodes using
`exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 4 } })`.
No source node was edited and no existing low-resolution bitmap was upscaled.
The returned bytes were saved directly; color, silhouette and alpha were not
retouched. The Large export was transferred in bounded segments because its
base64 representation exceeds a single Figma tool response limit.

Figma represents this artwork as the 👑 text glyph (font metadata Poppins Bold,
with emoji fallback). The outlined SVG export is a solid rectangle placeholder,
not crown vector geometry. Wrapping a bitmap or placeholder in SVG would not
provide genuine vector quality. The 4× PNGs retain the source emoji's finite
raster limits while supplying enough pixels for 48/36px display at DPR2 and 200%
CSS zoom. Validate again if substantially larger presentation is required.

The previous Large 48px asset from the asset endpoint was flattened onto opaque
white: every pixel had alpha 255, including all four corners. The prior Small
36px file had transparent corners. Both were only 1× resolution. They were
replaced with native 4× RGBA exports whose corners are fully transparent; no
white-key masking, blend mode, CSS background patch, or crop is used.

Both source nodes are shadow-free. A shared CSS alpha-aware drop shadow is
applied once to every host crown. It follows current-user node 292:184's effect:
x0/y4, blur radius4, black25%; the Figma SVG filter has `feGaussianBlur
stdDeviation="2"`. CSS therefore uses `drop-shadow(0 4px 2px rgb(0 0 0 / 0.25))`.
The old current-user PNGs with baked shadows were removed to avoid duplication.
This uniform shadow is the user's approved revision to the earlier host variants.

The crown frames retain Figma's x16/y−34 at 48px and x12/y−24 at 36px. Image
position is 0/0 within the frame for both host types. Shadow overflow does not
change layout, and no current-user-specific image offset remains.
