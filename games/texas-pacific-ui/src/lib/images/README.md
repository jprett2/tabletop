# Images

`cover.webp` is the catalog title image: 482 × 680, lossy WebP, in the style of the other cube
rails titles here (Preußische Ostbahn, South African Railroads, Ride the Rails, Wabash
Cannonball): a cream title band with "Texas & / Pacific" in Alegreya Bold and "Five railroads
across Texas" in Libre Baskerville under it, a navy rule, and below it the board. It holds no
supplied or publisher art and no company mark. The board is the table's own:
`scripts/render-cover.mjs` opens the harness's "Game end" scenario and photographs the east of
the map, from Bowie and McAlester past Dallas, Texarkana and Shreveport down to Galveston, New
Orleans and the Gulf, at twice its size. The two fonts are Prairie Railroads' files; this table
bundles neither. `cover.spec.ts` checks the size, the format, that the definition gives it to the
catalogue, and that it is the only image here.

To redraw it, start the harness on the title's harness port (`pnpm dev --port 4278` in this
package), then run, from the repository root:

    node games/texas-pacific-ui/scripts/render-cover.mjs
