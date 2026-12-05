# Balkan Railways UI interaction visual contract

Seats in examples are Dana, Rhys, Ann, Tovah and Imre.

## Table layout

- **No rules in the UI.** The game is hosted under a permission that bars providing its rules. No rules dialog, ? button, rule tooltip, "how to play" line, cost, interest or income table, formula or explanation of a figure appears anywhere, not even as a `title` or `aria-label`. Only prompts and short labels appear (the wording list below). Every figure is shown as a figure, never with how it was reached.
- **No art.** Every visual is drawn in code: flat shapes, SVG and CSS. There is no board picture, scan, card art, logo or icon artwork, and no publisher art or company mark.
- **No AI player.** No bot seat and no "add bot" control anywhere.
- **Look.** Flat and quiet on a pale grey table (`--br-table`): white panels with hairline edges and rounded corners, the action box framed in ink, the prompt band dark slate. No CSS filter, mask or gradient, and no opacity on a group or anything board-sized. Type is the platform's interface face (`--br-font-ui`); the map's names and figures use a condensed system stack (`--br-font-map`).
- **Palette.** Every colour is a `--br-*` token in `src/app.css`, scoped to the title root, `[data-game-ui="balkan-railways"]`: seats, hex kinds, both grounds and the interface. Like a printed board the table keeps one look in the site's light and dark themes. Gold (`--br-gold`, `#a87d00`) marks what the player may choose and nothing else. Seats are drawn by engine colour: orange `#f07a1a`, green `#2b7f35`, pink `#e2479d`, brown `#7a4622`, and grey drawn teal `#14a3a0`, because red, yellow, blue, purple, black and white are the board's own kind colours and grey sits too near inner Istanbul. Each seat stays at least ΔE 30 from every colour the table draws for no player, in both looks, and with any preferred colour a viewer may choose. Every text reads at least 4.5:1 on its fill; greyed buttons are exempt.
- **Regions.** `DefaultTableLayout`: the platform sidebar on the left (history controls, then the Players, History and Chat tabs) and a game column. The game column holds, top to bottom: the turn header, the action box at the column's full width (one band and one row, about 92 px), and the map's frame taking the height left. On a phone (under 40rem) the column stacks and scrolls with no sideways scroll: the action box, then the map's frame at a fixed 520 px. On a phone the sidebar peeks 5 vw beside the game column and one swipe turns one column (the platform's paged columns). Which layout shows is decided by the window's size only, never by the state.
- **Turn header.** Its left end reads "YOUR TURN" for the acting player, "[Name]'s turn" otherwise, "History" in History View and "GAME OVER" once the game has a result, in spaced capitals. Its right end holds "UNDO", the only reversal control. Undo shows only when the player has something of their own turn to take back: staged cubes (an Approach cube among them), Orient Express picks, and the pay-off step. It is hidden when choosing an action, on others' turns and at the end, and disabled while a move is saving. The title never overrides the session's `undo()`.

## Action area

One dark band with the prompt and, at its right, the figures; then at most one row of solid buttons starting at the left, the do-nothing button last but right after the others. Exactly one of: the history band, the end panel, the action panel for the player acting, or the waiting view.

- **Choose an action.** "Choose an action", figures "Cash $10 · Income $13 · 4 loans"; buttons "Start", "Expand", "Merge", "Purchase". The box holding the player's locomotive is greyed; nothing says why.
- **Build** (after Start, Expand or Merge). With nothing staged: "Start · choose a ringed hex", figures "Cash $14 · Build limit 8", and "Build nothing". Once cubes are staged: "Expand · 2 of 7 cubes · $7" (cubes staged of the build limit, and the running total), figures "Cash $6 · loans +1" when the total passes cash, and "Income +$7" when the staged cubes reach new cities. The row: "Build 2: $7" first, the hint "Choose a ringed hex", then "Build nothing". A lone Approach cube reads "Start · 1 cube · $0" with "Build 1: $0".
- **A staged set that cannot be built.** "Build" is greyed with a short label beside it, mapped from the engine's refusal: "Needs two cities" (a Start reaching fewer than two cities), "Needs a city" (an Expand reaching no new city), "Joins nothing" (a Merge joining fewer than two railways). Labels only, never why.
- **Merge with fewer than two railways.** Choosing Merge stays allowed (the locomotive moves). The map shows no rings, the band reads "Merge · Needs two railways", and the row holds only "Build nothing".
- **Purchase.** "Purchase a Business Interest", figures "Cash $10", hint "Choose a gold card or ringed hex", then "Purchase nothing". The buyable cards' cities are ringed on the map with the card's value. Under 40rem the buyable cards also appear as compact gold buttons in the row ("Ljubljana $4"), chosen by width, never by state.
- **Pay off.** "Pay off a loan?", figures "Income +$32 · interest −$3 · cash $72 · 3 loans"; buttons "Pay off a loan: $6", "Not now".
- **Orient Express route.** "Pick the Orient Express route", figures "From Trieste · 3 railways picked"; picks as numbered tokens ("1 Dana") and the hint "Choose a gold railway". Once a pick reaches an Approach: "Orient Express route · 5 railways", figures "Rhys: 1 loan forgiven"; "Confirm route" first, then each owner's gain ("Rhys +$10").
- **Waiting view.** For everyone but the player acting: one band naming the seat to act and the step's label ("Rhys · Choose an action", "Ann · Expand", "Tovah · Pay off a loan?").
- **End panel.** Once the game is over: "Dana wins" (or "Dana and Imre share the win") with "Game over".
- **Saving.** While a move saves, every button and every lit map target is disabled; the panel does not flip to the waiting view.
- Own controls are at least 34 px tall on phones; the platform's zoom, tabs and history controls are left as the platform draws them. Long names are cut with an ellipsis and keep the full name as their accessible name.

## Wording

- Header: "YOUR TURN", "GAME OVER", "UNDO".
- Band prompts: "Choose an action", "Start · choose a ringed hex", "Expand · 2 of 7 cubes · $7", "Start · 1 cube · $0", "Merge · Needs two railways", "Pick the Orient Express route", "Orient Express route · 5 railways", "Purchase a Business Interest", "Pay off a loan?", "Dana wins" / "Dana and Imre share the win".
- Band figures: "Cash $10 · Income $13 · 4 loans", "Cash $6 · loans +1", "Cash $14 · Build limit 8", "Income +$7", "From Trieste · 3 railways picked", "Rhys: 1 loan forgiven", "Income +$32 · interest −$3 · cash $72 · 3 loans", "Game over".
- Buttons: "Start", "Expand", "Merge", "Purchase", "Build 2: $7", "Build 1: $0", "Build nothing", "Confirm route", "Ljubljana $4", "Purchase nothing", "Pay off a loan: $6", "Not now".
- Reason labels: "Needs two cities", "Needs a city", "Needs two railways", "Joins nothing".
- Hints: "Choose a ringed hex", "Choose a gold railway", "Choose a gold card or ringed hex".
- Tokens: "1 Dana", "Rhys +$10".
- Panels: "Actions", "Build limit", "Orient Express", "Awards", "Business Interests", "Cubes left".
- Board: the place names; marks H, a peak, T, C, M, ★, A; "Istanbul"; in the atlas "Adriatic Sea", "Black Sea", "Aegean Sea"; controls "Classic" / "Atlas" with accessible names "Board look: classic" / "Board look: atlas", beside the platform's zoom and full-screen buttons.

## Map

- **One surface.** The board is one SVG drawn at the size it is shown, from the logic package's map module: pointy-top hexes in printed rows (`hex.<row>-<dcol>`), a hex radius of 30 map units. Every layer is a group of that one SVG; the hexes are the only press targets.
- **Classic look (the default).** A plain ground (`--br-ground`) filling the frame, and each hex a flat fill by kind with a pale edge: plain, hills, mountain, Trieste black, Town yellow, Minor City purple, Major City red, Major Capital blue, Approach white, and inner Istanbul grey under a fine hatch (closed), "Istanbul" on it. A small mark gives the kind too: H for hills, a peak for mountains, and a white disc with T (Town), C (Minor City), M (Major City), ★ (Major Capital) or A (Approach). The hatch is one group under one clip path.
- **Atlas look.** The same hex layer over a drawn sea, a coastline from seeded noise with three fine water lines, the land beyond the board (Italy, Austria, Hungary, Moldova, Anatolia) and the sea names "Adriatic Sea", "Black Sea" and "Aegean Sea", set horizontally where they touch no hex, coast, margin panel or control bar. The coast is static data written once by a script in the package (`scripts/generate-coast.mjs` writing `src/lib/data/coast.ts`, about 59 KB, 13 KB gzipped); only the real shore is stroked, never an outline's edge out past the frame. The ground is painted only as far as the frame can reach at the smallest zoom, and fills the frame at every zoom. The hexes and marks never wait on the ground.
- **Board look.** A preference of the player's own (`boardLook`, classic by default), switched by one button on the map's control bar after zoom and full screen (top left on a desktop, bottom left on a phone): a small hex icon and the word "Classic" or "Atlas". It changes nothing in the game, so a save in flight does not hold it. Both looks are drawn by the same layer.
- **Names.** Every urban hex shows its name at the hex's foot in the condensed stack, one line or two (five long names break where the board breaks them), with a halo in the hex's own fill so railway links pass under it. Each line is drawn at the width the layout gives it, whatever face the device falls back on. Showing every name all the time departs from the platform's practice of a name until the first cube: the Business Interests, History and the Orient Express route all name cities, so players must find them at a glance. Cubes sit above the name in every hex, so a name stays readable however full its hex is: in a city a cube's foot clears the name's capitals, and in Trieste the fourth and fifth cubes go in a second row above the first, never over the name.
- **Cubes.** A cube is a square 13 units across in the colour the viewer sees for its owner (a preferred colour first), never resolving a player through colour. Cubes take slots by the hex's capacity in arrival order: one centred, two side by side; Trieste, which holds any number (one a player), sets three in a row and, with four or five, two above three. Every cube lies inside its hex and clear of the name.
- **Railway links.** A thin line in the owner's colour, on a darker casing, joins a player's cubes in neighbouring hexes, under the names, so each railway reads as one piece.
- **Rings.** While the player builds or purchases, every hex they may choose wears a gold ring with an ink hairline inside it and a small ink tag at its top right with what that choice adds ("$5", "$6", "$4") or, when purchasing, the card's value. Every other hex lies under one flat translucent layer, a single path of their outlines, never opacity on a group. A Start rings the cities a new railway may begin in, tagged with the first cube's cost, and the free Approaches ("$0"); pressing an Approach stages that cube alone, and the rings clear. An Approach is never ringed in an Expand or a Merge. A ringed city's name is drawn again over its ring, so the ring never cuts it. Staged cubes carry an ink outline. Pressing a ring stages its cube; pressing the last staged cube again unstages it; Undo always does.
- **View.** A desktop frame shows the whole board at rest and never zooms by itself: at 1280 × 900 the frame is about 920 × 630 and a hex about 41 px across, at 1440 × 900 about 1080 × 630 and 44 px. A phone's frame rests with the board's full height filling it at no less than 37 px a hex, centred on the player's railways or the picks, and pans sideways; it follows later picks, and a pan or zoom by hand stops it following until the next turn. Full screen keeps the turn header and the action box above the map.

## Margin panel

A small panel drawn on the board surface in the Adriatic corner (the board's south-west, where there are no hexes), so it pans and zooms with the map and covers no hex at any zoom: "Actions" over four boxes, Start, Expand, Merge and Purchase, each holding the locomotives of the players whose last action it was (a drawn locomotive in the seat's colour with an ink outline, named "Dana's locomotive"); a player who is out has none there. "Build limit" with boxes 3 to 8, the current one filled. Once the Orient Express is claimed, an "Orient Express" row with the claimer's chip sits between them, the panel growing upward, so its foot never moves. Labels only. The panel is drawn on the board at every width.

## Shared visual state

- **`canAct`** (session): the viewer's step, outside History View, with no result or call, and no save in flight. Consumers: every control and every map pick.
- **`actingPlayerId`** (session): the seat whose turn is open. Consumers: the turn header and the waiting view.
- **Staged cubes** (session, a staged manual selection of up to eight cubes): the hexes pressed towards a build, local until "Build". Producer: the map's rings. Consumers: the cubes drawn with an outline, the rings that follow, and the band. Cleared by Undo (one cube at a time), by any new state and outside a build.
- **Route picks** (session, a staged manual selection): the railways picked from Trieste towards an Approach. Consumers: the route picker and its band. Cleared by Undo (one pick at a time), by any new state and outside the route step.
- **Picks** (session): the hexes the player may press now, each with its tag. Consumers: the rings, the dim and the phone's view. Empty while a save is in flight.
- **`boardLook`** (session): the player's own board look. Consumers: the ground and the board look button.

## Render ownership

- The action box and its band are owned by the action area; the panels inside never draw their own frame.
- The board is one SVG drawn at the size it is shown. The dim is one path under the rings; the rings and their hit hexes are the top layer. The margin panel is a group of the same SVG.
- The board look button sits in the map wrapper's toolbar, beside the platform's zoom bar, inside full screen's dialog.

## Departures from the platform's practice

- Names are shown on every urban hex at all times (see Map, Names).
- A phone's map never zooms out past the board's full height, so when picks span the board it pans rather than showing them all at once (see Map, View).
- The four reason labels for a staged set that cannot be built are added to the approved wording.

## Verification scenarios

- A four-seat hotseat game played through the session: Dana and Rhys start railways, Ann purchases, Tovah chooses Merge and builds nothing, and round 2 opens with Dana to act (automated: `session.spec.ts`, "plays the first round …").
- The action choice greys the locomotive's box; the rings match the engine's legal next hexes with each step; a Start's first cube is ringed only in cities and Approaches; an Approach cube clears the rings; the staged build's count, price, loans and income; a re-press takes back the last cube (automated: `session.spec.ts`).
- The four reason labels, each on the staged set that earns it, and Build sending nothing then (automated: `session.spec.ts`, "a staged set that cannot be built"; the words: `utils/wording.spec.ts`).
- The buyable cards and their rings; the pay-off step's figures; the Orient Express picks, the railways that may come next, Undo stepping back one pick, and the whole route confirmed as one action (automated: `session.spec.ts`).
- Undo hidden while choosing, with nothing staged and on another seat's turn; shown with staged cubes (taking back one locally) and at the pay-off step (taking back the build) (automated: `session.spec.ts`, "Undo").
- A save held open: no control or pick is offered and a second press sends nothing; the board look still switches (automated: `session.spec.ts`, "a save in flight", "the board look").
- The palette: every token a plain hex; seats ΔE 30 from every colour drawn for no player in both looks and from one another; every text 4.5:1 on its fill, greyed buttons 3:1; no raw or computed colour in a component; no dark-theme rule; with each platform colour preferred, no seat drawn in a colour the board draws for no player (automated: `palette.spec.ts`).
- At 1280 × 900 on an action choice the map's frame is at least 520 px tall and the action box at most 110 px (automated: `tests/floor.spec.ts`).
- Cube slots: every cube 13 units in every slot, inside its hex, clear of the others and of the kind's mark, and clear of the name in the fullest hex of each kind (Trieste with five, each city kind with two); every name's lines inside its hex (automated: `utils/hexLayout.spec.ts`).
- The margin panel covers no hex, with or without the Orient Express row; the three sea names sit clear of every hex, the land, the shore, the margin panel and the desktop control bar, inside the board; the desktop view fits the whole board; a phone's 520 px frame rests at the board's full height and no less than 37 px a hex, centred on the player's railways or the nearest picks, follows later picks and stops after a move by hand until the next turn; the ground reaches as far as the smallest zoom shows (automated: `utils/mapPlacement.spec.ts`).
- The board look button sits beside the zoom controls, switches classic to atlas and back, the atlas showing the three sea names and the same 235 hexes (automated: `tests/boardLook.spec.ts`, desktop and phone).
- At 390 × 844 the map rests at no less than 37 px a hex, and a Start's picks are at least 37 px with one whole in view (automated: `tests/floor.spec.ts`).
- At 1280 × 900 the margin panel covers no hex in the classic look or the atlas; at the start every seat's locomotive is in the Expand box and the build limit is 3 (automated: `tests/marginPanel.spec.ts`; the locomotives each box holds as play goes: `session.spec.ts`).
- The action box at 1280 and 390: the action choice with the locomotive's box greyed and the first button at the left; a Start ring by ring, "Needs two cities" with Build greyed after one city, "Build 2: $7" with "Cash $0 · loans +2 · Income +$5" after two, Undo taking back a cube, the build, then the pay-off step's figures and "Pay off a loan: $6" / "Not now"; Merge with no railways showing "Merge · Needs two railways", no rings and only "Build nothing"; Purchase with the cities ringed, the hint on a desktop and the cards as gold buttons at least 34 px tall on a phone; every own phone control at least 34 px; no sideways scroll (automated: `tests/actionBox.spec.ts`, desktop and phone).
- In full screen the turn header and the action area sit above the map inside the dialog (manual).
- Screenshots at 1280 and 390 px of the action choice, a build with rings and staged cubes, a Start, an Approach Start, a purchase, the pay-off step, and the atlas (manual).
