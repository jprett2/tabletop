# Texas & Pacific UI interaction visual contract

Seats in examples are Dana, Rhys, Ann and Tovah.

## Table layout

- **No rules in the UI.** The game is hosted under a permission that bars providing its rules. No rules dialog, ? button, rule tooltip, "how to play" line, formula or explanation of a figure appears anywhere, not even as a `title` or `aria-label`. Only prompts and short labels appear ("Pick an action", "Choose a lit hex", "Bid $9", "Pass", "End track", "Take no ranch"). Every figure is shown as a figure ("Income $9", "Treasury $32", "Go West · $4 a share", a pick's "$4"), never with how it was reached.
- **No art.** Every visual is drawn in code: flat shapes, SVG and CSS. There is no board picture, scan, icon artwork, logo or company mark. The share certificates and the Ranch marker are SVG drawn in code.
- **Look.** Plain and quiet: a light grey table (`--tp-table`), white panels and cards with rounded corners, dark slate bands for plain prompts and a railroad's colour while that railroad is in play. No CSS filter, mask or gradient on anything board-sized, and no opacity on a group.
- **Type.** The platform's interface face for every word of the interface. The map's figures and names (city names, start cities, Dallas's tab, cost tags, the name tag) are set in Roboto Condensed Bold, the title's own Latin WOFF2 (about 26 KB, its OFL text beside it) loaded through the platform's `CustomFont` as "TP Roboto Condensed" (`--tp-font-figures`), in its one weight, 700. A name is measured in the face's own advances: a city's name is set at 12.5, or 11.5 when long or on two lines, and smaller only where a line would run past the city's cream centre (Albuquerque, Sweetwater, Shreveport); the name tag is as wide as its name plus 18. The Gulf's name and the certificate use a system serif.
- **Cover.** The catalogue's title image is a 482 × 680 WebP in the house style of the cube rails covers: a cream band with "Texas & / Pacific" in a large dark serif and "Five railroads across Texas" under it, a thin navy rule, and below it a crop of the table's own drawn map from the finished "Game end" game, rendered by `scripts/render-cover.mjs` (`src/lib/images/README.md`).
- **Regions.** The table uses `DefaultTableLayout`:
    - a sidebar with the history controls and the Players / History / Chat tabs;
    - a game column with the turn header, the action box and the map's frame, and, below 1600 px, the railroad cards in a row under the map;
    - from 1600 px wide (breakpoints in rem: 40rem and 100rem), and on a phone, an end column: the railroads' own pane.

    Wherever the sidebar sits beside the game column (40rem and wider), the column holds, top to bottom: the turn header, the action box (full width, one band and one row), the map's frame taking the height left, and below 1600 px the five railroad cards in a row. The turn header's left end reads "Your turn", "[Name]'s turn", "History" or "Game over"; its right end holds Undo, the only reversal control.

- **Tracks panels.** Two small panels over the map frame's corners, which are empty while the whole map rests in the frame; while the view is zoomed to the picks a panel may lie over hexes:
    - bottom left, "Decisions": Stock, Ranch and Track, each a row of boxes, one per place from Start to End, the marker's box dark and the last box lettered E;
    - top right: the progress line ("Round 3 of 8 · 2 of 4 railroads sold out", "Round 8 of 8 · last round", "Game over after round 5"), the round track 1 to 8 (the round dark, past rounds grey) and "Ranches on the map n" with the Ranch marker drawn small.

    On a phone they make one Tracks block at the top of the right pane, under a "Tracks" heading. Below about 744 px the bottom-left panel hides, and below about 640 px the top-right one (their figures stay in the cards and the pane).

- **Action box.** One band and one row, always shown: a plain prompt's band is dark slate; a railroad in play gives the band its colour. A band too long for one line wraps: a part that does not fit moves to the next line whole (the figure at its right keeps to the right), and only a title too long for a line of its own breaks. The row's controls start at the left; a "do nothing" button ("Take no ranch", "Build nothing", "End track", "Pass") is last in its row and sits right after the others.
- **Map.** A flat-top hex map built from the board data, 17 columns with odd columns half a hex lower, on the ground round it, inside a plain clipped frame with 8 px corners (no frame line or ring), 8 px in from the column's sides (6 px on a phone):
    - the ground: land in one flat sand colour, and the Gulf of Mexico off the south-east hexes, its coast a noisy line that touches no hex, with three fine water lines and "Gulf of Mexico" lettered horizontally in open water; no state borders and no rivers. It is drawn as far as the frame can show, takes no pointer and is never dimmed;
    - plain hexes cream; cities grey with a cream centre and one gold coin per printed dollar; ranch hexes sage with one coin and a drawn Ranch marker (a small hexagon with a steer's head) while their marker is on the map: the marker clears when taken, the sage and coin stay; the three West hexes grey-brown, and Albuquerque and El Paso are cities on the same grey-brown;
    - start cities a rim in their railroad's colour round a tint of it, the railroad's short name over the city's name, always shown; Dallas an ordinary two-coin city with a thin black rim and a small black "T&P" tab;
    - names follow the platform's city-name rule: a city's name prints in its hex until the first cube arrives; after that a tag with a pointer and a gold edge shows it on hover, keyboard focus (Enter or Space toggles it) or a long press (450 ms, which never picks), hidden while picks are lit; a press anywhere else puts it away;
    - railroad cubes are squares in the railroad's colour: up to three in a row, four as two and two, five as three and two;
    - the hexes built in this Track Decision are outlined in ink.

    Wherever the sidebar sits beside the game column the whole map rests in the frame (at least 520 px tall, the column scrolling when it must); a phone rests at a cover fit: the map's height fills the frame and it pans sideways. Zoom and full screen sit at the frame's top left (bottom left on a phone).

- **Railroad cards.** One card per railroad, in the order GHH, KATY, MP, SP, T&P:
    - a band in the railroad's colour with its short name and "Treasury $n";
    - "Income $n · Dividend $n · Track ▪ n" (the dividend a share now, a dash with none sold; Track the track left to build, by a cube in the railroad's colour);
    - one circle per certificate: the holder's seat chip for each held (their initial; the accessible name the whole line, "Certificates: Rhys 2, Ann 1, 3 left"), a dashed ring per unsold one, then "All sold" when none is left.

    The T&P reads "Not open" on a grey band edged in black, its income and track muted, until it opens. A railroad gone West has its band hatched in its colour reading "Gone West" in place of Treasury, and no Track figure; Income, Dividend and the circles stay. A card the player may pick has a solid gold edge and a press on it chooses it as its button in the row does; the railroad acting (building, staged for Stock, or on the block in an auction) a dark outline. An unsold certificate is a dashed ring drawn in SVG. Below 1400 px the Income line wraps.

- **Auctions.** Every player sees the auction in the action box:
    - a band in the railroad's colour: its short name, then in small capitals the kind and "One share" ("GHH · Initial auction · One share", "Stock · One share", "T&P opens · Opening auction · One share"), with "high $8 Rhys" or "minimum $2" at its right;
    - round seat tokens in bidding order from the opener: the seat's chip with its initial, then the bid, "passed" greyed, or "?" in a gold ring for the seat to bid (the name on desktop as the chip's accessible name);
    - for the bidder: −, the amount, +, "Bid $n" and "Pass", straight after the tokens, starting at the smallest bid and stopping at their cash;
    - on desktop only (and not on a game column narrower than 48rem), the drawn share certificate in the row's left slot, tilted 2°: a lathe border in the railroad's colour, the company's name on an arc, a 4-4-0 vignette, "One Share" and the founding year (GH&H 1853, MKT 1870, MP 1872, SP 1865, T&P 1871). It is decorative and hidden from assistive technology. No prices or rules appear on it.

- **Players tab.** One white card per seat in turn order (from the viewer's own seat on a hosted table), its left edge in the seat's colour, and edged all round in that colour while the seat acts:
    - the name in capitals, "to act" beside it while the seat acts, and "Cash $n" at the right; every seat's cash shows to every viewer;
    - one line per railroad held, in the table's order: a cube in its colour, the short name with "×n" from two certificates, and what those certificates pay now ("+$6");
    - "Ranch ×n" with the Ranch marker drawn small and "+$n", when the seat holds a marker;
    - "Next dividend +$n", the sum of the lines.

    A long name gives way to the cash and ends in "…"; the card is named in full. Once the game is over a card keeps the cash and the holdings and drops the figures paid.

- **End panel.** When the game is over the action box holds the winner line in a dark band ("Dana wins", "Ann and Imre share the win") with "Game over after round n" at its right, then one box per player ranked by cash: the place, the seat chip, the name and the cash, the winners outlined in ink. Players tied all the way share a place, in seat order. Only when the winners' cash tied, one line above the boxes names what settled it: "Tied at $71: fewer shares", "Tied at $71: more ranches", or "Tied at $71: same shares and ranches" for a shared win. The panel does not name what ended the game. The boxes sit as many to a row as fit at 150 px; two to a row on a phone.

- **History tab.** The rounds newest first, each under a "Round n" heading that opens or closes it (▾ open, ▸ closed); the latest two are open, and a closed round shows only what its General Dividends paid, greyed. Each round's lines run in the order they were played, one short line each, names and figures only:
    - an auction by its result: "Dana won GHH for $9 · initial auction", "Ann won SP for $6 · Stock", "Ann took T&P free · opening auction"; its bids, passes and the Stock offer that opened it add no line;
    - a Track Decision in one line: "Rhys: Track · SP ×3 for $6 · Austin · income $10" (the cities built, the income after), "Dana: Track · GHH built nothing", "Tovah: Track · none";
    - "Tovah: Ranch · took the 5th", "Dana: Ranch · none taken";
    - set apart on a grey ground with a grey edge: "T&P opens in Dallas"; "KATY went West, $4 a share: Dana +$4, …"; General Dividends in three lines, "General Dividends: Dana +$20, …" (what each player's certificates paid), "A share: GHH $5 · KATY $4 · …" and "Ranches: Dana +$5, …" when a seat holds a marker; and, in bold, "Game over after round 5: Dana wins".

    A round's number is the one its General Dividends record; the round after the last General Dividends is one more, and the first, with the initial auctions, is 1.

- **History view.** The action box holds a dark "History" band and one line naming the step behind the state on screen ("Rhys bid $8 for GHH", "SP built Austin for $2 · income $10").

- **Waiting view.** For a player who is not acting, the action box shows a dark band naming the player being waited on and their step ("Ann is choosing an action", "Rhys is building SP track", "Tovah is bidding"); during an auction every seat sees the auction band and tokens instead.

## Palette

Every colour the table draws for no player is a `--tp-*` token declared once in `src/app.css`, scoped to the title's root (`[data-game-ui="texas-pacific"]`); components name tokens, never a raw colour, and a spec holds this.

- **Railroads.** GHH red `#bb2d33`, KATY blue `#2f6db5`, MP green `#2c8040`, SP lemon `#f2e14c` (dark ink on it), T&P black `#1d1d1d`. Band text is white on four and dark ink on SP.
- **Map.** Plain `#f7f3e7` edged `#c9bfa6`; city `#c4c6c6` edged `#a3a7a7`; ranch sage `#d5dcbc`; West grey-brown `#b4ab9b`; coins `#f4d26c` edged `#c2a762` (drawn lighter than the selectable gold, ΔE 32 from it); the Ranch marker `#ead9b0` with ink `#3d3219`; ground `#e6ddc6`; water `#c4d3d6`, water lines `#aac0c5`, shore `#606a70`, the Gulf's name `#44595f` (4.8:1 on the water); the dim layer `#2a2722` at 36%.
- **Interface.** Ink `#1f2a36`, muted `#5d6873`, lines `#c9d0d6`, table `#e7ebee`, panel `#ffffff`, band slate `#2c3a48`; gold `#a87d00` with its fill `#fff4cf`; History's shared events edged `#7b858e` on `#f3f5f7`.
- **Seats.** Orange `#e8742a`, pink `#d63384`, brown `#8a5a2b`, grey drawn teal `#00a6b8`, white drawn lime `#94b83a`, purple drawn lilac `#b98ae0`. The site's colour-blind palette is not used.
- **Non-player marks.** Every colour the table draws that belongs to no player is at least ΔE 30 (CIE76) from every seat colour: every declared token but the text inks. A spec builds the list from the declared tokens and holds this. Every fill that carries text holds AA 4.5:1 (bands, cards, tags, panels, hex centres, the Gulf's water, the certificate's paper, each seat's chip); an inactive control is exempt and its spec says so. The coins keep ΔE 30 from the selectable gold.
- **Selectable.** Gold means selectable and nothing else: a pickable card's gold edge, the seat to bid's gold ring, the name tag's edge. On the map a pick keeps its colour; every hex that is not a pick lies under one flat translucent dim layer, and a build pick carries a dark cost tag ("$2", "$4").

## Phone layout

The platform's columns, paged: the game column is 90 vw, the sidebar a page to the left and the railroads' pane a page to the right, each peeking in 5 vw. Top to bottom, the game column holds the history controls strip, a compact turn header with Undo, the action box, and the map at a fixed height computed from the platform's layout variables. The railroads' pane holds the Tracks block under "Tracks", then the five cards under "Railroads". The sidebar page holds the Players, History and Chat tabs as on a desktop; a player card or the end panel ends a long name in "…" rather than widen. When the game is over the end panel sits in the action box, two boxes to a row, with the map under it. There is no horizontal scroll within a page at 390 or 375 px, with six seats and a 16-letter name. Every own control (the action box's, Undo, a History round's heading) is at least 34 px tall; the platform's zoom and tabs are left as the platform draws them. From 640 to 655 px wide the platform's own sidebar and game column, 320 px each with the row's padding, are 656 px wide, so its table scroller pages up to 16 px between them; nothing inside either column is wider than it.

The board is one SVG drawn at its displayed size; every effect on it is piece-sized, nothing on it uses a filter, mask or gradient, or an opacity on a group. The ground is static data in map units, drawn only as far as the frame can show. The dim layer is one path whose fill carries its alpha. Listeners are permanent.

## Picks and the zoom

- **Picks.** Building track and taking a ranch offer picks on the map: each pick is its whole hex, a button named by the hex and, for a build, its cost ("Austin $2"), taking a tap, Enter or Space anywhere inside it. Keyboard focus draws an ink edge. Takeable ranches carry no tag. Every other hex lies under the dim layer.
- **The zoom.** On a step's first picks the map fits their box plus one hex on every side: on a desktop a hex at most 64 px wide, never smaller than at rest, with no move unless hexes grow 1.1 times; on a phone hexes at least 37 px wide; where the box does not fit at that size, the nearest group of picks that does is centred. After a build the map fits the next picks again only if one has left the view. A manual pan or zoom stops the following until the next step. When the step ends the map returns to the view from before the first zoom. The zoom itself jumps; it does not glide.

## Animation

Motion only explains a change already committed: one listener on the platform's state-change animator, added once for the session's life, reads each step's states and the action's own record and moves the table's own elements or the transients over it. Nothing is staged by, or waits on, an animation; a press stages or sends at once.

- **Animation plan.**
    - A built cube, and the T&P's cube on Dallas as the T&P opens, is drawn at once from the step's board and drops into its hex from 30 map units above, unseen until it falls (0.3 s, then 0.1 s to settle). Its card's Track counts down, its Income up and its treasury down once it has landed (0.3 s).
    - A taken Ranch marker lifts 28 map units off its hex and fades (0.4 s); where the taker's card shows, a marker flies on to it.
    - A share won at auction: on a desktop the drawn certificate moves from the auction row to its buyer's card, or to its railroad's card where the buyer's does not show, shrinking to 0.3 and fading as it lands (0.5 s); without a certificate on screen a share in the railroad's colour flies from the action row. The buyer's cash counts down as it lands.
    - Going West: each holder's "+$n" rises from the railroad's card and flies to their cash, which counts up as it lands, one holder 0.12 s after the other.
    - General Dividends: each player's "+$n" rises over their cash, which counts up to its new total, one player 0.12 s after the other.
    - Every other figure the step changes (cash, treasury, income, Track) counts to its new value where it shows.
- **Animation transients.** A fixed layer over the table, taking no press and hidden from assistive technology, draws each flyer centred on its spot: a "+$n" figure, a share, or a Ranch marker. A flight shows only where both its ends are on screen (on a phone the players' cards sit in the drawer, so the cash counts without one).
- **Without an action** (Undo, history stepped through as states) a cube pops in within 200 ms and everything else is instant. **With reduced motion** every change is instant. A newer state of the live game ends the motion at once (history replay plays on), and every style the motion wrote goes back when the new state is shown.
- **Not drawn.** The Decision markers go back to their first box at once after General Dividends, without sliding; a won share's circle on its card fills when the state arrives.

## Visual intents

Each intent belongs to one machine state and one player, the one who acts in it. Other viewers see the waiting view or the auction, with no picks.

1. **Bid in an auction** (share bidding: initial, Stock and the T&P opening). The bidder to act gets the stepper, Bid and Pass, and their token has the gold ring. Nothing on the map is interactive.
2. **Pick an action** (choosing a Decision, nothing staged). The band reads "Pick an action"; the row holds Stock, Ranch and Track, each a button carrying its own track. A Decision at End, or Stock when no certificate's minimum is affordable, is a greyed, disabled button. A press stages the Decision.
3. **Stock: choose a certificate** (Stock staged). The band reads "Stock"; the row holds a button per certificate the player may offer and afford, in the railroad's colour with "min $n". Those railroads' cards have a gold edge. A press stages the railroad.
4. **Stock: opening bid** (Stock and a railroad staged). The band reads "[railroad] · Stock · One share" with "minimum $n" at its right; the row holds −, the amount, + and "Bid $n", from the minimum to the player's cash. Bid sends the Decision with the railroad and the bid, and the auction follows.
5. **Track: choose a railroad** (Track staged). The band reads "Track"; the row holds a button per railroad the player holds that has not gone West and could build or Go West now, in its colour with "Treasury $n", and "Build nothing", always offered. Their cards have a gold edge. A press sends the Decision.
6. **Build track** (building track). The band in the railroad's colour: "[railroad] · Track · n builds left" ("1 build left", "no builds left", "any builds" for the T&P; "built [city]" once no build is left), with "Treasury $n" at its right. The row: "Go West · $n a share" first, filled in the railroad's colour, when it may be declared; "Choose a lit hex" (or "or choose a lit hex" after Go West) while builds are left; "End track" last. Every hex the railroad may build into now is a pick with its cost tag; the hexes built this decision are outlined in ink. The building railroad's card has the dark outline.
7. **Ranch: take a ranch** (Ranch staged). The band reads "Ranch · take a ranch" with "n of 22 taken" at its right; the row "Choose a lit ranch" and "Take no ranch". Every takeable ranch is a pick, marker and colour kept.

## Coexistence and precedence

Only one intent is live at a time, because each belongs to one machine state or one staged step. A History View or a finished game shows no intent.

## Shared visual state

- **Turn stage.** Owned by the session as a staged selection: the Decision, then, for Stock, the railroad. Set by a press, replaced by a press on another Decision, cleared when a new game state is presented. Read by the action box (the prompt), the map (ranch picks and the dim layer) and the cards (gold edges). Undo pops the highest stage first and only then undoes the last action. Undoing the player's own Decision action stages that Decision again (and, for Stock, its railroad), so one Undo returns to the step before.
- **Pick step.** Owned by the session: building track, or Ranch staged. Read by the map's zoom. It lasts through a save in flight.
- **History View.** No picks and no stages: `canAct` is false.
- **Called or finished game.** No step is left, even in a hotseat game: no controls and no picks.
- **Save in flight.** While the session is busy with an action, `canAct` is false: the prompt stays, but every control and pickable card is disabled and the map shows no picks and no dim layer. Undo stays enabled only when there is a staged choice to pop; popping a stage is local and never waits on a save.

## Render ownership

The ground (land, water, water lines, coast, the Gulf's name) sits beneath the map layer: hex fills, city centres and rims, coins, Ranch markers and names. That sits beneath the railroad cubes, which sit beneath the dim layer, the built outlines, the picks with their cost tags, and the name tag on top. Only picks take clicks on the map. The tracks panels and the zoom controls sit over the frame's corners, outside the board's SVG.

## Verification scenarios

The figures are examples. The session spec `src/lib/model/session.spec.ts` (the views, every step, Undo and the busy guard), the view specs under `src/lib/utils`, the palette spec `src/lib/palette.spec.ts`, and the Playwright specs under `tests/`: `auction.spec.ts` (1, 5, 7), `decisions.spec.ts` (2 to 4, 6), `board.spec.ts` (the map, picks and names), `panels.spec.ts` (the cards and tracks), `players.spec.ts` (11, 12), `history.spec.ts` (13), `layout.spec.ts` and `phone.spec.ts` (8, 14), `play.spec.ts` (9 and the smoke test, at 1280 and on a 390 px phone), `chat.spec.ts` (15), `motion.spec.ts` (16), `fonts.spec.ts` (the map's face and the palette's root), `harness.spec.ts` (the title's name) and `scenarios.spec.ts` (each harness scenario), with 9 in the session spec too and 10 in each Playwright file that checks the panels. The harness's scenarios in `src/scenarios` are checked and replayed by `src/lib/model/scenarioFiles.spec.ts`.

1. **Initial auction.** GH&H auction opened by Dana: Dana $7, Rhys $8, Ann passed, Tovah to bid. Expected: the band "GHH · Initial auction · One share" with "high $8 Rhys"; tokens D $7, R $8, A passed, T ? in a gold ring; the stepper at $9; Bid $9 and Pass; the certificate at the row's left on desktop only.
2. **Pick an action.** Stock at End, Ranch at Start, Track at 2 of 5. Expected: "Pick an action"; Stock greyed and disabled; Ranch and Track buttons with their tracks. Pressing Track shows "Track" with the held railroads; Undo returns to "Pick an action".
3. **Stock.** Stock staged. Expected: a button per affordable certificate with "min $n"; none for the T&P before it opens. Choosing one shows the opening bid row from the minimum; Undo returns to the certificates.
4. **Build track.** SP chosen, treasury $32, one built. Expected: "SP · Track · 2 builds left", "Treasury $32"; picks at $2 and $4 with their tags; every other hex dimmed, the ground not; the built hex outlined; End track. Tapping a pick builds there.
5. **Go West.** KATY's third build is Albuquerque. Expected: "Go West · $4 a share" first and End track last; pressing Go West ends the decision and the card reads Gone West.
6. **Ranch.** Ranch staged with two takeable ranches. Expected: "Ranch · take a ranch", "5 of 22 taken"; two lit ranches; "Take no ranch". Tapping a ranch takes it and its marker clears.
7. **T&P opening.** The sixth ranch taken. Expected: a black band "T&P opens · Opening auction · One share", "minimum $2"; a T&P cube in Dallas; the T&P card no longer "Not open".
8. **Layout floors.** At 1280 × 900 on a Decision turn the map frame is at least 520 px tall and an auction's action box at most 110 px; at 390 the picks are at least 37 px a hex; no horizontal scroll at 1880, 1280, 744, 640, 390 or 375.
9. **Save in flight.** With a save held open every control, pick and pickable card is disabled or hidden.
10. **No rules text.** A spec searches the rendered DOM, `title` and `aria-label` included, for formula characters and rules phrases. Expected: none found.
11. **Players.** After the initial auctions. Expected: a card per seat in turn order with "Cash $n", each railroad held with "+$n", "Next dividend +$n"; "to act" on the one seat to act.
12. **End.** Dana $92, Tovah $68, Ann $55, Rhys $53. Expected: "Dana wins" with "Game over after round n", the four boxes in that order, Dana's outlined, no tiebreak line; with Dana and Ann tied at $71 and Dana holding more certificates, "Ann wins" and "Tied at $71: fewer shares"; a shared win names both winners and outlines both. The map frame stays at least 520 px at 1280.
13. **History.** Round 1 after the initial auctions and a Ranch Decision: four "won … · initial auction" lines and "…: Ranch · none taken", no bid or pass. After three General Dividends: rounds 3 and 2 open, round 1 closed to its General Dividends line until pressed. A finished game's last round ends "Game over after round n: Dana wins" in bold.
14. **Phone.** At 390 × 844 a Track, a Stock and a Ranch Decision are played with every control tapped wholly on screen; every own control is at least 34 px tall; at 390 and 375 the sidebar's tabs fit with six seats and a 16-letter name, and the end panel sits two boxes to a row.
15. **Chat.** At 1280 and 390 a message, its time and the composer read at AA on the panel and its hover tint.
16. **Motion.** A build in "Track build": the cube is drawn at `translate(0px, -30px)` unseen and lands at `translate(0px, 0px)`; with reduced motion nothing is written. Taking a sixth ranch in "Ranch five taken": its marker ends at `translate(0px, -28px)` unseen and the T&P's cube drops on Dallas. On a desktop the certificate of a won share moves and shrinks to 0.3; Going West draws a "+$n" for each holder. At rest no flyer is left and no style is left on a cube, a marker or the certificate. The animator spec `src/lib/animators/tableAnimator.spec.ts` holds the plan step by step.
