# Gulf, Mobile & Ohio rule interpretations

The implementation follows the Rio Grande Games edition of the rulebook (2020) and its Franco-German Rails expansion (2022). The rules themselves live in the logic package's code (`src/rules`, `src/data`, and later `src/actions` and `src/stateHandlers`); this file keeps no copy of them. It records the readings where the rulebooks leave a question open, and the implementation's own conventions, each with the specs that hold it.

## Readings

Where the rulebooks are silent or could be read two ways, the code takes these readings.

- **Players and money.** 3 to 5 players, 4 by default; there is no 2- or 6-player mode. Held by `definition/info.spec.ts` and `definition/initializer.spec.ts`.
- **Maps.** A game is created on one of three maps: the Southern US (the base game, and the default for a game that names none), France or Germany (the expansion). The rules are otherwise shared. Held by `definition/info.spec.ts` and `definition/initializer.spec.ts`.
- **Start player.** Drawn at random at setup; play goes clockwise from there for the whole game, with no rounds. Held by `definition/initializer.spec.ts`.
