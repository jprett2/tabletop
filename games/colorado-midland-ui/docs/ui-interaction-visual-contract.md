# Colorado Midland UI interaction visual contract

Seats in examples are Dana, Rhys, Ann, Tovah and Imre.

## Table layout

- **No rules in the UI.** The game is hosted under a permission that bars providing its rules. No rules dialog, ? button, rule tooltip, "how to play" line, scoring formula or explanation of a figure appears anywhere, not even as a `title` or `aria-label`. Only prompts and short labels appear ("Choose the first railroad", "Place a claim · position 7", "Choose an action", "Build track: 3 points left"). Every figure is shown as a figure, never with how it was reached.
- **No art.** Every visual is drawn in code: flat shapes, SVG and CSS. There is no board picture, scan, card art, logo or icon artwork.
- **Look.** Flat and quiet on a pale grey table (`--cm-table`): white panels with hairline edges and rounded corners, the action box framed in ink, the prompt band slate. No CSS filter, mask or gradient, and no opacity on a group or anything board-sized. Type is the platform's interface face (`--cm-font-ui`); the map's names and figures use a system condensed face (`--cm-font-map`).
- **Palette.** Every colour is a `--cm-*` token in `src/app.css`, scoped to the title root. Gold (`--cm-gold`) marks what the player may choose and nothing else. Seats are drawn by engine colour: orange, grey as teal, pink, black as charcoal, white as lime; each seat stays at least ΔE 30 from every colour the table draws for no player (`palette.spec.ts`).
- **Regions.** `DefaultTableLayout`: a sidebar with the history controls and the Players / History / Chat tabs, and a game column. Wherever the sidebar sits beside the game column (40rem and wider) the column holds, top to bottom: the turn header, the action box at full width, then the map's frame with a 250 px column beside it holding the status block. On a phone the column stacks and scrolls: the action box, the map's frame at a fixed 430 px, then the status line.
- **Turn header.** Its left end reads "Your turn", "[Name]'s turn", "History" or "End of game", in spaced capitals. Its right end holds Undo, the only reversal control, which shows only when there is something to undo in the player's own turn (a choice staged, or in a Build the Build itself, a cube placed or a takeover answered). It is hidden while choosing an action, in setup, on others' turns and at the end, and disabled while a move is saving. The title never overrides the session's `undo()`.
- **Action area.** One band with the prompt, then at most one row of choices. Exactly one of: the history band, the action panel for the player acting, or the waiting view. Choice buttons are solid; a choice the player may pick has a gold edge.
    - Choosing the first railroad: "Choose the first railroad", then six buttons filled in the colour groups' colours, each with its name.
    - Placing a claim, in setup or a refill: "Place a claim · position n", then one gold-edged button per district the player holds, highest value first, each with the district's value badge, its name and the count ("Silverton 2").
- **Waiting view.** For everyone but the player acting: one band saying who the table waits for and on what ("Rhys is choosing an action", "Ann is placing a claim · position 7", "Rhys is building track: 3 points left").
- **Status block.** The progress line ("Setup", then "Round n · <nearest end condition>", then "Round n · last round"), the turn order as seat chips (a circle in the seat's colour with the initial, the player's name as its accessible name) led by the Locomotive, the seat to act ringed in ink, and "5 claims set aside · n discarded". On a phone it is one line: the progress line, then the chips, each with the seat's VP under it.

## Visual intents

- **Choose the first railroad.** Trigger: the First Player in setup. The six colour buttons are pressable; nothing else on the table is.
- **Place a claim.** Trigger: the seat placing in setup or a refill. The district buttons are pressable; the position being filled is named in the band.
- **Wait.** Trigger: any seat not acting. No control is offered.
- **Saving.** Trigger: a move in flight. Every control is disabled and Undo greyed; the panel does not flip to the waiting view.

## Coexistence and precedence

- History View wins over every other intent: the action area shows the history band and no control is offered.
- Saving coexists with the acting intent it came from: the same panel stays, every control disabled.
- At most one acting intent is reachable at a time: the machine state and the open turn select it.

## Shared visual state

- **`canAct`** (session): the viewer's step, outside History View, with no result or call, and no save in flight. Producer: the session. Consumers: every control and every board pick. Cleared while a save is in flight and in History View.
- **`actingPlayerId`** (session): the seat whose turn is open, or who is on the clock. Consumers: the turn header, the status block's ring, the waiting view. Follows the displayed state in Live and History View.

## Render ownership

- The action box and its band are owned by the action area; the panels inside never draw their own frame.

## Verification scenarios

- A hotseat game started in the harness: Dana chooses Blue, each seat places a claim in turn until the Mine Track is full, and Dana is to choose an action (automated: `session.spec.ts`, "takes a hotseat game through setup to the first action, …").
- A save held open: the controls stay, disabled, and a second press sends nothing (automated: `session.spec.ts`, "sends nothing more until the save lands").
- Screenshots at 1280 and 390 px of setup (manual).
