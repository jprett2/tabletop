# Images

`cover.webp` is the catalogue title image, and the title's only image file: 482 × 680, lossy
WebP, in the style of the other cube rails titles here (Preußische Ostbahn, South African
Railroads, Ride the Rails, Wabash Cannonball): a cream title band with "Iberian / Railways" in a
large bold serif and "Spain and Portugal · 1850s" under it, a thin dark rule, and below it the
board. It holds no supplied or publisher art and no company mark. The board is the table's own:
`scripts/render-cover.mjs` opens the harness's "Game end" scenario, switches to the atlas look and
photographs the middle of Spain, from Madrid and Toledo east to Valencia, Castellón and the sea, at
three times its size. The serif is the table's own sea-name stack (Georgia), so the script reads
nothing outside this package. `cover.spec.ts` checks the size, the format, that the definition
gives it to the catalogue and that it is the only image.

To redraw it, start the harness (`pnpm dev` in this package), then run, from the repository root:

    node games/iberian-railways-ui/scripts/render-cover.mjs
