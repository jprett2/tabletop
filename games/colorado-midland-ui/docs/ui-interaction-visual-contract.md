# Colorado Midland UI interaction visual contract

Seats in examples are Dana, Rhys, Ann, Tovah and Imre.

## Table layout

- **No rules in the UI.** The game is hosted under a permission that bars providing its rules. No rules dialog, ? button, rule tooltip, "how to play" line, scoring formula or explanation of a figure appears anywhere, not even as a `title` or `aria-label`. Only prompts and short labels appear ("Choose the first railroad", "Place a claim · position 7", "Choose an action", "Build track: 3 points left"). Every figure is shown as a figure, never with how it was reached.
- **No art.** Every visual is drawn in code: flat shapes, SVG and CSS. There is no board picture, scan, card art, logo or icon artwork.
- **Look.** Flat and quiet on a pale grey table (`--cm-table`): white panels with hairline edges and rounded corners, the action box framed in ink, the prompt band slate. No CSS filter, mask or gradient, and no opacity on a group or anything board-sized. Type is the platform's interface face (`--cm-font-ui`); the map's names and figures use a system condensed face (`--cm-font-map`).
- **Palette.** Every colour is a `--cm-*` token in `src/app.css`, scoped to the title root. Gold (`--cm-gold`) marks what the player may choose and nothing else. Seats are drawn by engine colour: orange, grey as teal, pink, black as charcoal, white as lime; each seat stays at least ΔE 30 from every colour the table draws for no player (`palette.spec.ts`).
- **Regions.** `DefaultTableLayout`: a sidebar with the history controls and the Players / History / Chat tabs, and a game column. Wherever the sidebar sits beside the game column (40rem and wider) the column holds, top to bottom: the turn header, the action box at full width, then the map's frame with a 250 px column beside it holding the status block and, under it, the Mine Track, which scrolls inside its panel. A game column narrower than 45rem puts the status block and the Mine Track under the map, side by side. On a phone the column stacks and scrolls: the action box, the map's frame at a fixed 430 px, the status line, then the Mine Track.
- **Turn header.** Its left end reads "Your turn", "[Name]'s turn", "History" or "End of game", in spaced capitals. Its right end holds Undo, the only reversal control, which shows only when there is something to undo in the player's own turn (a choice staged, or in a Build the Build itself, a cube placed or a takeover answered). It is hidden while choosing an action, in setup, on others' turns and at the end, and disabled while a move is saving. The title never overrides the session's `undo()`.
- **Action area.** One band with the prompt, then at most one row of choices. Exactly one of: the history band, the action panel for the player acting, or the waiting view. Choice buttons are solid; a choice the player may pick has a gold edge.
    - Choosing the first railroad: "Choose the first railroad", then six buttons filled in the colour groups' colours, each with its name.
    - Placing a claim, in setup or a refill: "Place a claim · position n", then one gold-edged button per district the player holds, highest value first, each with the district's value badge, its name with the name of the card it places (the district's next card) under it, and the count ("Silverton", "Cyanide Wash" under it, "2").
    - Choosing an action: "Choose an action", then "Build track", "Start a railroad" and "Shut down a mine". One the turn may not take is greyed, with no reason given.
    - Building: "Build track: 3 points left", with the latest Big Bonus of the Build at the band's right in italics ("Big Bonus, Georgetown: Tovah +1"), then "Choose a ringed hex". The cubes are placed on the map. The Build ends by itself at 0 points; there is no Finish button while anything fits.
    - Nothing fits with points left: "Nothing fits: 2 points left", then one button, "Finish build", so the builder can still Undo first.
    - A railroad's last cube: the band in that railroad's colour, "Blue placed its last cube · 3 points left", then a button per unused colour group filled in its colour, "Take over Green", and "No takeover" last.
    - Starting a railroad: "Start a railroad", then a gold-edged button per unused colour group filled in its colour; once one is chosen, "Start Red" and "Choose a ringed city", the cities with room ringed on the map with no cost tag.
    - Shutting a mine down: "Shut down a mine", then a gold-edged button per mine of the player's on the Mine Track (its position, district and claim name); once one is chosen, "Shut down Leadville at 5", then the player's districts as in placing a claim, for the replacement. With empty Holdings the mine goes at once.
- **Map.** The printed board drawn from the map data: flat hexes, axial q to the south-east and r to the south, every hex a flat fill by kind with a pale edge: normal tan, difficult sage, a pass off-white with a small grey peak, a city lavender, a district its own printed colour (Georgetown red, Cripple Creek dark green, Aspen burnt orange, Leadville dark plum, Lake City brown, Silverton yellow-green, Creede orange-red, Crested Butte gold, Ouray light blue, Telluride navy). City and district names always show at the hex's foot in the condensed face, in one or two lines shrunk to fit, in ink or white, whichever reads on the fill; a district's value is a white disc with an ink ring and figure at its top left. Red sides are heavy red lines along the side two hexes share. There are no capacity marks. The ground (`--cm-ground`) is the frame's own fill, so it runs past the board to the frame's edges. At rest a desktop frame shows the whole map; a phone shows the board's centre at least 37 px a hex, and the map pans. Zoom and full screen sit at the frame's top left (its foot on a phone), over the ground.
- **Cubes.** A railroad cube is a square in its colour with an ink edge inside a pale halo, so one of the two stands out on every fill. Up to three sit in a row above a city's or district's name, one or two in a plain hex, one above a pass's peak; one or two are drawn a little bigger than three. Each lies inside its hex clear of the name, the badge and a ring's cost tag (`hexLayout.spec.ts`).
- **Picks.** A hex the player may choose wears a gold ring with an ink hairline outside it and a pale gold cost tag with an ink figure at its top right, "1", "2" or "4", nothing else; every other hex lies under one flat translucent ink layer, a single path of their outlines. The whole hex takes the press; nothing else on the map does. The map zooms to the step's first picks (at most 64 px a hex, at least 37 px on a phone), keeps later picks in view, stops following after a pan or zoom by hand, and returns to where it was when the step ends.
- **Railroad popup.** Choosing a ringed hex that only one railroad may enter places its cube at once. Where several may enter, a popup opens beside the hex, on the side with more of the board: one cube button per railroad, no words, each named for assistive technology by its railroad. Choosing one places that cube; Undo closes the popup without undoing an action.
- **Waiting view.** For everyone but the player acting: one band saying who the table waits for and on what ("Rhys is choosing an action", "Ann is placing a claim · position 7", "Rhys is building track: 3 points left").
- **Status block.** The progress line ("Setup", then "Round n · <nearest end condition>", then "Round n · last round"), the turn order as seat chips (a circle in the seat's colour with the initial, the player's name as its accessible name) led by the Locomotive, the seat to act ringed in ink, and "5 claims set aside · n discarded". On a phone it is one line: the progress line, then the chips, each with the seat's VP under it.
- **Mine Track.** Titled "Mine Track", with "scores now" at the right. One row a position, 1 to 12: the position, the owner's seat chip, the district's name with the claim's name under it, the railroads now at the district as small cubes, the district's value badge, and what the mine would score now ("+3", or "–" for nothing). An empty position reads "empty"; the one being filled is outlined in ink and reads "Rhys places here". While the player picks a mine to shut down, their own mines' names are gold-edged buttons, the same choice as the action row's. On a phone the rows run in two columns, 1 to 6 down the first and 7 to 12 down the second.
- **Round's end.** While mines are replaced the Mine Track's top shows "Replacement order": a box a closed position, in order, with the refilling seat's chip and the position, ticked once placed, the box being filled ringed in ink. Mines that stayed show this round's score in green in place of the score now ("+3", or "–"). Under the rows, "Closed this round" lists each closed mine struck through with its owner, its names and what it scored. The refill itself is the action row's "Place a claim · position n", offering only the refilling seat's own districts.
- **Players.** The Players tab holds one card a seat, in seat order, with a 7 px left edge in the seat's colour (the acting seat's whole edge 2.5 px in it): the name in spaced capitals, the Locomotive on the First Player, "to act" on the acting seat, and "VP n", the true total. Under it the Holdings: each district held as its value badge, its name and the count, in two columns, highest value first. Its foot reads "Holdings n" and "Mines on the track n". The card takes no press.

## Visual intents

- **Choose the first railroad.** Trigger: the First Player in setup. The six colour buttons are pressable; nothing else on the table is.
- **Place a claim.** Trigger: the seat placing in setup or a refill. The district buttons are pressable; the position being filled is named in the band.
- **Choose an action.** Trigger: the turn player in a round. The three action buttons; those on offer are pressable.
- **Start a railroad.** Trigger: Start a railroad chosen. First the colour group buttons, then the ringed cities on the map; Undo steps back one press at a time.
- **Shut down a mine.** Trigger: Shut down a mine chosen. First the player's mines, then the replacement districts; Undo steps back one press at a time.
- **Take over or not.** Trigger: the builder places a railroad's last cube while a colour group is unused. The takeover buttons only; the map has no rings until it is answered.
- **Finish the Build.** Trigger: points are left and no placement fits. The one "Finish build" button; the map has no rings.
- **Choose a ringed hex.** Trigger: the builder's Build with points to spend. The rings are the only presses on the map; every other hex is dimmed.
- **Choose a railroad.** Trigger: a ringed hex several railroads may enter is chosen. The popup's cube buttons are pressable; the rings stay, and choosing another ring moves the popup there.
- **Refill.** Trigger: a closed position's turn in the Replacement Order. The district buttons as in Place a claim, from the refilling seat's Holdings; the Mine Track shows the order and outlines the position.
- **Wait.** Trigger: any seat not acting. No control is offered.
- **Saving.** Trigger: a move in flight. Every control is disabled and Undo greyed; the panel does not flip to the waiting view.

## Coexistence and precedence

- History View wins over every other intent: the action area shows the history band and no control is offered.
- Saving coexists with the acting intent it came from: the same panel stays, every control disabled.
- At most one acting intent is reachable at a time: the machine state and the open turn select it.
- Choose a railroad coexists with Choose a ringed hex: the dim and the rings stay under the popup.
- Saving removes the rings and the dim; the popup's buttons stay, disabled.

## Shared visual state

- **`canAct`** (session): the viewer's step, outside History View, with no result or call, and no save in flight. Producer: the session. Consumers: every control and every board pick. Cleared while a save is in flight and in History View.
- **`actingPlayerId`** (session): the seat whose turn is open, or who is on the clock. Consumers: the turn header, the status block's ring, the waiting view. Follows the displayed state in Live and History View.

- **`stagedAction`, `stagedGroup`, `stagedMine`** (session): the presses made so far towards Start a railroad or Shut down a mine, staged manual selections. Producer: the action panel's buttons. Consumers: the action panel and, for a chosen group, the ringed cities. Cleared by Undo (one press at a time), by any new state and outside the turn's action choice.
- **`popupRing`** (session): the ringed hex whose railroad is being chosen, a staged manual selection. Producer: choosing a ring several railroads may enter. Consumers: the popup and its anchor on the map. Cleared by Undo, by a new state (any action, Undo, history navigation) and outside a Build.
- **`mineRows`, `fillingPosition`** (session): the Mine Track's rows with each mine's claim name, railroads, value and score now, and the position a claim is being placed at. Consumers: the Mine Track and the action band. Follow the displayed state.
- **`replacementBoxes`, `closedThisRound` and each row's `scoredThisRound`** (session): read from the round's closing and scoring actions while mines are replaced; empty during a round. Consumers: the Mine Track.
- **`holdingsOf`, `totalHoldings`, `minesOnTrack`** (session): a seat's districts held with value and count, highest value first, and its totals. Consumers: the player cards.
- **`claimChoices`, `replacementChoices`** (session): the acting seat's Holdings as claim buttons, each with the name of the card it places, the name the placed mine takes. Consumers: the action box's claim buttons in setup, a refill and a shut-down's replacement.
- **`pickStep` and `picks`** (session): the map step and its hexes. Consumers: the pick layer, the dim, and the zoom that follows the picks. Empty while a save is in flight, so the zoom moves nothing then.

## Render ownership

- The action box and its band are owned by the action area; the panels inside never draw their own frame.
- The board is one SVG drawn at the size it is shown (`renderAtViewScale`). The dim is one path under the rings; the rings and their hit hexes are the top layer.
- The railroad popup is HTML in the map wrapper's toolbar, outside the board's CSS zoom and inside full screen's dialog, anchored to a transparent box over the chosen hex that takes no press.

## Verification scenarios

- A hotseat game started in the harness: Dana chooses Blue, each seat places a claim in turn until the Mine Track is full, and Dana is to choose an action (automated: `session.spec.ts`, "takes a hotseat game through setup to the first action, …").
- A save held open: the controls stay, disabled, and a second press sends nothing (automated: `session.spec.ts`, "sends nothing more until the save lands").
- A ring only one railroad may enter places its cube at once; one two may enter opens the popup, sends nothing, Undo closes it with no action undone, and a choice places that railroad's cube (automated: `session.spec.ts`, "choosing a ringed hex").
- The rings match the engine's legal placements and their costs (automated: `session.spec.ts`, "rings each hex a cube may go to …").
- The zoom fits a step's first picks, keeps later ones in view, stops after a manual move and returns at the step's end (automated: `pickFocus.spec.ts`).
- Build track opens a Build with five points; Start a railroad takes a group, then a ringed city, Undo stepping back a press at a time; Shut down a mine takes a mine, then a replacement, or goes at once with empty Holdings (automated: `session.spec.ts`, "the three actions").
- A railroad's last cube offers the unused groups or none; after a decline with nothing fitting, "Finish build" ends the Build; while anything fits it is never offered and the Build ends by itself at 0 points (automated: `session.spec.ts`, "a railroad’s last cube").
- The Big Bonus note names the district entered and the players paid (automated: `session.spec.ts`, "the Big Bonus note").
- At a round's end the Replacement Order follows the round's closing, the box being filled is ringed and ticked once placed, closed mines list what they scored and mines that stayed show this round's score; outside a round's end none of this shows (automated: `session.spec.ts`, "the round’s end").
- A refill offers only the refilling seat's districts, with the counts in its Holdings (automated: `session.spec.ts`, "offers only the refilling player’s own districts …").
- In full screen the turn header and the action area sit above the map inside the dialog (manual).
- Screenshots at 1280 and 390 px of setup, the action choice, a Build with rings and cubes, the start and shut-down steps, and the Mine Track and player cards during a round and at a round's end (manual).
