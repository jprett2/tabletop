# SNCF scenarios

The dev harness lists these under **Scenarios**; loading one again starts it over. The menu names each file by its slug with the first letter capitalised. Each is a position reached by legal play on the fixture France or Germany: `src/lib/testing/scenarios.ts` plays a four-seat game on the scenario's map through the engine with the engine's spec driver (or, for the end, a short script) and cuts it at the first position its recipe asks for. `scenarios.spec.ts` writes the files, fails when one drifts, checks each against the canonical schema, opens it in a session, and replays the players' actions from the engine's own setup to the same state. After changing a recipe, the state or an action, run `pnpm exec vitest run -u src/lib/testing/scenarios.spec.ts`. The seats are Dana, Rhys, Ann and Tovah, in turn order; Dana holds the Locomotive. When the boards are transcribed, write the files again on the real maps.

## Opening turn

The game's first turn. Dana chooses an action: every railroad can build (all six gold in the Railroads panel), and she may sell any colour she drew. Every other seat shows "Holdings hidden".

## Shared hex build

A build in progress with two track or more placed. One of the ringed hexes is a rural hex another railroad already holds; End build and Undo show.

## Sale and purchase

A sale awaiting its buy: the buy row of split buttons, the colour just sold greyed, Undo shown.

## Empty box

A choice of action with at least one empty box. Some railroads can build and some cannot: the Railroads panel edges the first in gold, and an empty box reads "Empty".

## Sealed suburb

A build whose last track entered a city, so the band shows the city's gain. A hex beside the building railroad's track is left unringed because a track there would cut another railroad off.

## Last turn

The game's last turn, in round 4: Yellow can enter Marseille with its first track. Building it there and ending the build ends the game (the smoke test does this).

## End with a penalty

The end. Every seat's holdings are revealed; Tovah ends two shares over the limit, and two seats tie at the top, the later seat after the Locomotive winning.

## Germany opening turn

Germany's first turn. No railroad is on the map, so Dana may only start one: the action row shows the Start group alone. Picking a railroad rings the cities it may start in.

## Germany start or build

A later choice on Germany: some railroads may start, some may build, and the seat on the clock may sell. The row shows Start, Build and Sell one, and the Railroads panel edges only the buildable railroads in gold.

## Germany end

The end of a Germany game: every purple city holds a railroad. Every seat's holdings are revealed.
