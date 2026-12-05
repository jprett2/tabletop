# SNCF: France & Germany rule interpretations

The implementation follows the Rio Grande Games edition of the rulebook (2024), on the France and Germany maps. The rules themselves live in the logic package's code (`src/rules`, `src/data`, and later `src/actions` and `src/stateHandlers`); this file keeps no copy of them. Code comments and spec names cite the rulebook's sections by their titles (Setup, Build Railroad Track, Sell and Buy Stock, Stock Limit, End of the Game, Germany). This file records the readings where the rulebook leaves a question open, and the implementation's own conventions, each with the specs that hold it.

## Readings

Where the rulebook is silent or could be read two ways, the code takes these readings.

- **Players.** 3 to 6, 4 by default; there is no 2-player mode. The opening draw and stock limit tables cover 3 to 6 players only. Held by `definition/info.spec.ts`.
- **Cubes.** 33 of each colour. One marks the railroad's points for the whole game and is never track or stock; on France one starts the railroad in its suburb as its first track. So a railroad's box holds 33, less the marker, its track and every share held, and the opening bag holds 31 of each colour on France and 32 on Germany. Held by `data/data.spec.ts` ("gives each railroad 33 cubes", "holds 31 cubes of each colour on France and 32 on Germany").
- **Public counts are stored.** Each player's stock is hidden, but every box and every player's total share count are in plain view. The state stores both, and every action keeps them in step, so no rule reads another player's holdings to learn them. Held by `model/gameState.spec.ts` ("keeps every box count within 0 to 32", "stores only the shares a seat holds, by railroad") and the cube accounting the specs check.
- **The Locomotive.** The first seat in the table's player order holds the Locomotive and takes the first turn. Held by `definition/initializer.spec.ts` ("gives the first seat the Locomotive and the first turn, choosing an action").
- **Scoring.** Each share scores its railroad's points, so a railroad that never entered a city scores nothing. Each share over the stock limit for the player count costs 20, and a score may fall below zero. A player may see their own score at any time: it reads only their own holdings and public counts. Held by `rules/scoring.spec.ts` ("scores the rulebook’s example", "scores 0 for every share of a railroad at 0 points", "takes 20 for each share over the limit", "scores a seat from its own holdings").
- **Ties.** Among tied players, the one whose seat comes latest counting clockwise from the Locomotive's wins; there is no shared win. Held by `rules/scoring.spec.ts` ("ranks by score, a three-way tie going to the seat latest after the Locomotive").
- **Connection.** Each new track goes in a hex adjacent, not across a heavy black line, to a hex holding that railroad's own cube; another railroad's cubes never connect it, and it never enters a hex it already holds. Any player may build any railroad: no share in it is needed. Held by `rules/placement.spec.ts` ("refuses a hex next to none of the railroad’s own track", "never connects through another railroad’s cubes", "refuses a hex the railroad already holds").
- **Picking a railroad.** Only a railroad that can place a track may be picked to build: it needs a cube in its box and at least one hex it may enter. Held by `rules/placement.spec.ts` ("does not offer a railroad with no cube in its box", "does not offer a railroad with cubes but no hex it may enter").
- **Capacity.** A rural hex holds two railroads and a city one. A Paris Suburb holds two, as a rural hex: the rulebook defines a rural hex as one with no name, and a suburb has none; a railroad's starting cube in its suburb counts as one of the two, and a suburb scores nothing. Held by `data/boardMap.spec.ts` ("holds two railroads in a rural hex, one in a city, none in Paris, two in a suburb") and `rules/placement.spec.ts` ("lets a second railroad into a suburb holding another’s start, and no third").
- **Paris is closed.** No track ever enters Paris, and it is not a city: it scores nothing. Held by `data/boardMap.spec.ts` (the capacity spec above) and `rules/placement.spec.ts` ("refuses Paris, even next to the railroad’s track").
- **Heavy black lines.** The map stores each line as a pair of hexes; the two are not adjacent for building or for any path the rules check. Held by `data/boardMap.spec.ts` ("makes hexes a heavy black line parts not adjacent, both ways") and `rules/placement.spec.ts` ("refuses a hex across a heavy black line from the railroad’s track").

## Ids and coordinates

Ids are permanent: game state stores ids only, and an id once published is never reused or renamed. They read `<kind>.<group>.<name>` in kebab case: `railroad.red`, `map.fr`, `city.fr.marseille`, `hex.fr.<col>-<drow>`.

A flat-topped map's hexes are `hex.<map>.<col>-<drow>`, columns counted from the west and `drow` the doubled row, with the same parity as the column; the neighbours of (c, d) are (c, d±2) and (c±1, d±1). A pointy-topped map's are `hex.<map>.<row>-<dcol>` the other way round. On either orientation a map's hexes are in reading order, north to south and then west to east. Paris and the six suburbs are hex kinds; the suburbs are `suburb-1` to `suburb-6`.

The hex tables of France and Germany are transcribed from the printed board into `src/data/franceMap.ts` and `src/data/germanyMap.ts`; until then each holds no hex, and the specs run on an invented fixture map (`src/testing/fixtureMap.ts`), which is never registered as a game map.

## Known deviations

None.
