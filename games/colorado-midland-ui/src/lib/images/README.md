# Images

`cover.webp` is the catalog title image: 482 × 680, lossy WebP, in the style of the other cube
rails titles here (Preußische Ostbahn, South African Railroads, Ride the Rails, Wabash
Cannonball): a cream title band with "Colorado / Midland" in Alegreya Bold and "Six railroads into
the Rockies" in Libre Baskerville under it, a navy rule, and below it the board. It holds no
supplied or publisher art and no company mark. The board is the table's own:
`scripts/render-cover.mjs` opens the harness's "Game end sixty vp" scenario and photographs the
north-east of the map, from Georgetown, Leadville and Aspen east to Denver, Colorado Springs and
Pueblo, at twice its size. The two fonts are Prairie Railroads' files; this table bundles neither.
`cover.spec.ts` checks the size, the format and that the definition gives it to the catalogue.

To redraw it, start the harness on the Playwright specs' port (`pnpm dev --port 4267` in this
package), then run, from the repository root:

    node games/colorado-midland-ui/scripts/render-cover.mjs
