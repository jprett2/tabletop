# Southern Pacific UI interaction visual contract

Seats in examples are Dana, Rhys, Ann, Tovah and Imre.

## Table layout

- **No rules in the UI.** The game is hosted under a permission that bars providing its rules. No rules dialog, ? button, rule tooltip, "how to play" line, formula or explanation of a figure appears anywhere, not even as a `title` or `aria-label`. Only prompts and short labels appear ("Build or buy track", "Choose a ringed link", "Bid $7", "Pass", "Skip", "Done"). Every figure is shown as a figure ("Income $23", "$3", "kept $12"), never with how it was reached.
- **No art.** Every visual is drawn in code: flat shapes, SVG and CSS, in the platform's type and a system condensed stack. There is no board picture, scan, icon artwork, company mark or cover art beyond a cover drawn as plain SVG shapes.
- **Look.** Flat and quiet on a cool grey table: white panels with an ink edge and rounded corners; a slate prompt band, or the railroad's colour while a railroad is in play; buttons solid white with an ink edge (filled in the railroad's colour when the choice is a railroad); no CSS filter, mask or gradient, and no opacity on a group or anything board-sized.
- **Regions.** The table uses `DefaultTableLayout`: a sidebar with the history controls and the Players / History / Chat tabs, and a game column. Wherever the sidebar sits beside the game column (640 px and wider) the column holds, top to bottom:
    1. the turn header: "Your turn", "[Name]'s turn", "History" or "Game over" in spaced capitals at its left; Undo, underlined, at its right;
    2. the action box, the column's full width: one band and one row of choices, the same height at every step (it never grows or vanishes as the state changes);
    3. the map's frame, taking all the height left.

    On a phone the game column holds the history controls strip, a compact turn header, the action box (a long row wraps to a second line), and the map; a pane a swipe to the end holds the railroads.

- **Action box.** The band names the step and, at its right, a short aside of figures; the row holds the choices, from the left, the "do nothing" choice last in its row and right after the others. It shows exactly one of: the acting seat's controls, the waiting view, the history step in History View, or the end of the game.
    - **Initial auction** (band in the railroad's colour): "MKT · President's share", aside "Opened by Ann". The bidder gets a stepper from the smallest bid to their cash, "Bid $n", then Pass when they may pass (not for the opener's first bid).
    - **Bull Market offer** (slate band): "Bull Market · offer a share", aside "Rhys holds the card"; one button per railroad with an unsold share, in its colour, "SP 4 unsold", then Pass.
    - **Bull Market auction** (slate band): "Bull Market · SLSF share", aside "Offered by Rhys · once around", with the same bidding controls.
- **Waiting view.** For a seat that is not acting, the band shows the step under way exactly as the acting seat sees it, and the row reads "Waiting for [Name]" beside that seat's chip. In a sale the seat waited on is the President whose answer is awaited.
- **Seat chips.** A circle in the seat's colour with its initial; its accessible name is the player's name.

## Palette

Every colour the table draws for no player is a `--sp-*` token declared once in `src/app.css`, scoped to the title's root; components name tokens, never a raw colour, and `src/lib/palette.spec.ts` holds this.

- **Table and panels.** Table `#e7ebee`; panels `#ffffff`; ink `#1f2a36`, muted `#5d6873`; lines `#c9d0d6`, hairlines `#e3e7ea`; the prompt band `#2c3a48` with `#f4f6f8` text; an inactive control `#eef0f2` edged `#c3c9ce`.
- **Selectable.** Gold `#a87d00` (fill `#fff4cf`) marks only what may be chosen; it is used for nothing else.
- **Railroads.** SP purple `#5b3f8f`, T&P black `#262626`, MP navy `#1f2d5a`, MKT green `#1d7f6e`, SLSF red `#c8232b`, GH&H orange `#e8681c`. Band text is white on five and dark (`#1b1b1b`) on the GH&H. The SP and the MP are the closest pair (about 27 apart); the T&P band always names "T&P".
- **Seats.** Pink `#cc3385`, grey drawn sky `#3fa7e0`, yellow drawn lemon `#f2d634`, brown `#8a5a2b`, white drawn lime `#a6d13a`; initials white on pink and brown, dark on the others. With a viewer's preferred colour switched on, a seat still takes one of these five; the site's colour-blind palette is not used.
- **Non-player marks.** Every declared colour but the text inks (`--sp-ink`, `--sp-muted`, `--sp-on-*`) is at least ΔE 30 (CIE76) from every seat colour, and the seats at least that far from each other, under any viewer's preferred colour. Every band, disc, tag, seat initial and label has at least 4.5:1 contrast on its fill.

## Visual intents

Each intent belongs to exactly one machine state and one player, the one who acts in it. Other viewers see the step in the waiting view, with no controls.

1. **Bid in an auction** (an initial auction, an Offer Stock auction, a Bull Market auction). The bidder to act gets the stepper, Bid and, when allowed, Pass. Nothing on the map is interactive.
2. **Offer a Bull Market share.** The offerer gets one button per railroad with an unsold share, and Pass.

## Coexistence and precedence

Only one intent is live at a time, because each belongs to one machine state.

## Shared visual state

- **History View.** No controls and no staged choices: `canAct` is false, and the action box shows the step on screen.
- **Called or finished game.** No step is left, even in a hotseat game: no controls.
- **Save in flight.** While the session is busy with an action, `canAct` is false: the step's band and row stay on show, but every button and stepper is disabled. Undo of a staged choice stays live: popping a stage is local and never waits on a save.

## Verification scenarios

The figures are examples, not fixtures. The session's views and every send are specified in `src/lib/model/session.spec.ts`; the palette in `src/lib/palette.spec.ts`; the stepper and share helpers in `src/lib/utils/*.spec.ts`.

1. **Initial auction.** A new four-seat game. Expected: the band "SP · President's share", aside "Opened by Dana"; Dana's stepper from $0; no Pass for her opening bid. Automated (session spec).
2. **Waiting view.** Any seat not on the clock. Expected: the same band, and "Waiting for [Name]" with that seat's chip; no controls. Automated for the band (session spec); manual in the harness for the row.
3. **Save in flight.** A save held open. Expected: the band and row stay, no target and no control acts until it lands. Automated (session spec).
4. **Preferred colours.** A viewer's preferred colour switched on. Expected: every seat colour still at least ΔE 30 from every non-player mark and from each other. Automated (palette spec).
5. **No rules text.** Manual: read every band, aside, label and accessible name in each step; none explains a rule or shows a formula.
