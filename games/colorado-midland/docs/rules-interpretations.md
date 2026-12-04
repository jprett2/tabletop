# Colorado Midland rule interpretations

The implementation follows the Rio Grande Games edition of the rulebook (2024). The rules themselves live in the logic package's code (`src/rules`, `src/data`, and later `src/actions` and `src/stateHandlers`); this file keeps no copy of them. It records the readings where the rulebook leaves a question open, and the implementation's own conventions, each with the specs that hold it.

## Readings

Where the rulebook is silent or could be read two ways, the code takes these readings.

- **Players.** 3 to 5, 4 by default; there is no 2- or 6-player mode. The rulebook's deal, Mine Track and closing tables cover 3, 4 and 5 players only. Held by `definition/info.spec.ts` and `data/data.spec.ts`.
- **Sixty VP.** A player with 60 or more victory points at the end of a round ends the game. The scoring section speaks of more than 60, but the end-of-game check, which decides the end, includes 60 itself. Held by `data/data.spec.ts`.
- **Claim values.** Every claim of a district prints the same victory points. The values in `data/claims.ts` are read from the rulebook's picture of the cards and are provisional until checked against the cards themselves. Held by `data/data.spec.ts`.
