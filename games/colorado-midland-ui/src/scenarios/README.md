# Colorado Midland scenarios

The dev harness lists the JSON files in this folder under **Scenarios** (see [harness scenarios](../../../../docs/harness-scenarios.md)). Each is a game of scripted seats (Dana, Rhys, Ann, Tovah and Imre, as many as it seats) played through the engine to a position, with every action that led to it, so Undo and the history work. `src/lib/testing/scenarios.build.ts` writes them; write them again, after a change to the state or an action, with:

```bash
cd games/colorado-midland-ui && pnpm exec vitest run --config vitest.scenarios.config.ts
```

`src/lib/model/scenarioFiles.spec.ts` checks each against the state validator, takes it back to its first action (the start the engine deals for that game, its seed and its seats) and plays the players' actions again through the engine, which must reach the same position. `tests/scenarios.spec.ts` opens each in the harness. Vitest keeps transformed specs in `node_modules/.vitest-cache` by their content, so after adding, renaming or removing a file here, clear that folder before running the spec, or it may still list the old files.

| Scenario                            | Position                                                                       |
| ----------------------------------- | ------------------------------------------------------------------------------ |
| **First build**                     | Round 1's first Build: four seats, the First Player with five points to spend  |
| **Pass entry**                      | A cube just built into a pass                                                  |
| **Full city**                       | A city with no room left, a seat choosing an action                            |
| **Takeover**                        | A railroad's last cube placed, its placer to take over a colour group or not   |
| **Shut down**                       | A mine just shut down and its replacement placed                               |
| **Refill**                          | Five seats at a round's end: one refill placed, the next seat choosing a claim |
| **Game end sixty vp**               | A finished game, ended with a player at 60 VP or more                          |
| **Game end empty holdings**         | A finished game, ended with a player's Holdings empty                          |
| **Game end could not spend**        | A finished game, ended with a Build that could not spend its points            |
| **Game end every district reached** | A finished game, ended with a railroad in every district                       |
