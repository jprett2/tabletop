# Rules interpretations

Where the rulebook is silent or ambiguous, the implementation makes the choices below. The rules themselves live in the logic package's code (`src/data`, `src/rules`); this file keeps no copy of them. Each choice names the spec that holds it.

## Board and cards

- **The board and the cards.** The board's hexes, with their kinds and names, and the 16 Business Interest cards are data in `src/data`, and every rule reads its figures from there. The hexes and cards there now are provisional and will be replaced by the printed board's. Each card names a different urban hex: ten Minor Cities at $3, five Major Cities at $4 and Lisbon at $5. (`src/data/iberianMap.spec.ts`, `src/data/boardMap.spec.ts`)

## Hex kinds

- **Hex kinds.** Rural hexes are plain, hills or river. Urban hexes are Towns, Minor Cities, Major Cities, Lisbon and the six outer Madrid hexes. Inner Madrid is neither: no cube may go there and it pays nothing. (`src/data/hexKinds.spec.ts`)
- **Surcharges add up.** A cube in a hills or river hex costs $1 more, and a cube in a hex that already holds a cube $1 more again: a second cube in a river hex costs $2 over the table. (`src/rules/price.spec.ts`, `src/rules/specialHexes.spec.ts`)
- **Lisbon.** Two cubes at most, like any hex; the first railway gains $5 and the second $4. It counts as an urban hex for a Start and an Expand. (`src/data/hexKinds.spec.ts`, `src/rules/specialHexes.spec.ts`)
- **City awards.** Only Towns, Minor Cities and Major Cities count for their awards; Lisbon and Madrid count for none. Each railway counts its own hexes of each kind. (`src/data/hexKinds.spec.ts`, `src/rules/railwayCounts.spec.ts`, `src/rules/scoring.spec.ts`)

## Madrid

- **Madrid.** Each outer Madrid hex holds one cube, and a player may hold a cube in only one of the six, across all their railways; a build placing two is refused. Every railway reaching an outer hex gains $6, whoever reached Madrid first. Its cubes cost the table price with no surcharge of their own. An outer hex counts as an urban hex, so a Start from one needs one more urban hex, and it joins its neighbours like any hex. Inner Madrid takes no cube. (`src/data/hexKinds.spec.ts`, `src/rules/specialHexes.spec.ts`, `src/rules/railways.spec.ts`, `src/rules/build.spec.ts`, `src/actions/buildTrack.spec.ts`)

## Information

- **Nothing is hidden.** Cash, loans, income, cards and the board are public, so the game hides nothing from any player and an exploration starts from a copy of the state. (`src/definition/definition.spec.ts`, `src/definition/exploration.spec.ts`)

## Setup

- **Start player.** The platform draws the seat order at random, and the first seat starts. Seat colours are drawn too, from five that none of the board's own colours uses; nothing else is random. (`src/definition/initializer.spec.ts`, `src/definition/competition.spec.ts`)
- **Players.** 3 to 5, each in one of five seat colours: orange, gray, pink, black and green, with gray drawn as teal and black as charcoal. None is a colour of the board's city bars, rivers, hills or Madrid. Nothing in the rules changes with the number of players. (`src/definition/initializer.spec.ts`)
- **Opening.** Every player starts with no cash, no loans and income $0, with their locomotive in the Expand box; the build limit is 3 and every Business Interest is on offer. (`src/definition/initializer.spec.ts`)

## Turn

- **Choosing an action.** A player chooses Start, Expand, Merge or Purchase, but not the box their locomotive sits in, and the locomotive moves there. Every locomotive starts in Expand, so nobody's first action is Expand. A player may then do nothing with it: a player with no railway may still choose Expand or Merge and build nothing, and an insolvent player may choose any of them but can then only do nothing. (`src/actions/chooseAction.spec.ts`, `src/actions/buildTrack.spec.ts`, `src/actions/purchaseInterest.spec.ts`)
- **Turn order.** Turns go round the table in the seat order drawn at setup, passing over removed players. A round is one pass round the table: it ends when the turn comes back to a seat at or before the one that just played. A player may take back their own last action, with the steps that followed it, until the next player acts. (`src/definition/turnFlow.spec.ts`)
- **End of a turn.** After the action the player receives their income, including what this turn's action added, then pays the interest on their loans, then may pay off a loan; that choice is offered only when it is possible. (`src/actions/endOfTurn.spec.ts`)
- **End of the game.** The game ends at the end of a turn after which any player has no supply cube, whether the turn's track or a new income marker took the last one. It also ends at the end of a turn after which fewer than two players are left in the game: the rulebook names no end for that, and a lone player could otherwise take turns with nothing to decide. The awards are then scored and nobody acts again. (`src/actions/endOfTurn.spec.ts`, `src/actions/endGame.spec.ts`, `src/definition/competition.spec.ts`)

## Cubes

- **Cubes.** Each player has 31: one marks loans and one income from setup, so 29 are free for track. Each time income first passes a further $20 (one marker per started $20, with no upper count) another free cube becomes an income marker; with no free cube left, income stops at the last $20 its markers cover and the rest of the rise is lost. A player's supply is what is left: 29, less their track and each income marker past the first. (`src/data/ruleTables.spec.ts`, `src/model/gameState.spec.ts`, `src/rules/income.spec.ts`)

## Track

- **Railways.** A railway is a player's cubes joined through their own cubes in adjacent hexes, worked out from the cubes on the board and never stored. Another player's cube between two of them neither joins nor parts them; two colours may share a hex. (`src/rules/railways.spec.ts`)
- **One cube per player per hex.** A player never holds two cubes in one hex, so they gain a hex's income at most once. (`src/model/gameState.spec.ts`, `src/rules/railways.spec.ts`)
- **First and second.** Within a hex, the railway whose cube arrived first is first; every later one is second. (`src/rules/railways.spec.ts`)

## Building

- **Building a set.** A build is committed as one set of hexes and judged as a whole for the action chosen. The player pays its price, taking any loans needed first, the cubes go down in the order given, and income rises at once by every urban hex reached, the merge bonus and any of their own cards paid. A player may instead build nothing. (`src/actions/buildTrack.spec.ts`)
- **Start.** The new cubes form one connected group that reaches at least two urban hexes, and none of them sits next to one of the player's cubes. (`src/rules/build.spec.ts`)
- **Expand.** The new cubes join one of the player's railways, reach at least one urban hex, and touch none of their other railways; touching another would be a Merge. (`src/rules/build.spec.ts`)
- **Merge.** The new cubes join two or more of the player's railways into one. No urban hex is needed. A Merge adds $1 to income once, however many railways it joins, on top of any urban hexes it reaches. (`src/rules/build.spec.ts`, `src/rules/income.spec.ts`)
- **Cubes join up.** Every cube placed in one build is connected, through the player's cubes, to the railway it starts, extends or merges. (`src/rules/build.spec.ts`)
- **Build limit.** A build places at least one cube, at most as many as the build limit shows, and no more than the player's supply holds. The limit starts at 3 and moves up one at the end of any turn in which a cube was built, whatever the action, to at most 8. (`src/rules/build.spec.ts`, `src/actions/endOfTurn.spec.ts`)
- **Insolvency.** A player at 16 loans builds no track and buys no card. (`src/rules/build.spec.ts`, `src/actions/buildTrack.spec.ts`, `src/actions/purchaseInterest.spec.ts`)

## Income

- **Income.** A player's income rises the moment their cube first enters an urban hex: by the hex's first figure if no cube was there yet, by its second figure otherwise. A player holds one cube in a hex, so each hex pays them once. (`src/rules/income.spec.ts`, `src/actions/buildTrack.spec.ts`)
- **Business Interests.** A card's value is both its price and the income it pays. A face-up card pays its holder its value when they first enter its hex, and then turns face down. If its hex fills with two other players' cubes, the card turns face down and never pays; insolvency does not affect it. (`src/rules/income.spec.ts`, `src/rules/businessInterests.spec.ts`, `src/actions/buildTrack.spec.ts`)
- **Buying a Business Interest.** One card a Purchase, for its value, with any loans needed; each card is sold once, and a player may hold several. If the buyer already has a cube in its hex, it pays at once and turns face down. A card whose hex is already full without the buyer may still be bought: it turns face down at once and never pays, but it counts for the Business Interests award. An insolvent player buys nothing. (`src/rules/businessInterests.spec.ts`, `src/actions/purchaseInterest.spec.ts`)

## Money

- **Loans are taken as needed.** When a payment (track, a card, interest) is more than the player's cash, they take the fewest $5 loans that cover it, and no more. There is no other way to borrow. (`src/rules/money.spec.ts`, `src/rules/build.spec.ts`)
- **Interest.** Each loan taken to pay interest raises the interest due before it is paid, so the player takes the fewest loans that cover the interest at the new count: at 6 loans with $3, a 7th loan pays $8. (`src/rules/money.spec.ts`, `src/actions/endOfTurn.spec.ts`)
- **The loan ceiling.** No player takes a 17th loan, so a build or a purchase that would need one is refused; one that takes a player to their 16th loan is allowed. A player below 16 loans whose interest their cash cannot cover borrows up to the 16th loan even when that still cannot cover it, then pays all they have; a player at 16 loans who cannot pay pays all they have, and the rest is forgiven. (`src/rules/money.spec.ts`, `src/rules/build.spec.ts`, `src/actions/endOfTurn.spec.ts`)
- **Paying off.** After interest, a player with a loan and $6 may pay $6 to clear one loan, once a turn, from cash. A player at 16 loans recovers to 15 this way. (`src/rules/money.spec.ts`, `src/actions/endOfTurn.spec.ts`)
- **Removal.** At the end of their turn, after the pay-off, a player at 16 loans with income below $26 is out: they take no more turns, and their track stays on the board, still filling hexes and still making later arrivals second. A player at 16 loans who cannot pay their interest has income below $26, so they are out too. (`src/rules/money.spec.ts`, `src/actions/endOfTurn.spec.ts`, `src/actions/buildTrack.spec.ts`)

## Scoring

- **Awards.** Most income scores 1 VP; most cash, less $20 for each unpaid loan, scores 2; the longest run, the most Towns, the most Minor Cities and the most Major Cities on one railway score 1 each; the most Business Interests, every card bought counting whether paid, unpaid or dead, scores 1. Every player or railway tied for the best figure scores, and a player scores a railway award once for each of their railways tied for it. Nobody scores an award whose best figure is not above zero: no cash total above zero, no card bought, no railway with a Major City. (`src/rules/scoring.spec.ts`, `src/actions/endGame.spec.ts`, `src/definition/competition.spec.ts`)
- **Winning.** The most victory points wins; tied players share the win and the rank. (`src/rules/scoring.spec.ts`, `src/actions/endGame.spec.ts`)
- **Removed players at scoring.** A removed player scores no VP, and their income, cash, cards and railways count for no award, so the best figure among the players still in the game wins each one. They rank below every remaining player, a later removal above an earlier one. If nobody is left, the last player removed ranks first and wins. (`src/rules/scoring.spec.ts`, `src/actions/endGame.spec.ts`)
- **Longest run.** A railway's run is the most cubes on one path through its adjacent hexes, each cube once: a branch is left out and a loop is gone round once. Each railway is measured on its own, so two of one player's railways may tie. (`src/rules/railwayCounts.spec.ts`)
