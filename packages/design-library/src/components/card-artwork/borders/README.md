# Border geometry provenance

These are production source assets, extracted from live-text Figma SVG exports
in file `zDMpG9ZFF1ckkd9AcdBgKr`. The white face and outer stroke are retained.
Inner border cubic curves are copied unchanged. Straight segments covered by
Figma's corner rectangles are removed, producing two open paths with butt ends.
No covering rectangles, masks, text, or closed decorative rectangles remain.

| Files | Figma source |
| --- | --- |
| deck-lg-single / double | 78:4261; double gap width matches 78:4349 |
| deck-sm-single / double | 78:4272; double gap width matches 78:4360 |
| deck-sm-zero | 78:4096 |
| your-card-lg-single / double | 66:13265 |
| your-card-sm-single / double | 74:4067 |

For double digits the top-left cover region extends to the right and the rotated
bottom-right region extends to the left. Gap widths are 30/25 times the matching
single-digit width. This is directly verified for deck variants; numbered
YourCard double-digit assets follow the same documented derivation because only
5 is supplied there. Source comments identify the exported node in each SVG.

To regenerate, export the corresponding Figma nodes using `format: SVG` and
`svgOutlineText: false`, retain the original face/outer-border path, and cut the
inner stroke only at the cover-region boundaries. Do not trace screenshots or
replace original curves with approximate rounded rectangles. Keep intrinsic
export dimensions and the associated origin offsets from `geometry.ts`.
