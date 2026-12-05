# Gulf, Mobile & Ohio scenarios

The dev harness lists the JSON files in this folder under **Scenarios**. Each is a game of scripted seats (Dana, Rhys, Ann, Tovah and Imre, as many as it seats) played through the engine on the large test board to a position, with every action that led to it, so Undo and the history work. `src/lib/testing/scenarios.build.ts` writes them; write them again, after a change to the state or an action, with:

```bash
cd games/gulf-mobile-ohio-ui && pnpm exec vitest run --config vitest.scenarios.config.ts
```

`src/lib/model/scenarioFiles.spec.ts` checks each against the state validator and its position, deals its start again and plays the players' actions through the engine, which must reach the same table. `tests/scenarios.spec.ts` opens each in the harness at 1280 and 390 px. Vitest keeps transformed specs in `node_modules/.vitest-cache` by their content, so after adding, renaming or removing a file here, clear that folder before running the spec.

| Scenario                | Position                                                                      |
| ----------------------- | ----------------------------------------------------------------------------- |
| **First action**        | Turn 1: the forced first charter                                              |
| **Action choice**       | A turn with all four actions on offer                                         |
| **Charter auction**     | A Charter auction: two bids in and a seat out                                 |
| **Common auction**      | A Common share auction under way                                              |
| **Colour choice**       | A charter whose colour is tied                                                |
| **Home choice**         | A charter whose home city is the President's choice                           |
| **Charter build**       | A charter build with cubes placed and rings to choose from                    |
| **Common build finish** | A Common share's build with a cube placed and Finish build alone left         |
| **Presidential build**  | A presidential build with rings to choose from                                |
| **Dividends paid**      | Dividends just paid, the next player choosing an action                       |
| **Waiting view**        | A turn under way; the harness's Non-active view shows it to a seat not to act |
| **Cancelled charter**   | A charter just cancelled                                                      |
| **Six colours end**     | A game ended with all six colours on the map                                  |
| **All passed end**      | A game ended with every player passing in a row                               |
| **Five seats**          | Five seats choosing an action                                                 |
| **Three seats**         | Three seats choosing an action                                                |

Together they hold every state a game rests in: choosing an action, bidding, choosing a colour, choosing a home city, building, and ended. Paying dividends and ending the game pass within the move that reaches them.
