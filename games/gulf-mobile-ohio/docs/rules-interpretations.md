# Gulf, Mobile & Ohio rule interpretations

The implementation follows the Rio Grande Games edition of the rulebook (2020) and its Franco-German Rails expansion (2022). The rules themselves live in the logic package's code (`src/rules`, `src/data`, and later `src/actions` and `src/stateHandlers`); this file keeps no copy of them. It records the readings where the rulebooks leave a question open, and the implementation's own conventions, each with the specs that hold it.

## Readings

Where the rulebooks are silent or could be read two ways, the code takes these readings.

- **Players and money.** 3 to 5 players, 4 by default; there is no 2- or 6-player mode. Each player starts with $40, $30 or $24 with 3, 4 or 5 players. The bank has no limit. Held by `definition/info.spec.ts`, `definition/initializer.spec.ts` and `data/data.spec.ts`.
- **Maps.** A game is created on one of three maps: the Southern US (the base game, and the default for a game that names none), France or Germany (the expansion). The rules are otherwise shared, the cubes and starting money included. Held by `definition/info.spec.ts` and `definition/initializer.spec.ts`.
- **Maps and their starting railroads.** The Southern US starts with eight railroads, each at its one home city; three of them (VC, M&C, GM&O) add a point to the charter bonus; Atlanta is its 2 VP city; and the first action of the game must charter South Carolina. France and Germany each start with seven railroads, one home city each, with no "+1" railroad, no forced first charter and no 2 VP city. Germany alone adds one more railroad to the starting set, drawn at random from the rest at setup. Held by `data/data.spec.ts` and `definition/initializer.spec.ts`.
- **Start player.** Drawn at random at setup; play goes clockwise from there for the whole game, with no rounds. Held by `definition/initializer.spec.ts`.
- **City victory points.** A cube placed in a city scores 1, or 2 in the 2 VP city; the home city's cube scores too. Held by `data/boardMap.spec.ts`.
