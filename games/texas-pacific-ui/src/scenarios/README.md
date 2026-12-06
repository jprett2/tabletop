# Texas & Pacific scenarios

The dev harness lists the JSON files in this folder under **Scenarios** (see [harness scenarios](../../../../docs/harness-scenarios.md)). Each is a game played through the engine to a position, with every action that led to it, so Undo and the history work. Most are games of four seats (Dana, Rhys, Ann and Tovah) moved by a seeded test driver; the two ties are scripted games of two seats (Dana and Rhys). `src/lib/testing/scenarios.build.ts` writes them; write them again, after a change to the state or an action, with:

```bash
cd games/texas-pacific-ui && pnpm exec vitest run --config vitest.scenarios.config.ts
```

`src/lib/model/scenarioFiles.spec.ts` checks each against the state validator, takes it back to its first action (the start the engine deals for that game and seed) and plays the players' actions again through the engine, which must reach the same position. `tests/scenarios.spec.ts` opens each in the harness.

| Scenario                  | Position                                                                                      |
| ------------------------- | --------------------------------------------------------------------------------------------- |
| **Initial auction**       | The GH&H's initial auction with a bid and a pass, waiting on a seat that did not open it      |
| **Mid game decision**     | A Decision to choose in round 3, with Stock, Ranch and Track all open                         |
| **Track build**           | A Track Decision under way: one hex built, more lit                                           |
| **Ranch five taken**      | A Decision to choose with five ranches taken and a sixth takeable, so taking it opens the T&P |
| **Texas pacific opening** | The T&P's opening auction, just opened                                                        |
| **Go west offered**       | A build under way that may Go West                                                            |
| **Gone west**             | A Decision to choose with a railroad gone West                                                |
| **General dividends**     | General Dividends just paid, three railroads or more paying, the next seat choosing           |
| **Game end**              | A finished game won on cash                                                                   |
| **Game end tiebreak**     | A finished game of two seats tied on cash, the one with fewer certificates winning            |
| **Shared win**            | A finished game of two seats tied on cash, certificates and ranches, who share the win        |
