# Rules interpretations

Where the rulebook is silent or ambiguous, the implementation makes the choices below. The rules themselves live in the logic package's code (`src/data`, `src/rules`); this file keeps no copy of them. Each choice names the spec that holds it.

## Hex kinds

- **Hex kinds.** Rural hexes are plain, hills or mountain. Urban hexes are Trieste, Towns, Minor Cities, Major Cities, Major Capitals and the three Istanbul Approaches. Inner Istanbul is neither: no cube may go there and it pays nothing. (`src/data/hexKinds.spec.ts`)
- **Surcharges add up.** A cube pays its hex's terrain surcharge and, if the hex already holds any cube, $1 more: a second cube in a hills hex costs $2 over the table. (`src/data/hexKinds.spec.ts`)
- **Mountains.** $2 a cube, and only one railway in the hex. (`src/data/hexKinds.spec.ts`)
- **Trieste.** No cube limit. A cube there costs $1 more if the hex holds any cube, once however many it holds. Every railway reaching it gains $1. (`src/data/hexKinds.spec.ts`)
- **Major Capitals.** Two cubes at most, like any hex, and both railways gain $5. (`src/data/hexKinds.spec.ts`)
- **Istanbul Approaches.** Each holds two cubes, and a player may hold a cube in only one of the three. Every railway reaching one gains $7, the second in the hex included. (`src/data/hexKinds.spec.ts`)
- **City awards.** Only Towns, Minor Cities and Major Cities count for their awards; Major Capitals, Trieste and the Approaches count for none. (`src/data/hexKinds.spec.ts`)

## Setup

- **Start player.** The platform draws the seat order at random, and the first seat starts. Seat colours are drawn too; nothing else is random. (`src/definition/initializer.spec.ts`)
- **Players.** 3 to 5. (`src/definition/initializer.spec.ts`)

## Cubes

- **Cubes.** Each player has 31: one marks loans and one income from setup, so 29 are free for track. Each time income first passes $20, $40 or $60 another free cube becomes an income marker. A player's supply is what is left: 29, less their track and each income marker past the first. (`src/data/ruleTables.spec.ts`, `src/model/gameState.spec.ts`)

## Track

- **Railways.** A railway is a player's cubes joined through their own cubes in adjacent hexes, worked out from the cubes on the board and never stored. Another player's cube between two of them neither joins nor parts them; two colours may share a hex. (`src/rules/railways.spec.ts`)
- **One cube per player per hex.** A player never holds two cubes in one hex, so they gain a hex's income at most once. (`src/model/gameState.spec.ts`, `src/rules/railways.spec.ts`)
- **First and second.** Within a hex, the railway whose cube arrived first is first; every later one is second. (`src/rules/railways.spec.ts`)
