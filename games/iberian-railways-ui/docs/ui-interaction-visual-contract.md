# Iberian Railways UI interaction visual contract

This contract covers the pre-alpha table as built. It uses plain words only, with no private codes or paths. Seats in the examples are Dana, Rhys, Ann, Tovah and Imre. Breakpoints are written in rem, never px. Widths quoted in px are at the default font size.

## Table layout

- **No rules in the UI.** The game is hosted under a permission that bars providing its rules. So nothing explains a rule anywhere:
    - no rules dialog, ? button, rule tooltip or "how to play" line;
    - no price key, cost table, interest table, income key or scoring formula;
    - no reason for a disabled action;
    - none of this in `title` or `aria-label` attributes either.

    The UI shows prompts, short labels and the figures of the current choice: "Choose an action", "Start: Build 2 · $7 · 2 loans · +$8 income", "Pay off a loan: $6". It never shows how a figure was reached. A second player's lower income, the $1 surcharges and the merge's $1 are folded into the figures, never named.

- **No art.** Every visual is drawn in code from the map data and the colour tokens below. No board artwork, terrain pictures, logos or publisher images. The catalogue cover is a 482 × 680 WebP that the title's own script (`scripts/render-cover.mjs`) photographs from the table's board, under a title band set in a system serif; it holds no supplied art.
- **No AI player** and no bot seat, in any mode.
- **Regions.** `DefaultTableLayout` provides a sidebar and a game column.
    - The sidebar holds the history controls and the Players, History and Chat tabs.
    - The game column holds, top to bottom: the turn header, the action area (full width), and a split. The map frame is on the left of the split. On the right is a side column 196 px wide (12.25rem) holding, top to bottom:
        - the status panel;
        - the Actions panel;
        - the Build limit panel;
        - the Business Interests panel, which takes the rest of the column's height.
    - The turn header's left end reads "Your turn", "[Name]'s turn", "History" or "Game over". Its right end holds Undo, the only reversal control.
    - Nothing sits between the action area and the map. There is no events block. Recent events live in the History tab.
- **Narrow widths.** From 40rem to 64rem, beside the platform's sidebar, the split stacks: the map takes the game column's width, at a fixed height from the platform's own layout variables, and the side column sits under it, laid out as the phone's right pane (the cards in two columns). The game column scrolls.
- **Action area.** One band plus one row of choices. The band is slate, with the prompt or figure line in bold and an optional italic aside at its right. Exactly one of these shows: the action panel for the acting player, the waiting view, the history description or the end panel. Its height is 100 px (6.25rem) on every decision step. The end panel alone may be taller.
- **Map frame.** A plain clipped area with an 8 px radius and no ring or inset. The board fills it at fit, and the ground runs to the frame's edge. On the board's control bar, top left: zoom in, zoom out, full screen, then the Board look button. The control bar is not part of the board drawing and never covers a hex at fit.
- **Status panel.** "Turn n" (or "Final" at the end), then every seat's chip in seat order. The acting seat is ringed in ink, and a removed seat's chip is grey and struck through.
- **Actions panel.** Four rows, Start, Expand, Merge and Purchase, in that order. Each row carries the chip of every remaining player whose marker is on that space. A removed player's marker is not shown.
- **Build limit panel.** Six boxes, 3 to 8. The current limit is filled with ink and white figures.
- **Business Interests panel.** Sixteen rows:
    - Lisbon ($5) first, then the five $4 cities, then the ten $3 cities, each group by name.
    - Each row has a left edge in its kind's bar colour, the value, the city name, and the holder's chip when held.
    - A card that paid out is a grey (face-down) row with the holder's chip and a tick.
    - A lost card is a grey row with the city name struck through and the holder's chip.
    - An open card is a plain white row. During Purchase it gets a solid gold edge and pale gold fill, and the selected card an ink outline.
- **Players panel.** One card per seat, in seat order, with a stripe in the seat colour.
    - Head: the name, "to act" for the acting player, an INSOLVENT tag (16 loans, still in) or an OUT tag, and the cash ("$25") at the right.
    - Below: a two-column grid of Loans n, Interest $n (the current amount due), Income $n, Cubes n (in supply), Last [action] and Cards n.
    - Then one tag per Business Interest held, edged in its kind's colour. A tick marks a card that paid out; a strike-through marks a lost one.
    - The acting card has a full border in the seat colour. A removed player's card stays, faded, with its last figures.
- **History.** The History tab groups entries by turn ("Turn 13 · Dana"). The latest three turns are open; older turns collapse to their main line.
    - Each line is built from the action's input and metadata, never from patches, and the turn number comes from the metadata.
    - Lines read:
        - "Dana chose Merge"
        - "Dana built 5 · $27 · 5 loans · reached Ciudad Real, Jaén, Granada, Córdoba · income +$9"
        - "Ann bought Porto · $4 · income +$4"
        - "Dana: income $26 · interest $5"
        - "Tovah: income $12 · interest $19 · 1 loan · $6 forgiven"
        - "Dana paid off a loan"
        - "Rhys built nothing"
        - "Dana's Córdoba card paid +$3"
        - "Tovah's Málaga card is lost"
        - "Tovah is out"
    - A jump enters History View. There the header reads "History", the action area describes the step, and the map and panels show the state as it stood.
- **End panel.** Three parts:
    - The band names the winner ("Dana wins"), or "[names] share the win" on a tie, with "After turn n" as its aside.
    - A ranking row follows: rank, chip, name and "n VP" for each remaining player, the winners outlined in ink. Removed players come last, a later removal above an earlier one, each reading "Out" with no VP.
    - Then one tile per award, in the order Most income, Most cash, Longest run, Most towns, Most minor cities, Most major cities, Most Business Interests. Each tile shows the label, each winner's chip (with "×2" when two of one player's railways tie), the winning figure ("$58", "18") and the VP. "Nobody" shows where no one qualifies.
    - It does not say why the game ended and never shows a formula.

## Board looks

- Two looks, drawn by the same board layer from the same hex data, so neither is dead code: **classic** (the default) and **atlas**.
- A per-player title preference `boardLook: 'atlas' | 'classic'`, read from one constant, `DEFAULT_BOARD_LOOK = 'classic'`.
- The **Board look** button sits on the map's control bar after full screen. It shows a hex icon plus "Classic" or "Atlas" on desktop, the icon only on phones. Its accessible name is "Board look: classic" or "Board look: atlas". It is not blocked by the busy guard and changes nothing in game state.
- **Both looks** draw:
    - an urban hex's bar, with the place name squeezed to fit in the condensed map face: town yellow, minor city purple, major city red, Lisbon blue;
    - Madrid's six outer hexes in white with a thin grey edge, around an inner grey hex reading MADRID that holds nothing;
    - a brown ring inside a hills hex and a blue ring inside a river hex;
    - cubes as seat-coloured squares with a dark edge: two slots side by side, or one centred slot in an outer Madrid hex. A cube is 0.425 of the hex radius across (12.75 board units at the board's hex radius of 30). Cubes never overlap a bar or each other.
- **Classic:** every land hex a flat pale green with a white grid, on a plain ground.
- **Atlas:**
    - Each land hex is coloured by the real terrain at its place, mixed 38% with the mean of its neighbours, with a faint white grid at 40%.
    - Sea with two water lines along the coast, the land beyond the board (France, Africa, the Balearic Islands), and a dashed land border along the Pyrenees.
    - Rivers as thin light-blue background lines, thinner and lighter than any ring.
    - Geography names in italic, horizontal, placed by a search so none sits on a hex, coast, water line, control or panel; a name that cannot fit is dropped.
    - The coast and land outlines are generated once, with seeded noise, as static data in the repo, never at runtime.
- While the atlas ground loads, or if it fails, the hexes and every mark draw on the plain classic ground. A failed load is not cached, so switching looks retries.

## Phone layout

At widths below 40rem the platform's phone layout applies.

- **Game column**, top to bottom:
    - a compact turn header with Undo;
    - the action area;
    - the map at a fixed height computed from the platform's own layout variables (the shell height and the table's top padding, less the action area and the strip), never from harness bar heights, and never under 20rem;
    - one 32 px strip: "Limit n", then each action name followed by the chips of the players on it.

    The zoom, full-screen and Board look buttons sit in the map's lower-left corner.

- **Right pane** (the platform's end sidebar as a swipe pane, with its own peeks): the status panel, the Actions panel, the Build limit panel, and the Business Interests in two columns.
- **Left drawer** (the platform's): the Players, History and Chat tabs.
- **Purchase on phones.** The open cards also appear in the action area as gold-edged buttons ("$4 Porto"), three to a row, because the panel is a swipe away.
- **Map view on phones:**
    - While staging, the view zooms to the picks at 37 to 64 px a hex. When the picks span more than that allows, it zooms out just enough to show them all.
    - Otherwise the view fills the frame's height around the player's own track, at least 37 px a hex.
    - With no track yet and at the end, it shows the whole board.
- Own controls are at least 34 px tall (platform controls are left alone). Hover adds nothing: every target works by tap. A long name ellipsizes on one line and keeps the full name in its accessible name. Nothing scrolls sideways in the game column at 390 or 375 px.

## Animation

Motion explains a committed action and nothing else, and it runs through the platform's state-change animator, never through a CSS transition:

- **Cubes placed.** When a build is committed, its new cubes drop a short way into their slots, one after another, and fade in.
- **Figures counted.** On a player's card, an income that rises counts up to its new figure, and loans taken tick up one by one, with the interest due beside them.

Nothing else moves: not a ring, a tag, a marker, a card row, the dim or the band. Staging, picking and Undo are instant. With reduced motion every change is instant and nothing is drawn ahead. Once the table is at rest nothing is left written on a cube, and no game state waits on an animation's end.

## Visual intents

Each intent belongs to one machine state and to the one player who acts in it. Other viewers see the waiting view without targets.

1. **Choose an action** (ChoosingAction).
    - The band reads "Choose an action". For an insolvent player its aside reads "Insolvent · 16 loans".
    - The row holds four outlined buttons (ink text in a solid ink edge) in fixed order: Start, Expand, Merge, Purchase. The space the player's marker is on is greyed and disabled, with no reason. The other three are live, even when the action could do nothing.
    - The map has no targets, and Undo is hidden.
2. **Stage a build** (Building, after Start, Expand or Merge).
    - The map shows picks (see below). A tap on a ringed hex stages it; a tap on a staged hex unstages it.
    - The band is the figure line: "[Action]: Build n · $p · k loans · +$i income". The loans and income parts appear only when non-zero.
        - $p is the count's price plus every surcharge of the staged set.
        - k is the fewest $5 loans that cover $p from current cash.
        - $i is the income the set adds, including second-player figures, the merge's $1 and any card that would pay.
    - The row holds Build (solid ink) and Build nothing, then the hint "Choose a ringed hex" while picks remain.
    - When the staged set is not yet legal, Build is greyed and disabled and the short label "Not complete" follows it. No other wording.
    - With nothing staged, Build is greyed and the hint shows.
    - An insolvent player gets Build nothing only, with no map targets.
3. **Purchase** (Purchasing).
    - Open cards are gold-edged in the Business Interests panel (and as buttons in the phone action area). A tap selects a card and gives it an ink outline; a tap on another moves the selection.
    - The band reads "Purchase: [City] · $v", plus " · k loans" when needed and " · +$v income" when the player already has a cube in that city.
    - Buy (solid ink) is live once a card is selected. Buy nothing is last. The hint "Choose a gold-edged card" shows on desktop.
    - An insolvent player gets Buy nothing only, with no gold edges.
4. **Pay off** (PayingOff, offered only with loans and at least $6).
    - The band reads "Pay off a loan?". The aside gives the turn's figures: "Income $26 · interest $5 · cash $25 · 5 loans".
    - The row holds "Pay off a loan: $6" (solid ink) and "Keep loans".
    - The map has no targets. Undo is hidden, because the system steps have run.
5. **Waiting view** (any state, for a player not acting). The action area lists the last step's actions and effects, built from metadata:
    - the action chosen;
    - the hexes built, with price, loans and income gained;
    - the card bought, paid out or lost;
    - income, interest, loans taken and anything forgiven;
    - a pay-off;
    - a removal.

    Then a line naming who is being waited on and their decision ("Rhys is choosing an action"). There are no targets.

6. **End** (EndOfGame). The end panel replaces the action area. Undo is not shown unless the platform offers it there.

## Picks, dim and zoom

- **Picks** are the hexes where one more cube could join the staged set legally:
    - room in the hex, and none of the player's cubes there;
    - one outer Madrid hex per player, never the inner hex;
    - fewer staged cubes than the build limit and the supply;
    - for Start: adjacent to the staged group and not touching the player's own track;
    - for Expand: joined to the one railway being extended, without touching another of the player's railways;
    - for Merge: joined to the player's railways.
- Each pick has a gold ring with an ink hairline inside it, and a white tag with a gold edge in its next cube slot. The tag shows what that cube would cost now ("$5"): the next count step plus that hex's surcharges.
- Each staged hex shows the player's cube in its slot and a heavy ink outline, with no tag.
- **Dim.** One flat translucent layer over every land hex that is neither a pick nor staged, never over the sea or ground, and never as group opacity or a filter. Bars, names and cubes draw above the dim and keep their colours.
- **Zoom.** On entering a staging step, the view zooms to the picks' and staged hexes' box plus one hex. The cap is 64 px a hex on desktop; the floor is 37 px on phones unless the picks need less. The restore view comes from the frame as measured through the platform's `visualClientRect`. Moving the view by hand stops the auto-zoom until the next turn. Place names stay in their bars at every zoom. The desktop zooms to picks only while a build is staged; a Purchase leaves the view as it is.
- Every pick a test taps is first asserted wholly in the viewport (`toBeInViewport({ ratio: 1 })`).

## Undo and the busy guard

- **Undo** is the only reversal control. There is no Clear, Cancel, Back or Take back.
    - It shows in the header only when the acting player has something to undo in their own turn: a chosen action not yet committed, or a staged hex or card.
    - Each press pops the last staged hex (or the selected card), and then the action choice.
    - Popping a staged, unsaved choice is local and never waits on a save. The session's `undo()` is not overridden.
- **Busy guard.** `canAct = myStep && !busy`, from the platform's own `busy` flag. While a move is saving:
    - every button, pick, gold-edged card and the phone card buttons are disabled or hidden, and staging calls and Undo do nothing;
    - the panel keeps choosing its view on `myStep`, so it never flips to the waiting view mid-save;
    - the Board look, zoom and full-screen buttons stay usable.

## Shared visual state

- **Staged selection.** The session owns the chosen action, then the staged hexes in order (for a build) or the selected card (for Purchase). The map (picks, staged cubes, outlines), the band's figure line, the Business Interests panel and the action row all read it.
    - It is cleared when a new state is published.
    - A stored hex or card applies only while it is still legal in the current state.
- **History View.** No targets and no staged selection (`canAct` is false). Everything shows the displayed state.
- **Full screen** carries the band, the row and the Undo control with the map, so every action is reachable without leaving it.

## Colour tokens

Every colour is a declared token, never a computed `color-mix()`, so the specs can read it.

| Token                                                                                                         | Value                                                                                                                   | Use                                  |
| ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `seat.dana` (engine orange)                                                                                   | `#f47c20`                                                                                                               | cubes, chips, stripes; ink `#1b1b1b` |
| `seat.rhys` (engine gray)                                                                                     | `#139e9a`                                                                                                               | drawn teal; ink `#1b1b1b`            |
| `seat.ann` (engine pink)                                                                                      | `#e0479a`                                                                                                               | ink `#1b1b1b`                        |
| `seat.tovah` (engine black)                                                                                   | `#30343b`                                                                                                               | drawn charcoal; ink white            |
| `seat.imre` (engine green)                                                                                    | `#1f7a3f`                                                                                                               | ink white                            |
| `classic.rural`                                                                                               | `#d9e8bf`                                                                                                               | classic land hex                     |
| `board.hills`                                                                                                 | `#8a5a2b`                                                                                                               | hills ring                           |
| `board.river`                                                                                                 | `#3b82c4`                                                                                                               | river ring                           |
| `bar.town`                                                                                                    | `#f3d43c`                                                                                                               | town bar, ink `#1b1b1b`              |
| `bar.minor`                                                                                                   | `#7d4fa3`                                                                                                               | minor city bar, white text           |
| `bar.major`                                                                                                   | `#c8372d`                                                                                                               | major city bar, white text           |
| `bar.lisbon`                                                                                                  | `#1f5fae`                                                                                                               | Lisbon bar, white text               |
| `board.madrid` / `board.madridInner`                                                                          | `#fbfaf5` / `#c9ccd1`                                                                                                   | Madrid ring / inner hex              |
| `classic.ground`                                                                                              | `#e2e0d6`                                                                                                               | classic ground                       |
| `atlas.green`, `pine`, `mountain`, `upland`, `meseta`, `steppe`, `huerta`, `arid`, `olive`, `dehesa`, `scrub` | `#a9c68c`, `#b6c98e`, `#c6b496`, `#d3c49e`, `#e6d6a4`, `#e2d0a6`, `#bccf92`, `#e8cfa4`, `#cccc94`, `#c4c98f`, `#c2c896` | atlas terrain before softening       |
| `atlas.sea` / `atlas.seaLine`                                                                                 | `#c5dbe5` / `#a3c4d4`                                                                                                   | sea and water lines                  |
| `atlas.land` / `atlas.shore` / `atlas.river` / `atlas.border`                                                 | `#e6dfcf` / `#808a8c` / `#7fb0cf` / `#9a8f7c`                                                                           | land beyond, shore, rivers, border   |
| `ui.gold` / `ui.goldFill`                                                                                     | `#a87d00` / `#fff4cf`                                                                                                   | selectable only                      |
| `ui.band` / `ui.onBand`                                                                                       | `#2c3a48` / `#f4f6f8`                                                                                                   | prompt band                          |
| `ui.ink` / `ui.muted` / `ui.table` / `ui.panel`                                                               | `#1f2a36` / `#5d6873` / `#e7ebee` / `#ffffff`                                                                           | text, hairlines, outlines, surfaces  |
| `ui.insolvent`                                                                                                | `#9b2c1f`                                                                                                               | INSOLVENT tag, white text            |
| `ui.out`                                                                                                      | `#8a929a`                                                                                                               | a removed seat's chip and OUT tag    |
| `board.tag`                                                                                                   | `#ffffff`                                                                                                               | a pick's cost tag, with a gold edge  |
| `ui.dim`                                                                                                      | `#2a2722` at 32%                                                                                                        | the dim layer                        |

- **Gold means selectable,** and nothing else: pick rings, the edges of open cards during Purchase, and the phone card buttons. The town bar's yellow is kept at least 30 ΔE from gold (34.9), and neither is used for the other's job.
- The ink is never a filled shape on the map (only outlines, hairlines and text), because it sits close to the charcoal seat.
- A seat is drawn in its displayed (preferred) colour, falling back to the engine colour. A player is never resolved through colour.

## Fonts

The platform's sans everywhere. One condensed open-licence sans (Roboto Condensed, Latin subset, self-hosted woff2 through `CustomFont`, with its OFL text beside it) for names and figures on the map only.

## Render ownership

- A bar sits in the upper part of its hex, and the cube slots below it. Names never leave their bar.
- A pick's tag sits in the hex's next free cube slot, shifted clear of a cube already there.
- Geography names are placed once from data, clear of every hex, the coast, water lines and the control bar.
- The background paints only as far as the frame can reach at the smallest zoom. Strokes that share a shape share one clip path. The board draws as one surface at its displayed size; the dim is piece-sized.

## Specs each rule implies

Each spec is a named fixture at desktop (1440 and 1280 px) and phone (390 px, touch), unless marked otherwise. Each is shown red first.

1. **No rules text.** In every scenario, the rendered DOM (including `title` and `aria-label`) contains none of "rules", "how to", "÷", "per loan", "per cube", "surcharge", "interest table", "second player", "merge bonus". Every disabled control's accessible name carries no reason.
2. **Choose an action, first turn.** Four seats, everyone on Expand, Dana to act. Expected: four buttons in order; Expand disabled; no map targets; no Undo; the limit at 3; every card a white row.
3. **Stage a Start.** Dana chose Start. She taps an outer Madrid hex. Expected: band "Start: Build 1 · $3 · 1 loan · +$6 income"; Build disabled with "Not complete"; Undo shown. She taps Toledo. Expected: "Start: Build 2 · $7 · 2 loans · +$8 income"; Build live; rings only on legal neighbours, tagged $5 or $6; no ring on another Madrid hex; land outside the picks dimmed, the sea not. Undo pops Toledo, then Madrid, then the choice.
4. **Expand into a shared city.** Dana ($3, 1 loan, limit 7) stages five hexes from Toledo into Córdoba, where Tovah is first. Expected: "Expand: Build 5 · $27 · 5 loans · +$9 income"; no ring on a hex touching another of her railways; nothing in the DOM names the second-player figure or the surcharge.
5. **Merge.** Dana stages three hexes joining two railways. Expected: "Merge: Build 3 · $12 · +$1 income"; rings along the merged railway.
6. **Limit and supply.** At the limit, or with no cubes left in supply, no hex is ringed and the hint is gone.
7. **Loans cap.** A set that would need a 17th loan disables Build with "Not complete".
8. **Purchase.** Ann ($9) chose Purchase and taps Porto, where she has a cube. Expected: open cards gold-edged; Porto ink-outlined; band "Purchase: Porto · $4 · +$4 income"; Buy live. After Buy: the row turns grey with Ann's chip and a tick; history "Ann bought Porto · $4 · income +$4".
9. **Pay-off.** Dana after income $26 and interest $5, with $25 and 5 loans. Expected: band "Pay off a loan?" with "Income $26 · interest $5 · cash $25 · 5 loans"; "Pay off a loan: $6" and "Keep loans"; no Undo. With $5 or no loans the step is not offered. A second pay-off in the turn is never offered.
10. **Insolvent.** Rhys with 16 loans and $49 income to act. Expected: aside "Insolvent · 16 loans"; INSOLVENT tag on his card; after choosing an action, only Build nothing or Buy nothing, with no targets and no gold.
11. **Out.** Tovah at 16 loans with $12 income ends her turn. Expected: OUT tag and a faded card with her last figures; her marker gone from the Actions panel; her chip struck in the status panel; her cubes still on the board; history "Tovah is out"; no more turns for her.
12. **End.** Expected: "Game over" header; band "Dana wins" with "After turn 27"; ranking Dana 5, Ann 3, Rhys 2, Tovah "Out" last; seven award tiles, each with chips, figure and VP, and "Nobody" where none qualifies; no ending named. With five seats and a tie: "Rhys and Imre share the win", both outlined, ranked 1.
13. **Waiting view.** Ann watching Dana's build. Expected: the action and its figures, then "Dana is choosing an action" on Dana's next step; no targets.
14. **Busy guard.** A spec holds a save open. Expected: every control, pick and gold card disabled; staging and Undo do nothing; the panel does not switch to the waiting view; the Board look button still works.
15. **Board look.** Expected: classic by default, and each switch saved (a session spec); the button sits after the zoom controls and its accessible name follows the look; the atlas draws the same 176 hexes, 49 bars and Madrid, with its sea and land names, and classic draws no "Atlantic Ocean". The atlas ground, coast and rivers are static data drawn with the board, so there is no load to fail. Geography names lie off every hex, the shore and the control bar, inside the board (a label-placement spec).
16. **Seat colours.** Every seat token is at least 30 ΔE (CIE76) from every non-player token, including every softened atlas hex colour, the gold and the ring tag. A failure names the pair.
17. **Contrast.** Text on every fill is at least 4.5:1:
    - band 10.7
    - ink on town 11.7
    - white on minor 6.0, major 5.2, Lisbon 6.4
    - ink on tag 14.6
    - muted on panel 5.7
    - insolvent tag 7.6
    - seat chips: dark ink on orange 6.4, teal 5.2 and pink 4.5; white on charcoal 12.5 and green 5.4

    Inactive controls are exempt (3.3:1) and the spec says so. Chat text is checked on the panel and its hover tint.

18. **Layout floors.** At 1280 × 900 the map frame is at least 520 px tall and the action area at most 110 px on an action choice. At 390 × 844 the first turn's frame is at least 400 px tall, and a staged Start's picks are at least 37 px a hex, whole in view. At 744 and 640 px the side column sits under the map, set by the window's width alone.
19. **No sideways scroll** at 1280, 1880, 744 and 640 px, with the four choices whole and the side column shown, and at 390 and 375 px with the choices whole. At 390 px, with five seats, a sixteen-letter name stays on one line, cut with an ellipsis, and keeps its whole name.
20. **Phone.** Every scenario at 390 px: the game column first, the right pane a swipe away with the status, Actions, limit and cards, every own control at least 34 px tall, and purchase cards in the action area.
21. **Motion.** A committed build drops its cubes through the state-change animator and nothing else moves; with reduced motion nothing moves at all. A history replay of several actions plays per action on the table: the cubes drop in the build's step, the builder's income counts once they land, a later purchase's loans tick in their own step, and the silent swaps around it move nothing. The animator's unit spec covers the drop order, the pop within 200 ms without an action, the counts after the cubes land, reduced motion, no table drawn, a newer live state ending a step, a history replay the live game does not end, and every written style put back. No element in any scenario has a running CSS animation or transition, and nothing is left written on a cube at rest.
22. **Phone performance.** WebKit at 390 × 844 and at 3x, both looks, one busy scenario against an empty harness, at rest and after the widest picks: repaint, longest frame and memory recorded.
