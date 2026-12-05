# Gulf, Mobile & Ohio UI interaction visual contract

Seats in examples are Dana, Rhys, Ann, Tovah and Imre.

## Table layout

- **No rules in the UI.** The game is hosted under a permission that bars providing its rules. No rules dialog, ? button, rule tooltip, "how to play" line, scoring formula or explanation of a figure appears anywhere, not even as a `title` or `aria-label`. Only prompts and short labels appear ("Choose an action", "Charter auction · Central", "West Point · Build: $8 left"). Every figure is shown as a figure: a ring's tag reads "$3", the build band "+2 VP", never how either was reached.
- **No art.** Every visual is drawn in code: flat shapes, SVG and CSS. There is no board picture, scan, card art, logo or icon artwork, and no publisher art or company mark. The share certificates are drawn in SVG; a certificate carries no founding year.
- **Look.** Flat and quiet on a pale grey table (`--gmo-table`): white panels with hairline edges and rounded corners, the action box framed in ink, the prompt band slate. No CSS filter, mask or gradient, and no opacity on a group or anything board-sized. Type is the platform's interface face; the map's names, tags and figures use a system condensed stack (`--gmo-font-map`) until the title's own condensed face is added.
- **Palette.** Every colour is a `--gmo-*` token in `src/app.css`, scoped to the title root `[data-game-ui="gulf-mobile-ohio"]`. Like a printed board the table keeps one look in the site's light and dark themes. Gold (`--gmo-gold`) marks what the player may choose and nothing else, so the yellow railroad colour is drawn lemon. Seats are drawn by engine colour: orange, grey as teal, pink, brown, white as lime; each seat stays at least ΔE 30 from every colour the table draws for no player, and every fill its text sits on reads at 4.5:1 or more (`palette.spec.ts`). With a viewer's preferred colour switched on the seats still keep ΔE 30 from those colours and from one another, and the colour-blind palette draws them the same (`palette.spec.ts`: "keeps the seats apart with a viewer’s preferred colour switched on", "draws the seats the same with the colour-blind palette asked for").
- **Regions.** `DefaultTableLayout`: a sidebar with the platform's Players / History / Chat tabs, and a game column holding, top to bottom, the turn header, the action box at full width, and the map's frame taking the height left. On a phone (below 40rem) the column scrolls: the action box, then the map's frame at a fixed 572 px; the sidebar peeks 5 vw beside the game column, and one swipe turns one column (the platform's paged columns). Which layout shows is decided by the window's size only.
- **Turn header.** Its left end reads "Your turn", "Waiting for Rhys", "History" or "Game over", in spaced capitals. Its right end holds Undo, the only reversal control, shown only when the player has something to undo this turn: an action pressed but not yet sent, a colour or home chosen, or a cube placed. It is hidden while choosing an action, during an auction, while waiting and at the end, and disabled while a move is saving. The title never overrides the session's `undo()`.
- **Action area.** One band with the prompt, then at most one row of choices. Exactly one of: the history band, the end band, the action panel for the player acting, or the waiting view. The band is slate for a plain prompt and the railroad's colour while a chartered railroad is in play. Choice buttons are solid; a choice the player may pick has a gold edge; a choice the turn may not take is greyed with no reason given.
    - Choosing an action: "Choose an action", then "Charter a railroad", "Auction a common share", "Presidential expansion" and "Pass", Pass last. When the map forces the game's first action, the band reads "Choose an action" with the one button "Charter South Carolina" (the forced railroad's name) inside the band, and no row.
    - The railroad, once an action is pressed: the band names the action ("Charter a railroad", "Auction a common share", "Presidential expansion"), then one gold-edged button per railroad it may take, by abbreviation, filled in the railroad's colour once it has one. Undo steps back to the action choice.
    - An auction: "Charter auction · Central" or "Common share auction · Georgia", the band in the railroad's colour for a Common share. Then the bid stepper with "Bid $15" and "Drop out", left-aligned, and a round token per seat in bidding order: the seat's circle with its initial and its bid, "–" before it bids, the name beside it on desktop only. The seat to bid wears a gold ring; a seat that dropped out turns grey. On desktop a drawn certificate leads the row, tilted about 2°: "Charter" with an ink border for a Charter share, "One Share" with a border in the railroad's colour for a Common share.
    - Choosing a colour: "West Point · Choose a colour", then a button per tied colour filled in it, "Green · 17 left".
    - Choosing a home city: the band in the new colour, "West Point · Choose a home city", then a gold-edged button per open city and, greyed, each start city that is blocked, with no reason given. The open cities are ringed on the map as well, with no tag, and either press chooses.
    - Building: the band in the railroad's colour, "West Point · Build: $8 left", with the victory points the build has scored so far at its right ("+2 VP") once there are any. The row reads "Choose a ringed hex" while the map has rings, and holds "Finish build" once the build may finish. With nothing left to place, or under $3, the row holds only "Finish build"; a build never ends by itself.
- **Map.** The map the game plays, drawn from its board: flat-topped hexes in staggered columns, each a flat fill by kind with a pale edge: rural cream with a faint square, a city pale green, a city where no railroad starts light grey, a mountain dark grey. Every city's name is always shown at its foot in the condensed face, squeezed to fit. A city where railroads start carries a pill per railroad not yet chartered on its top edge, by abbreviation: white once available, grey before; a pill goes once its railroad is chartered. The city scoring two victory points has a white "2" disc. The ground (`--gmo-ground`) is the frame's own fill, so it runs past the board to the frame's edges. At rest a desktop frame shows the whole map; a phone shows the board's centre at least 37 px a hex, and the map pans. Zoom and full screen sit at the frame's top left (its foot on a phone).
- **Cubes.** A railroad's cube is a square in its colour with an ink edge, one per railroad in a hex. A rural hex holds one, centred. A city lays its cubes out in rows clear of its name, its pills and its "2" disc, never overlapping, smaller only as more railroads arrive (`hexLayout.spec.ts`). Hovering a hex with cubes, or a long press on it, shows a tag above it with each railroad's abbreviation in its colour; the long press never picks, and the tag hides while the map shows picks and when a press or a drag starts.
- **Picks.** A hex the player may choose wears a gold ring with an ink hairline inside it; a build pick carries a pale gold "$3" tag, a home city none. Every other hex lies under one flat translucent ink layer, a single path of their outlines. The whole ringed hex takes the press; nothing else on the map does. The map zooms to the step's first picks (at most 64 px a hex, at least 37 px on a phone), keeps later picks in view, stops following after a pan or zoom by hand, and returns to where it was when the step ends.
- **Waiting view.** For everyone but the player acting: the band "Rhys to act", then "Waiting". The map is as usual.
- **End band.** Once the game is over: the band reads "Tovah wins" or "Tovah and Imre share the win", with "Game over after turn 31" at its right.

## Visual intents

- **Choose an action.** Trigger: the turn player's action choice. The four action buttons; those on offer are pressable. Nothing on the map is.
- **The forced first action.** Trigger: the game's first action on a map that forces it. The one in-band button.
- **Choose a railroad.** Trigger: Charter a railroad, Auction a common share or Presidential expansion pressed. The railroad buttons only; Undo steps back.
- **Bid.** Trigger: the seat to bid in an auction. The stepper, Bid and Drop out.
- **Choose a colour.** Trigger: a charter's colour is tied. The colour buttons only.
- **Choose a home city.** Trigger: a charter's home city is open in more than one city. The city buttons and the ringed cities on the map, either.
- **Choose a ringed hex.** Trigger: the builder's build with a legal placement. The rings are the only presses on the map; every other hex is dimmed. Finish build beside them once offered.
- **Finish the build.** Trigger: the build may finish and nothing else is offered. The one button; the map has no rings.
- **Wait.** Trigger: any seat not acting. No control is offered.
- **Saving.** Trigger: a move in flight. Every control is disabled and Undo greyed; the rings and the dim go; the panel does not flip to the waiting view.

## Coexistence and precedence

- History View wins over every other intent: the action area shows the history band and no control is offered.
- Saving coexists with the acting intent it came from: the same panel stays, every control disabled.
- At most one acting intent is reachable at a time: the machine state, the seat on the clock and the staged action select it.
- Choose a home city and Choose a ringed hex never overlap: a build opens only once the home is set.
- Finish build coexists with Choose a ringed hex in a build that may finish.

## Shared visual state

- **`canAct`** (session): the viewer's step, outside History View, with no result or call, and no save in flight. Producer: the session. Consumers: every control and every board pick.
- **`actingPlayerId`** (session): the seat on the clock (the bidder in an auction, the builder in a build), else the turn's player. Consumers: the turn header and the waiting view. Follows the displayed state.
- **`stagedAction`** (session): the action pressed on the way to its railroad, a staged manual selection. Producer: the action buttons. Consumers: the action panel and, through `pickableRailroadIds`, the railroad buttons. Cleared by Undo, by any new state and outside the action choice.
- **`pickableRailroadIds`** (session): the railroads the player may press now, the forced one included. Consumers: the action panel's railroad buttons, and the railroad cards once drawn.
- **`auctionView`** (session): the share up for auction, its seats in bidding order with their bids and who is out, the seat to bid, the least bid and the bidder's cash. Consumers: the auction panel.
- **`colourChoices`, `homeChoices`** (session): the tied colours with their cubes left; the start cities, each open or blocked. Consumers: the action panel and, for the open cities, the map's rings.
- **`buildView`** (session): the build's railroad, its money left and the victory points it has scored. Consumers: the build band.
- **`pickStep` and `picks`** (session): the map step (a build or a home city) and its hexes with their tags. Consumers: the pick layer, the dim, and the zoom that follows the picks. Empty while a save is in flight, so the zoom moves nothing then.

## Render ownership

- The action box and its band are owned by the action area; the panels inside never draw their own frame.
- The board is one SVG drawn at the size it is shown (`renderAtViewScale`). The dim is one path under the rings; the rings and their hit hexes are the top layer, with the railroad tag of a hovered hex above them taking no press.

## Verification scenarios

- The board's cubes: one centred in a rural hex; a city's laid out in rows inside the hex, never overlapping, clear of the name, the pills and the "2" disc, for every count the board can hold (automated: `hexLayout.spec.ts`).
- The action choice offers the four actions with only those on offer pressable; pressing one stages it and offers its railroads; Undo steps back; Pass and a railroad send their actions (automated: `session.spec.ts`).
- The forced first action is the one in-band button (automated: `session.spec.ts`).
- Undo shows only with something to undo this turn (automated: `session.spec.ts`).
- A save held open: the controls stay, disabled, and a second press sends nothing (automated: `session.spec.ts`).
- The auction's seats in bidding order with their bids, the seat to bid and the seats out; the stepper starts at the least bid within the bidder's cash (automated: `session.spec.ts`).
- The colour step offers the tied colours with their cubes left; the home step the start cities, open or blocked, and rings the open ones (automated: `session.spec.ts`).
- The rings match the engine's legal placements, each tagged "$3"; the build band shows the money left and the victory points so far; Finish build follows the engine (automated: `session.spec.ts`).
- The zoom fits a step's first picks, keeps later ones in view, stops after a manual move and returns at the step's end (automated: `pickFocus.spec.ts`).
- The palette: seats ΔE 30 from everything drawn for no player, with a viewer’s preferred colour on as well, the colour-blind palette leaving them as they are, lemon yellow apart from gold, and every word on its fill at 4.5:1 (automated: `palette.spec.ts`).
- The harness's scenarios (`src/scenarios`, written by `testing/scenarios.build.ts` from seeded scripted seats on the large test board): the forced first action, an action choice, a Charter and a Common share auction, a colour and a home choice, a charter build, a build left with Finish build alone, and a finished game. Each opens in the harness on its band, with no rules text and no sideways scroll, at 1280 and at 390 (automated: `tests/scenarios.spec.ts`).
- The floor: at 1280 the map's frame keeps 520 px on an action choice and the auction box 110 px at most with its certificate; at 390 the picks are at least 37 px a hex and the certificate is left out (automated: `tests/floor.spec.ts`).
- The first turn played by the buttons and the map: the forced charter, its auction, the home cube placed on a ring and taken back with Undo; an action staged and stepped back (automated: `tests/play.spec.ts`, desktop and phone; `pnpm run test` runs the Playwright specs after the unit tests).
- Screenshots at 1280 and 390 px of the action choice, a railroad choice, an auction, a colour choice, a home choice and a build (manual).
