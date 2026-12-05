# Southern Pacific UI interaction visual contract

Seats in examples are Dana, Rhys, Ann, Tovah and Imre.

## Table layout

- **No rules in the UI.** The game is hosted under a permission that bars providing its rules. No rules dialog, ? button, rule tooltip, "how to play" line, formula or explanation of a figure appears anywhere, not even as a `title` or `aria-label`. Only prompts and short labels appear ("Build or buy track", "Choose a ringed link", "Bid $7", "Pass", "Skip", "Done"). Every figure is shown as a figure ("Income $23", "$3", "kept $12"), never with how it was reached.
- **No art.** Every visual is drawn in code: flat shapes, SVG and CSS, in the platform's type and a system condensed stack. There is no board picture, scan, icon artwork, company mark or cover art beyond a cover drawn as plain SVG shapes.
- **Look.** Flat and quiet on a cool grey table: white panels with an ink edge and rounded corners; a slate prompt band, or the railroad's colour while a railroad is in play; buttons solid white with an ink edge (filled in the railroad's colour when the choice is a railroad); no CSS filter, mask or gradient, and no opacity on a group or anything board-sized.
- **Regions.** The table uses `DefaultTableLayout`: a sidebar with the history controls and the Players / History / Chat tabs, and a game column. Wherever the sidebar sits beside the game column (40rem and wider) the column holds, top to bottom:
    1. the turn header: "Your turn", "[Name]'s turn", "History" or "Game over" in spaced capitals at its left; Undo, underlined, at its right;
    2. the action box, the column's full width: one band and one row of choices, one height at every step, so the map below it never moves (it never vanishes as the state changes): 128 px from 64rem, the height of the tallest row at 1024 px (dividends paying five holders, on two lines), and 182 px from 40rem to 64rem, the height of that row at 640 px (on three lines). Where the column is too narrow for a step's row, the row wraps inside that height, its lines kept together in the middle, rather than cut a control off;
    3. the map's frame, taking all the height left, with a 260 px column beside it holding the status block and the six railroad cards stacked in Railroad Order (the column scrolls if the window is short). From 40rem to 64rem that column would squeeze the map, so the one-line status block and the railroad cards, in a grid of as many columns as fit, sit under the map instead; the map keeps at least 360 px of height and the game column scrolls.

    On a phone the game column holds the history controls strip, a compact turn header, the action box (a long row wraps to a second line), the map (540 px), and a one-line status block; the railroads' pane, a swipe to the end, holds the railroad cards under a "Railroads" heading. The panes peek in 5 vw and one swipe turns one page.

- **Status block.** The round ("Initial auctions", "Round 2", "Round 2 · Bull Market", "Round 5 · final"); then "Cubes 7 of 15 · Shares 15 of 30" (the most cubes any railroad has placed, and the shares players hold); then a strip of the six railroads in order with the one operating (or in its initial auction) ringed in ink and those already done this round dimmed; then each seat's chip in seat order with its cash under it, the seat to act ringed in ink, and the Bull Market card drawn by its holder's chip. On a phone it is one line: the two progress lines and the chips with cash.
- **Railroad cards.** One card per railroad: a band in its colour with its initials, its full name (cut short with an ellipsis; left out in the phone's pane) and "President" with the President's chip, or "No President" before its auction; a line "Treasury $n · Income $n · Cubes left n"; and a line of circles, one per share: the President's share first, ringed in ink, then the President's other shares and the other holders' in seat order, then a dotted ring per unsold share, and "All sold" when none is left. The share line has one accessible name ("Shares: Tovah 2, Dana 1, 2 left"). The railroad operating or on the block has a dark edge; a card the player may pick (a Bull Market offer) a gold edge.

- **Action box.** The band names the step and, at its right, a short aside of figures; the row holds the choices, from the left, the "do nothing" choice last in its row and right after the others. It shows exactly one of: the acting seat's controls, the waiting view, the history step in History View, or the end of the game.
    - **Initial auction** (band in the railroad's colour): "MKT · President's share", aside "Opened by Ann". The bidder gets a stepper from the smallest bid to their cash, "Bid $n", then Pass when they may pass (not for the opener's first bid).
    - **Bull Market offer** (slate band): "Bull Market · offer a share", aside "Rhys holds the card"; one button per railroad with an unsold share, in its colour, "SP 4 unsold", then Pass.
    - **Bull Market auction** (slate band): "Bull Market · SLSF share", aside "Offered by Rhys · once around", with the same bidding controls.
- **Waiting view.** For a seat that is not acting, the band shows the step under way exactly as the acting seat sees it, and the row reads "Waiting for [Name]" beside that seat's chip. In a sale the seat waited on is the President whose answer is awaited.
- **Seat chips.** A circle in the seat's colour with its initial; its accessible name is the player's name.
- **Map.** Drawn in code from the game's map data (its cities, links and home cities, at the positions the data gives), inside a plain clipped frame with 8 px corners and no line round it:
    - the board's own ground fills the frame: the land is painted as far as the frame can show (`groundReach`, at the smallest zoom the map can take, past the map's edges), and the Gulf over it is a flat water colour with a roughened shore line and two fine water lines a little out to sea. So at the fit, zoomed in and in full screen the frame shows only ground, never what lies behind it. There are no state lines, rivers or terrain;
    - a free link is a thin grey line with a white box at its middle; an owned link a thick line in its railroad's colour with its cube in the box;
    - a city nobody reaches is a small white circle; a city a railroad reaches is a dark disc with its value now ("$3", "$2" or "$1"), so the value changes as railroads arrive; a home city has a ring in its railroad's colour;
    - every city's name always shows, in the condensed face, haloed in the land's colour, at the spot round the city that clears every other name and city and touches the fewest link boxes (`mapLabels.ts`);
    - zoom and full screen sit over the map, at its top left on a desktop and its lower left on a phone;
    - full screen is a modal layer over the whole page, so the turn header (with Undo) and the action box come into it, over the map, at every width; the ground fills the whole full-screen view, edge to edge, with nothing of the page showing through; the zoom and full screen controls then sit at the map's lower left. Every step's controls work there as in the column.

## Palette

Every colour the table draws for no player is a `--sp-*` token declared once in `src/app.css`, scoped to the title's root; components name tokens, never a raw colour, and `src/lib/palette.spec.ts` holds this.

- **Table and panels.** Table `#e7ebee`; panels `#ffffff`; ink `#1f2a36`, muted `#5d6873`; lines `#c9d0d6`, hairlines `#e3e7ea`; the prompt band `#2c3a48` with `#f4f6f8` text; an inactive control `#eef0f2` edged `#c3c9ce`.
- **Selectable.** Gold `#a87d00` (fill `#fff4cf`) marks only what may be chosen; it is used for nothing else.
- **Railroads.** SP purple `#5b3f8f`, T&P black `#262626`, MP navy `#1f2d5a`, MKT green `#1d7f6e`, SLSF red `#c8232b`, GH&H orange `#e8681c`. Band text is white on five and dark (`#1b1b1b`) on the GH&H. The SP and the MP are the closest pair (about 27 apart); the T&P band always names "T&P".
- **Seats.** Pink `#cc3385`, grey drawn sky `#3fa7e0`, yellow drawn lemon `#f2d634`, brown `#8a5a2b`, white drawn lime `#a6d13a`; initials white on pink and brown, dark on the others. With a viewer's preferred colour switched on, a seat still takes one of these five; the site's colour-blind palette is not used.
- **Map.** Land `#ece6d6`, water `#c9dde8`, water lines `#a9c2cc`, shore `#7d8f8c`; free links `#9aa3ab`; boxes `#ffffff` edged `#7b858e`; cubes edged `#00000080`; cities `#ffffff` edged `#1f2a36`; value discs `#2b2f36` with white figures; names `#1f2a36`; the dim layer `#2a27224d`; ring tags `#1f2a36` with white figures, a ring's inner hairline `#1f2a36b3`; the link under sale outlined `#1f2a36` over a halo `#1f2a3659`.
- **Non-player marks.** Every declared colour but the text inks (`--sp-ink`, `--sp-muted`, `--sp-on-*`) is at least ΔE 30 (CIE76) from every seat colour, and the seats at least that far from each other, under any viewer's preferred colour. Every band, disc, tag, seat initial and label has at least 4.5:1 contrast on its fill.

## Visual intents

Each intent belongs to exactly one machine state and one player, the one who acts in it. Other viewers see the step in the waiting view, with no controls.

1. **Bid in an auction** (an initial auction, an Offer Stock auction, a Bull Market auction). The bidder to act gets the stepper, Bid and, when allowed, Pass. Nothing on the map is interactive.
2. **Offer a Bull Market share.** The offerer gets one button per railroad with an unsold share, and Pass.
3. **Build the free first link** (just after a railroad's initial auction). The band, in the railroad's colour, reads "MKT · Build the free first link", aside "Tovah is President"; the row reads "Choose a ringed link". Each free link out of its home city is ringed and tagged "Free"; a press builds it.

4. **Offer stock** (the first step of an operation, the band in the railroad's colour). "T&P · Offer stock", aside "Treasury $18 · 3 unsold"; the row holds "Offer a share" (left out when the railroad has no unsold share) and Skip. Offering opens the auction under the same band; a new President simply becomes the seat to act.
5. **Build or buy track.** "T&P · Build or buy track", aside "Treasury $16 · Build 2 left · Buy 3 left"; the row reads "Choose a ringed link" (while any ring shows) and Done. Every link the railroad may build now is ringed "$5", every link it may buy "Buy"; a press on a "$5" ring builds it at once.
6. **Pay dividends.** "MKT · Pay dividends", aside "Income $23 · Treasury $9 + $23"; the row holds a "Per share" stepper from $0 to the most the treasury and income can pay (it starts there), what each holder would get (their chip and the amount, in seat order), "kept $n", then "Pay $n a share" and Skip. On a phone the row wraps to a second line.
7. **Offer to buy a link** (building track, a "Buy" ring pressed). The pressed ring stays ringed and its link is outlined in ink; the band reads "T&P · Offer for Sherman–Dallas" with the same aside, and the row holds a price stepper from $0 to the treasury (starting at $5, or the treasury if less) and "Offer $n". When one player presides over both railroads the button reads "Buy for $n" and the sale is made at once. Pressing the ring again, or Undo, takes the ring back; pressing a "$5" ring still builds.
8. **Answer an offer** (the President whose answer the sale awaits, out of turn). The band is in the buyer's colour. The seller reads "MP offers $4 for Beaumont–Lake Charles", aside "Your answer for SP", with Accept $4, a stepper (starting a dollar from the price), Counter $n (only a new price), and Decline last. After a counter the buyer reads "SP counters at $9 · Beaumont–Lake Charles", aside the buyer's treasury and builds and buys left, with Accept $9, the stepper, Counter $n and Withdraw last. Before the seller answers, the buyer's way back is Undo; no panel offers another reversal. Every other seat sees the band with the aside "Rhys answers for SP" and "Waiting for Rhys". The link is outlined in ink for every seat, not gold, since it is no one's pick.

## Picks and the zoom

- **Rings.** A link the acting railroad may take now wears a gold ring round its box with an ink hairline inside it, and a dark tag above: "Free", "$5", or "Buy" (a buy keeps its owner's cube). Only links that pass every check ring; a link that fails one is not ringed, and no reason is shown. The ring's hit area (larger than the ring, so a finger can take it) is a button named by the link and its tag ("Beaumont–Houston $5"), taking a tap, Enter or Space; keyboard focus draws an ink edge. Rings are the only things on the map that take a press.
- **The dim.** While rings show, one flat translucent layer lies over the land, never the sea; the ringed links, their boxes and the cities they join are drawn again over it, keeping their colours.
- **The zoom.** On a step's first rings the map fits their box with a margin: on a desktop frame at most 1.5 times (a box about 18 px), and only where that draws them at least 1.1 times as large as at rest; on a phone (resting at a cover fit) at whatever scale shows every ring, at most 1.4 times. After a build the map fits again only if a ring has left the view. A manual pan or zoom stops the following until the next step. When the step ends, the map returns to the view from before the first zoom. Nothing animates.

## Coexistence and precedence

Only one intent is live at a time, because each belongs to one machine state, with one exception: while a Buy ring is staged (intent 7) the building rings stay live, so a "$5" ring still builds and another "Buy" ring replaces the staged one. Undo pops the staged ring before it undoes any action.

## Shared visual state

- **History View.** No controls and no staged choices: `canAct` is false, and the action box shows the step on screen.
- **Called or finished game.** No step is left, even in a hotseat game: no controls.
- **Save in flight.** While the session is busy with an action, `canAct` is false: the step's band and row stay on show, but every button and stepper is disabled. Undo of a staged choice stays live: popping a stage is local and never waits on a save.

- **Staged buy.** Owned by the session as a staged selection holding the pressed Buy ring's link, registered with the session's local selections. Read by the band (the offer's title), the row (the price) and the map (the ink outline). Cleared when a new game state is presented and by Undo, and dropped as invalid when that link is no longer a Buy ring. Popping it is local, so it never waits on a save.
- **Sale link.** Derived by the session (`saleLinkId`): the link under offer while a sale awaits an answer, else the staged buy's. Read by the map's ink outline, for every seat.
- **Rings.** Derived by the session (`linkTargets`) from the state and the acting seat; empty for every other seat, in History View and while a save is in flight. Read by the map (rings, the dim, the zoom). The zoom's step (`pickStep`) lasts through a save in flight, so a save does not end the step.

## Render ownership

The map is one SVG. Bottom to top: the water, its water lines (one clip of the water) and the shore, all clipped to the frame's reach; every link's line; every box and cube; every city's ring, disc and name; then, while rings show, the dim layer; the halo of a link under sale; the ringed links and the sale's link, their boxes and the cities they join drawn again; the sale link's ink outline; the rings and their tags; and last the rings' hit areas, the only part of the map that takes a pointer.

## Verification scenarios

The figures are examples, not fixtures. The session's views and every send are specified in `src/lib/model/session.spec.ts`; the palette in `src/lib/palette.spec.ts`; the stepper and share helpers in `src/lib/utils/*.spec.ts`.

1. **Initial auction.** A new four-seat game. Expected: the band "SP · President's share", aside "Opened by Dana"; Dana's stepper from $0; no Pass for her opening bid. Automated (session spec).
2. **Waiting view.** Any seat not on the clock. Expected: the same band, and "Waiting for [Name]" with that seat's chip; no controls. Automated for the band (session spec); manual in the harness for the row.
3. **Save in flight.** A save held open. Expected: the band and row stay, no target and no control acts until it lands. Automated (session spec).
4. **Preferred colours.** A viewer's preferred colour switched on. Expected: every seat colour still at least ΔE 30 from every non-player mark and from each other. Automated (palette spec).
5. **No rules text.** Manual: read every band, aside, label and accessible name in each step; none explains a rule or shows a formula.
6. **Free first link.** The SP's initial auction won. Expected: every free link out of Beaumont ringed "Free", everything else dimmed, the map zoomed to them; a press builds that link. Automated for the rings and the send (session spec), the names and the zoom (`mapLabels.spec.ts`, `pickFocus.spec.ts`); manual in the harness for the drawing.
7. **City values.** The MKT and the MP both reach McAlester. Expected: McAlester's disc reads "$2", a city reached by one railroad "$3", a city nobody reaches a white circle. Automated (session spec).
8. **The zoom returns.** The step ends. Expected: the map back at the view from before the first zoom; a manual pan during the step keeps the map where the player left it. Automated for the rule (`pickFocus.spec.ts`); manual in the harness.
9. **Railroad cards.** The MKT with Ann as President and shares held by Ann (two), Dana and Tovah. Expected: Ann's ringed circle first, Ann's second, then Dana's and Tovah's, one dotted ring, and the figures; the operating railroad's card edged dark; the strip ringing the MKT with the SP, T&P and MP dimmed. Automated (session spec, `shares.spec.ts`); manual in the harness for the drawing.
10. **Operating steps.** The SP's President in Offer Stock, then building, then paying dividends. Expected: the bands and asides above; Offer a share and Skip, then rings and Done, then the stepper bounded at the most a share may be paid, the payouts and "kept", Pay and Skip; each press sends one action. Automated for the views, bounds and sends (session spec, `shares.spec.ts`); manual in the harness for the rows.
11. **A sale through the panel.** The rulebook's Build/Buy position: the MKT builds, presses the McAlester–Paris "Buy" ring and offers $7; the MP's President counters at $9; the MKT accepts. Expected: the bands above at each step; the MP's income $8 to $5 and the MKT's $11 to $14; the MKT's builds and buys left each 2. Automated (session spec); manual in the harness with the same steps on the harness game.
12. **Withdraw only after a counter.** An offer awaiting the seller. Expected: no Withdraw for anyone; the buyer's Undo takes the offer back. After a counter the buyer has Withdraw and no Decline. Automated (session spec).
