# SNCF UI interaction visual contract

Seats in examples are Dana, Rhys, Ann, Tovah, Imre and Bea.

## Table layout

- **No rules in the UI.** The game is hosted under a permission that bars providing its rules. No rules dialog, ? button, rule tooltip, "how to play" line, scoring formula or explanation of a figure appears anywhere, not even as a `title` or `aria-label`. Only prompts and short labels appear ("Build, or Sell and buy", "Red · Place track (3 left)", "Pick a ringed hex", "Sold ■ Black · Buy 1 or 2", "Tovah to act"). Every figure is shown as a figure, never with how it was reached.
- **No art.** Every visual is drawn in code: flat shapes, SVG and CSS. There is no board picture, scan, card art, logo or icon artwork.
- **Look.** Flat and quiet on a pale grey table (`--sn-table`): white panels with hairline edges and rounded corners, the action box framed in ink, the prompt band slate. No CSS filter, mask or gradient, and no opacity on a group or anything board-sized. Type is the platform's interface face (`--sn-font-ui`); the map's names and figures use a system condensed face (`--sn-font-map`). No animation.
- **Palette.** Every colour is a `--sn-*` token in `src/app.css`, scoped to the title root. Gold (`--sn-gold`) marks what the player may choose and nothing else. Seats are drawn by engine colour: orange, grey as teal, pink, brown, white as lime and green as mint (a green seat is mint wherever it shows, dealt or a player's preferred colour, so no seat reads as the Green railroad). Every seat stays at least ΔE 30 from every colour the table draws for no player and from every other seat (`palette.spec.ts`).
- **Regions.** `DefaultTableLayout`: a sidebar with the history controls and the Players / History / Chat tabs, and a game column. Wherever the sidebar sits beside the game column (40rem and wider) the column holds, top to bottom: the turn header, the action box at full width, then the map's frame taking the height left with the points track as a strip under it, and a 290 px column beside both holding the status block and, under it, the Railroads panel (the railroads beside the map at every desktop width: the board is limited by height, so the column costs it nothing). A game column narrower than 45rem (the sidebar beside it at about 640 to 1000 px) stacks and scrolls as a phone's does: the map's frame at a fixed 430 px, the points track, then the status block and the Railroads panel at the column's full width. On a phone (below 40rem) the column stacks and scrolls with no sideways scroll of the page or the column: the action box, the map's frame at a fixed 430 px, then the status line; the Railroads panel and the points track (two rows of cells under "Points") are in the pane a swipe to the end; the sidebar and the pane a swipe to the end each peek 5 vw beside the game column, and one swipe turns one column (the platform's paged columns). Which layout shows is decided by the window's size only.
- **Turn header.** Its left end reads "Your turn", "Waiting", "History" or "Game over", in spaced capitals. Its right end holds Undo, the only reversal control, which shows only when there is something to undo in the player's own turn: the railroad picked and the track placed in a build, or a sale awaiting its buy. It is hidden while choosing an action, on others' turns and at the end, and disabled while a move is saving. The title never overrides the session's `undo()`.
- **Action area.** One band with the prompt, then at most one row of choices. Exactly one of: the history band ("History"), the end band ("Game over"), the action panel for the player acting, or the waiting view.
- **Waiting view.** For everyone but the player acting: the band names the seat to act ("Tovah to act") and the row reads "Waiting for Tovah" in muted italics. Another seat's picks are never shown.
- **Status block.** The status line, "Round n · Empty boxes k of 5" (on Germany "Round n · Purple cities k of m"), and "Round n · final" once the game is over; then the turn order from the Locomotive as seat chips (a circle in the seat's colour with the initial, the player's name as its accessible name), the seat to act ringed in ink, each seat's share count under its chip, and "shares" after them. On a phone it is one line: the status line, then the chips with their counts. The round comes from the turn manager, through each action's record and the state, never from counting loaded actions.
- **Map.** Drawn in code from the map the state names, flat or pointy as its data says, so a transcribed board draws with no change (until the boards are transcribed the dev harness and every spec play on the engine's fixture maps; the shipped UI never carries them). Every hex is a flat fill with a hex-edge line: rural hexes cream, the six suburbs a darker cream, Paris slate reading "Paris" in white, and a city a pale tint of its points colour (yellow 1, purple 2, red 3, blue 4; Berlin white, 8) with a round badge in the full colour holding its points at its top left and its name at its foot in the condensed face, in one or two lines (split at a space or hyphen) shrunk to fit. City names always show. Heavy lines are drawn black along the side the two hexes share. The ground (`--sn-ground`) is the frame's own fill, so it runs past the board to the frame's edges. At rest a desktop frame shows the whole map; a phone shows it whole unless that would draw it below a third of its size, and then its centre at least 37 px a hex, and the map pans; picks are always shown at least 37 px a hex. Zoom and full screen sit at the frame's top left (its foot on a phone), over the ground; in full screen the turn header and the action box sit above the map inside the dialog, so every action stays in reach.
- **Cubes.** A railroad cube is a square in its colour with an ink edge inside a pale halo, so one of the two stands out on every fill. A city holds one, at its top right beside the badge and above the name; a rural hex or a suburb holds one or two side by side; Paris holds none. Each lies inside its hex clear of the badge and the name (`hexLayout.spec.ts`).
- **Picks.** While the player builds, each hex the building railroad may enter wears a gold ring with an ink hairline inside it, and keeps its own fill; every other hex lies under one flat translucent ink layer, a single path of their outlines. There is no cost tag. The whole ringed hex takes the press; nothing else on the map does. The map zooms to the build's first picks (at most 64 px a hex, at least 37 px on a phone), keeps later picks in view, stops following after a pan or zoom by hand, and returns to the view measured before the first zoom when the build ends.
- **Railroads panel.** Titled "Railroads", with "Points", "Box" and "Map" over its columns. One row a railroad, in railroad order (Red, Blue, Green, Yellow, Purple, Black): its name on a band in its colour, its points (large), the cubes in its box, and its cubes on the map. An empty box reads "Empty" in red. A railroad the player may build now is a button with a gold edge, the same choice as the action row's Build; the railroad being built has an ink outline. Each row's accessible name says the same in words ("Red: Points 0, Box 29, Map 1"). The figures follow every action, another seat's trade included.
- **Points track.** A strip of numbered cells, 0 to 30 and further once a railroad passes 30, every fifth cell shaded with its number, under the map; each railroad's small cube sits on the cell of its points. Points therefore show twice, as the panel's figure and on the track. On a phone it is two rows of cells in the pane a swipe to the end.

## Visual intents

- **Choose an action.** Trigger: the turn player in Choosing an action. The action panel's choices.
- **Pick a ringed hex.** Trigger: the player's build with track to place. The rings are the only presses on the map; every other hex is dimmed.
- **Wait.** Trigger: any seat not acting. No control is offered.
- **Saving.** Trigger: a move in flight. Every control is disabled and Undo greyed; the panel does not flip to the waiting view.

## Coexistence and precedence

- History View wins over every other intent: the action area shows the history band and no control is offered.
- Saving coexists with the acting intent it came from: the same panel stays, every control disabled.
- Saving removes the rings and the dim, so the zoom moves nothing then.
- At most one acting intent is reachable at a time: the machine state and the open turn select it.

## Shared visual state

- **`canAct`** (session): the viewer's step, outside History View, with no result or call, and no save in flight. Producer: the session. Consumers: every control and every board pick. Cleared while a save is in flight and in History View.
- **`choosingAction`, `building`, `buying`** (session): the player's own step, kept through a save in flight. Consumers: the action area.
- **`actingPlayerId`** (session): the seat whose turn is open. Consumers: the status block's ring and the waiting view (`waitingFor`, the seat's name).
- **`buildChoices`, `sellChoices`, `legalHexes`, `buyChoices`, `canEndBuild`** (session): what the player may do now, from the engine's offered actions and its rules on public counts and the player's own holdings; empty while a save is in flight or on another seat's turn.
- **`myShares`, `myScore`, `stockLimit`** (session): the player's own holdings by railroad, what they score now, and the stock limit. Read only from the player's own shares, which their projected view holds; another seat's holdings are never read.
- **`shareCountOf`** (session): any seat's share count, from the stored public count.
- **`statusLine`** (session): the status block's line.
- **`undoShown`** (session): Undo's visibility. Consumer: the turn header.
- **`board`, `layout`** (session): the map the state names and how it is drawn. Consumers: the map's layers and the zoom.
- **`railroadRows`** (session): a row a railroad with its points, box and cubes on the map, whether the player may build it now and whether it is being built. Consumers: the Railroads panel (a gold row's press goes through `chooseBuild`) and the points track's accessible name. Nothing is gold while a save is in flight.
- **`pointsCells`** (session): the points track's cells and the railroads on each. Consumer: the points track.
- **`legalHexes`** (session): the hexes the building railroad may enter now. Consumers: the pick layer, the dim, and the zoom that follows the picks. Empty while a save is in flight.

## Render ownership

- The action box and its band are owned by the action area; the panels inside never draw their own frame.
- The board is one SVG drawn at the size it is shown (`renderAtViewScale`). The dim is one path under the rings; the rings and their hit hexes are the top layer. No filter, mask, gradient or pattern, and no opacity on a group.

## Verification scenarios

- A hotseat game on the fixture map plays through the session: a build, then a sale and a buy, seat by seat (automated: `session.spec.ts`, "plays a hotseat game through the session").
- Each seat, on its own projected view, is offered the choices the whole state offers it and holds no other seat's shares; a seat not acting is offered nothing and sees who it waits for (automated: `session.spec.ts`, "offers each seat, on its own projected view, …" and "offers a seat that is not acting nothing …").
- A seat's own shares and score now show; every seat's share count comes from the stored count (automated: `session.spec.ts`, "shows a seat its own shares …").
- Every held colour is offered to sell, one whose sale leaves no buy greyed; the buy row greys the colour sold and an empty box and offers "2" only where the box holds two (automated: `session.spec.ts`).
- Undo shows only within the player's own turn (automated: `session.spec.ts`, "shows Undo only within the player’s own turn …").
- A save held open: nothing is offered and a second press sends nothing (automated: `session.spec.ts`, "sends nothing more and offers nothing while a save is in flight").
- The status line reads the round from the turn manager (automated: `session.spec.ts`, "reads the round from the turn manager …").
- A green seat, dealt or preferred, is drawn mint (automated: `session.spec.ts`, "draws a green seat mint …"); seat colours and every text fill hold their ΔE and contrast floors (automated: `palette.spec.ts`).
- The board draws flat and pointy maps alike, neighbours one hex apart and every hex inside the board, and an untranscribed map with no hex as an empty board (automated: `boardLayout.spec.ts`).
- Cubes, badges and names sit inside their hex and apart (automated: `hexLayout.spec.ts`).
- The zoom fits a build's first picks, keeps later ones in view, stops after a manual move and returns at the build's end; a phone's picks are at least 37 px a hex (automated: `pickFocus.spec.ts`).
- The fixture France draws every hex, Paris and its suburbs, each city with badge and name, the heavy line and each railroad's cube; while building, the rings are the only presses on the map, every other hex dimmed, with no filter, mask, gradient or animation; a ring pressed places a track; on a phone each ring is at least 37 px a hex and whole in view when scrolled to (automated: `tests/board.spec.ts`).
- The Railroads panel lists every railroad's points, box and cubes on the map, the buildable ones gold and the one being built in ink; its figures follow every action on a waiting seat's own view, another seat's trade included; the points track runs 0 to 30 and further past 30 (automated: `railroads.spec.ts`, and in the browser `tests/railroads.spec.ts`, which also finds both in the pane a swipe to the end on a phone).
