# Colorado Midland rule interpretations

The implementation follows the Rio Grande Games edition of the rulebook (2024). The rules themselves live in the logic package's code (`src/rules`, `src/data`, and later `src/actions` and `src/stateHandlers`); this file keeps no copy of them. It records the readings where the rulebook leaves a question open, and the implementation's own conventions, each with the specs that hold it.

## Readings

Where the rulebook is silent or could be read two ways, the code takes these readings.

- **Players.** 3 to 5, 4 by default; there is no 2- or 6-player mode. The rulebook's deal, Mine Track and closing tables cover 3, 4 and 5 players only. Held by `definition/info.spec.ts` and `data/data.spec.ts`.
- **Sixty VP.** A player with 60 or more victory points at the end of a round ends the game. The scoring section speaks of more than 60, but the end-of-game check, which decides the end, includes 60 itself. Held by `data/data.spec.ts`.
- **Placement by placement.** A Build places one cube at a time, each judged on the board as it stands, so a railroad may extend from a cube placed earlier in the same Build, and railroads may be mixed in any order. A placement is legal when its cost is no more than the points left and the other clauses hold. The engine does not look ahead to whether the rest of the points can still be spent: a Build ends at 0 points, or when no placement fits the points left, and an order that strands points is the player's to undo and retry. Held by `rules/placement.spec.ts` (legal placements; whether any placement fits).
- **Capacity counts railroads.** A hex's limit counts the railroads in it. A large railroad holding two or three colour groups is still one railroad, with one cube at most in a hex. Held by `rules/placement.spec.ts` (capacity).
- **Connection by own track.** A new cube must be next to a hex holding the same railroad's track, from any of its colour groups. Another railroad's cube never connects it, and two hexes either side of a red side are not next to each other. Held by `data/boardMap.spec.ts` (an impassable side) and `rules/placement.spec.ts` (connection).
- **A railroad out of cubes.** A railroad whose colour groups are all on the board can build no more; its track stays and still counts. Held by `rules/placement.spec.ts` and `rules/supply.spec.ts`.
- **Claim values.** Every claim of a district prints the same victory points. The values in `data/claims.ts` are read from the rulebook's picture of the cards and are provisional until checked against the cards themselves. Held by `data/data.spec.ts`.
