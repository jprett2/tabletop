# Iberian Railways scenarios

The dev harness lists the JSON files in this folder under **Scenarios** (see [harness scenarios](../../../../docs/harness-scenarios.md)). Each is a seeded game of the logic package's test-only table (`RandomTable` in `@tabletop/iberian-railways/testing`; never a seat, never registered) played through the engine to a position, with every action that led to it, so Undo and the history work. The seats are Dana, Rhys, Ann, Tovah and Imre, as many as the game seats, in the order the seed drew. `src/lib/testing/scenarios.build.ts` writes them; write them again, after a change to the state, an action or the board, with:

```bash
cd games/iberian-railways-ui && pnpm exec vitest run --config vitest.scenarios.config.ts
```

`src/lib/model/scenarioFiles.spec.ts` checks each against the state validator, takes it back to its first action (the start the engine deals for that game and seed) and plays the players' actions again through the engine, which must reach the same position; a position changed by hand is refused. `tests/scenarios.spec.ts` opens each in the harness. Vitest keeps transformed specs in the repository root's `node_modules/.vitest-cache` by their content, so after adding, renaming or removing a file here, clear that folder before running the spec, or it may still list the old files.

| Scenario                        | Position                                                                |
| ------------------------------- | ----------------------------------------------------------------------- |
| **First turn**                  | Four seats, the first to choose an action                               |
| **Start chosen**                | The first turn's Start chosen, its rings on the empty map               |
| **Expand under way**            | An Expand a few turns in, its rings along the player's railway          |
| **Shared city**                 | A city two players share, a seat choosing an action                     |
| **Pay off**                     | A player at the pay-off step, with loans and the money to pay one off   |
| **Purchase**                    | A Purchase chosen, with cards still open                                |
| **Merge**                       | A Merge chosen by a player with two railways or more                    |
| **Insolvent**                   | Five seats, a player at 16 loans still in the game                      |
| **Removal**                     | Five seats, the turn after a player went out                            |
| **Last cube**                   | A player down to their last supply cube, choosing an action             |
| **Game end**                    | A finished four-seat game, everyone still in                            |
| **Game end five seats removal** | A finished five-seat game with a removed player ranked below the others |

Every position sits on the board the logic package carries today, which is provisional and will
be replaced by the printed board's. When the printed board's map lands, write every scenario again with the command above; the
replay spec refuses a file the new board no longer plays to the same position.
