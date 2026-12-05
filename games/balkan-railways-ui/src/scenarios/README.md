# Balkan Railways scenarios

The dev harness lists the JSON files in this folder under **Scenarios** (see [harness scenarios](../../../../docs/harness-scenarios.md)). Each is a seeded game of the logic package's test-only table (`RandomTable` in `@tabletop/balkan-railways/testing`; never a seat, never registered) played through the engine to a position, with every action that led to it, so Undo and the history work. The seats are Dana, Rhys, Ann, Tovah and Imre, as many as the game seats, in the order the seed drew. `src/lib/testing/scenarios.build.ts` writes them; write them again, after a change to the state, an action or the board, with:

```bash
cd games/balkan-railways-ui && pnpm exec vitest run --config vitest.scenarios.config.ts
```

`src/lib/model/scenarioFiles.spec.ts` checks each against the state validator, takes it back to its first action (the start the engine deals for that game and seed) and plays the players' actions again through the engine, which must reach the same position; a position changed by hand is refused. `tests/scenarios.spec.ts` opens each in the harness. Vitest keeps transformed specs in the repository root's `node_modules/.vitest-cache` by their content, so after adding, renaming or removing a file here, clear that folder before running the spec, or it may still list the old files.

| Scenario                        | Position                                                                          |
| ------------------------------- | --------------------------------------------------------------------------------- |
| **First turn**                  | Four seats, the first to choose an action                                         |
| **Start under way**             | Round 4 or later, a Start chosen, its rings on the map                            |
| **Shared city**                 | A city two players share, a seat choosing an action                               |
| **Merge**                       | A Merge chosen by a player with two railways or more                              |
| **Lone approach start**         | A Start just built as one cube in an Approach, its builder at the pay-off step    |
| **Orient express pick**         | The build that first joined Trieste to an Approach, its builder to pick the route |
| **Orient express claimed**      | The route claimed, the next seat to choose an action                              |
| **Insolvent**                   | Five seats, a player at 16 loans still in the game                                |
| **Removal**                     | Five seats, the turn after a player went out                                      |
| **Last cube**                   | A player down to their last supply cube, choosing an action                       |
| **Game end**                    | A finished four-seat game, everyone still in                                      |
| **Game end five seats removal** | A finished five-seat game with a removed player ranked below the others           |
