# Images

`cover.webp` is the catalogue title image: 482 × 680, lossy WebP, in the style of the other cube
rails titles here (Preußische Ostbahn, South African Railroads, Ride the Rails, Wabash Cannonball):
a cream title band with "SNCF / France & Germany" in Alegreya Bold and a muted line in Libre
Baskerville under it, a navy rule, and below it the map. It holds no supplied or publisher art.

The map is the table's own, re-rendered from the table with `scripts/render-cover.mjs`: the script
opens the harness's "Last turn" scenario, hides the zoom controls, and photographs the middle of the
map at four times its size. Run it again whenever the drawn map changes. The two fonts are Prairie
Railroads' files; this table bundles neither.

To redraw it, start the harness on the Playwright specs' port (`pnpm dev --port 4269` in this
package), then run, from the repository root:

    node games/sncf-ui/scripts/render-cover.mjs
