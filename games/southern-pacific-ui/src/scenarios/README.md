# Southern Pacific scenarios

The dev harness lists the JSON files in this folder under **Scenarios** (see [harness scenarios](../../../../docs/harness-scenarios.md)). Each is a game of four scripted seats (Dana, Rhys, Ann and Tovah) played through the engine to a position, with every action that led to it, so Undo and the history work. `src/lib/testing/scenarioPositions.ts` names the positions and `src/lib/testing/scenarios.build.ts` writes them; write them again, after a change to the state or an action, with:

```bash
cd games/southern-pacific-ui && pnpm exec vitest run --config vitest.scenarios.config.ts
pnpm exec prettier --write src/scenarios
```

Vitest keeps the folder's file list from its last run in its module cache, so after adding or renaming a scenario run `pnpm exec vitest --clearCache` before the unit tests.

`src/lib/model/scenarioFiles.spec.ts` checks each against the state validator and its position, takes it back to its first action (the start the engine deals for that game and seed) and plays the players' actions again through the engine, which must reach the same position. `tests/scenarios.spec.ts` opens each in the harness at 1280 and 390 px.

| Scenario                      | Position                                                                                |
| ----------------------------- | --------------------------------------------------------------------------------------- |
| **Initial auction**           | The MKT's initial auction with a bid and a pass, waiting on a seat that did not open it |
| **Free first link**           | The MKT's free first link to build, out of McAlester                                    |
| **Offer stock**               | A President in round two or later choosing to offer a share or skip                     |
| **Offer stock auction**       | An Offer Stock auction: another seat has bid, and the President is to bid               |
| **Offer stock new president** | An Offer Stock auction just won by a seat that became President, now building           |
| **Building with rings**       | Building in round two or later, with links both to build and to buy                     |
| **Sale offer**                | An offer for a link, waiting on the selling railroad's President                        |
| **Sale counter**              | A counter-offer, waiting on the buying railroad's President                             |
| **Pay dividends**             | Paying dividends to three holders or more                                               |
| **Bull market offer**         | The Bull Market's first offer, by the card's holder                                     |
| **Bull market auction**       | A Bull Market share once around, with bids in and seats still to bid                    |
| **Bull market unbid**         | The next Bull Market offer, just after a share nobody bid on stayed unsold              |
| **Game end cubes**            | A finished game, ended with a railroad out of cubes                                     |
| **Game end shares**           | A finished game, ended with every share held                                            |
