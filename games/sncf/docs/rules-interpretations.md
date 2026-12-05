# SNCF: France & Germany rule interpretations

The implementation follows the Rio Grande Games edition of the rulebook (2024), on the France and Germany maps. The rules themselves live in the logic package's code (`src/rules`, `src/data`, and later `src/actions` and `src/stateHandlers`); this file keeps no copy of them. Code comments and spec names cite the rulebook's sections by their titles (Setup, Build Railroad Track, Sell and Buy Stock, Stock Limit, End of the Game, Germany). This file records the readings where the rulebook leaves a question open, and the implementation's own conventions, each with the specs that hold it.

## Readings

Where the rulebook is silent or could be read two ways, the code takes these readings.

- **Players.** 3 to 6, 4 by default; there is no 2-player mode. The opening draw and stock limit tables cover 3 to 6 players only. Held by `definition/info.spec.ts`.

## Known deviations

None.
