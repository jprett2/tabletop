# Rules interpretations

Where the rulebook is silent or ambiguous, the implementation makes the choices below. The rules themselves live in the logic package's code (`src/data`, `src/rules`); this file keeps no copy of them. Each choice names the spec that holds it.

## Board and cards

- **The board and the cards.** The board's hexes, with their kinds and names, and the 19 Business Interest cards are data in `src/data`, and every rule reads its figures from there. Each card names a different urban hex and none an Istanbul Approach; twelve are worth $3, five $4 and two $5. (`src/data/balkanMap.spec.ts`, `src/data/boardMap.spec.ts`)

## Hex kinds

- **Hex kinds.** Rural hexes are plain, hills or mountain. Urban hexes are Trieste, Towns, Minor Cities, Major Cities, Major Capitals and the three Istanbul Approaches. Inner Istanbul is neither: no cube may go there and it pays nothing. (`src/data/hexKinds.spec.ts`)
- **Surcharges add up.** A cube pays its hex's terrain surcharge and, if the hex already holds any cube, $1 more: a second cube in a hills hex costs $2 over the table. (`src/data/hexKinds.spec.ts`)
- **Mountains.** $2 a cube, and only one railway in the hex. (`src/data/hexKinds.spec.ts`, `src/rules/specialHexes.spec.ts`)
- **Trieste.** No cube limit. A cube there costs $1 more if the hex holds any cube, once however many it holds. Every railway reaching it gains $1. (`src/data/hexKinds.spec.ts`, `src/rules/specialHexes.spec.ts`)
- **Major Capitals.** Two cubes at most, like any hex, and both railways gain $5. (`src/data/hexKinds.spec.ts`, `src/rules/specialHexes.spec.ts`)
- **Istanbul Approaches.** Each holds two cubes, and a player may hold a cube in only one of the three. Every railway reaching one gains $7, the second in the hex included. (`src/data/hexKinds.spec.ts`, `src/rules/approach.spec.ts`)
- **City awards.** Only Towns, Minor Cities and Major Cities count for their awards; Major Capitals, Trieste and the Approaches count for none. Each railway counts its own hexes of each kind. (`src/data/hexKinds.spec.ts`, `src/rules/railwayCounts.spec.ts`)

## Information

- **Nothing is hidden.** Cash, loans, income, cards and the board are public, so the game hides nothing from any player and an exploration starts from a copy of the state. (`src/definition/definition.spec.ts`, `src/definition/exploration.spec.ts`)

## Setup

- **Start player.** The platform draws the seat order at random, and the first seat starts. Seat colours are drawn too; nothing else is random. (`src/definition/initializer.spec.ts`)
- **Players.** 3 to 5, each in a colour of their own. (`src/definition/initializer.spec.ts`)
- **Opening.** Every player starts with no cash, no loans and income $0, with their locomotive in the Expand box; the build limit is 3 and every Business Interest is on offer. (`src/definition/initializer.spec.ts`)

## Turn

- **Choosing an action.** A player chooses Start, Expand, Merge or Purchase, but not the box their locomotive sits in, and the locomotive moves there. Every locomotive starts in Expand, so nobody's first action is Expand. A player with no railway may still choose Expand or Merge and build nothing, and an insolvent player may choose any of them but can then only do nothing. (`src/actions/chooseAction.spec.ts`)

- **Turn order.** Turns go round the table in the seat order drawn at setup, passing over removed players. A round is one pass round the table: it ends when the turn comes back to a seat at or before the one that just played. A player may take back their own last action, with the steps that followed it, until the next player acts. (`src/definition/turnFlow.spec.ts`)
- **End of a turn.** After the action the player receives their income, then pays the interest on their loans, then may pay off a loan; that choice is offered only when it is possible. (`src/actions/endOfTurn.spec.ts`)
- **End of the game.** The game ends at the end of a turn after which any player has no supply cube; every player counts, a removed one included, so an Orient Express payout that takes a removed player's last cube ends it too. It also ends at the end of a turn after which fewer than two players are left in the game: the rulebook names no end for that, and a lone player at 16 loans could otherwise take empty turns forever. The awards are then scored and nobody acts again. (`src/actions/endOfTurn.spec.ts`, `src/actions/endGame.spec.ts`, `src/actions/chooseOrientExpressRoute.spec.ts`, `src/definition/competition.spec.ts`)

## Cubes

- **Cubes.** Each player has 31: one marks loans and one income from setup, so 29 are free for track. Each time income first passes $20, $40 or $60 another free cube becomes an income marker; with no free cube left, income stops at that figure. A player's supply is what is left: 29, less their track and each income marker past the first. (`src/data/ruleTables.spec.ts`, `src/model/gameState.spec.ts`, `src/rules/income.spec.ts`)

## Track

- **Railways.** A railway is a player's cubes joined through their own cubes in adjacent hexes, worked out from the cubes on the board and never stored. Another player's cube between two of them neither joins nor parts them; two colours may share a hex. (`src/rules/railways.spec.ts`)
- **One cube per player per hex.** A player never holds two cubes in one hex, so they gain a hex's income at most once. (`src/model/gameState.spec.ts`, `src/rules/railways.spec.ts`)
- **First and second.** Within a hex, the railway whose cube arrived first is first; every later one is second. (`src/rules/railways.spec.ts`)

## Building

- **Building a set.** A build is committed as one set of hexes and judged as a whole for the action chosen. The player pays its price, taking any loans needed first, the cubes go down in the order given, and income rises at once by every urban hex reached, the merge bonus and any of their own cards paid. A player may instead build nothing. (`src/actions/buildTrack.spec.ts`)
- **Start.** The new cubes form one connected group that reaches at least two urban hexes, and none of them sits next to one of the player's cubes. (`src/rules/build.spec.ts`)
- **Starting in an Istanbul Approach.** A cube enters an Approach only by a Start that places that single cube. It costs nothing, needs no second urban hex, and may sit next to the player's own railway, which it then joins; if it touches two or more of their railways, they all become one, and as it is a Start it earns no merge bonus. No other build places a cube in an Approach, and a Start that begins elsewhere may not end in one. It still takes a supply cube and counts as one cube built, so the build limit rises after that turn. The single cube and its price follow the designer's published clarification. (`src/rules/build.spec.ts`, `src/rules/price.spec.ts`, `src/rules/approach.spec.ts`)
- **Expand.** The new cubes join one of the player's railways, reach at least one urban hex, and touch none of their other railways; touching another would be a Merge. (`src/rules/build.spec.ts`)
- **Merge.** The new cubes join two or more of the player's railways into one. No urban hex is needed. A Merge adds $1 to income once, however many railways it joins, on top of any urban hexes it reaches. (`src/rules/build.spec.ts`, `src/rules/income.spec.ts`)
- **Cubes join up.** Every cube placed in one build is connected, through the player's cubes, to the railway it starts, extends or merges. (`src/rules/build.spec.ts`)
- **Build limit.** A build places at most as many cubes as the build limit shows, and no more than the player's supply holds. The limit starts at 3 and moves up one at the end of any turn in which a cube was built, whatever the action, to at most 8. (`src/rules/build.spec.ts`, `src/actions/endOfTurn.spec.ts`)
- **Insolvency.** A player at 16 loans builds no track. (`src/rules/build.spec.ts`, `src/actions/buildTrack.spec.ts`)

## Income

- **Income.** A player's income rises the moment their cube first enters an urban hex: by the hex's first figure if no cube was there yet, by its second figure otherwise. A player holds one cube in a hex, so each hex pays them once. (`src/rules/income.spec.ts`)
- **Business Interests.** A card's value is both its price and the income it pays. A face-up card pays its holder its value when they first enter its hex, and then turns face down. If its hex fills without its holder, the card turns face down and never pays. (`src/rules/income.spec.ts`, `src/actions/buildTrack.spec.ts`)
- **Buying a Business Interest.** One card a Purchase, for its value, with any loans needed. A card may be bought only if nobody holds it and its hex holds the buyer's cube or still has room for one. If the buyer already has a cube there, it pays at once and turns face down. An insolvent player buys nothing. (`src/rules/businessInterests.spec.ts`, `src/actions/purchaseInterest.spec.ts`)

## Orient Express

- **A route.** An ordered chain of different railways, of any players, from one with a cube in Trieste to one with a cube in an Istanbul Approach, each sharing a hex with the next: both have a cube in it. Cubes of different colours in adjacent hexes do not join. One railway running from Trieste to an Approach is a route on its own. Any route counts, not only the shortest. (`src/rules/orientExpress.spec.ts`)
- **Once a game.** The bonus comes with the first build after which a route joins Trieste to an Istanbul Approach, and never again. The player who built it picks the route at once, before their income step. (`src/actions/chooseOrientExpressRoute.spec.ts`)
- **The payout.** Each railway on the route raises its owner's income by $5 at once, so an owner with three railways on it gains $15, and the picker's own gain counts in that turn's income. A route reads only the track, so the railway of a player who is out of the game may be on it, and their income still rises. Railways are taken as they stand when the route is picked; a later merge or extension does not change the payout. A rise can use an owner's supply cubes as income markers, and the end check then sees an emptied supply. (`src/rules/orientExpress.spec.ts`, `src/actions/chooseOrientExpressRoute.spec.ts`)
- **The forgiven loan.** The picker's loans drop by one with no payment; with no loans, nothing happens. They may still pay off one loan later that turn. (`src/rules/money.spec.ts`, `src/actions/chooseOrientExpressRoute.spec.ts`)

## Money

- **Loans are taken as needed.** When a payment (track, a card, interest) is more than the player's cash, they take the fewest $5 loans that cover it, and no more. (`src/rules/money.spec.ts`, `src/rules/build.spec.ts`)
- **Interest.** Each loan taken to pay interest raises the interest due before it is paid, so the player takes the fewest loans that cover the interest at the new count: at 6 loans with $3, a 7th loan pays $8. (`src/rules/money.spec.ts`, `src/actions/endOfTurn.spec.ts`)
- **The loan ceiling.** No player takes a 17th loan, so a build that would need one is refused. A player below 16 loans whose interest their cash cannot cover borrows up to the 16th loan even when that still cannot cover it, then pays all they have; a player at 16 loans who cannot pay pays all they have. (`src/rules/money.spec.ts`, `src/rules/build.spec.ts`, `src/actions/endOfTurn.spec.ts`)
- **Paying off.** After interest, a player with a loan and $6 may pay $6 to clear one loan, once a turn, from cash. A player at 16 loans recovers to 15 this way. (`src/rules/money.spec.ts`, `src/actions/endOfTurn.spec.ts`)
- **Removal.** At the end of their turn, a player at 16 loans with income below $26 is out: they take no more turns, and their track stays on the board. A player at 16 loans who cannot pay their interest has income below $26, so they are out too. (`src/rules/money.spec.ts`, `src/actions/endOfTurn.spec.ts`)

## Scoring

- **Awards.** Most income scores 1 VP; most cash, less $20 for each unpaid loan, scores 2; the longest run, the most Towns, the most Minor Cities and the most Major Cities on one railway score 1 each; the most Business Interests, every card bought counting whether paid, unpaid or void, scores 1. Every player or railway tied for the best figure scores, and a player scores a railway award once for each of their railways tied for it. Nobody scores an award whose best figure is not above zero: no cash total above zero, no card bought, no railway with a Major City. (`src/rules/scoring.spec.ts`, `src/actions/endGame.spec.ts`, `src/definition/competition.spec.ts`)
- **Winning.** The most victory points wins; tied players share the win and the rank. (`src/rules/scoring.spec.ts`, `src/actions/endGame.spec.ts`)
- **Removed players at scoring.** A removed player scores no VP, and their income, cash, cards and railways count for no award, so the best figure among the players still in the game wins each one. They rank below every remaining player, a later removal above an earlier one. If nobody is left, the last player removed ranks first and wins. (`src/rules/scoring.spec.ts`, `src/actions/endGame.spec.ts`)
- **Longest run.** A railway's run is the most cubes on one path through its adjacent hexes, each cube once: a branch is left out and a loop is gone round once. Each railway is measured on its own, so two of one player's railways may tie. (`src/rules/railwayCounts.spec.ts`)
