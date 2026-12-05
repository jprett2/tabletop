import type { GameProgress, GameProgression } from '@tabletop/common'
import { RULE_TABLES } from '../data/ruleTables.js'
import type { BalkanRailwaysGameState } from '../model/gameState.js'
import { supplyOf } from '../rules/supply.js'

const FREE_CUBES =
    RULE_TABLES.cubesPerPlayer - RULE_TABLES.loanTrackCubes - RULE_TABLES.startingIncomeMarkers

// The game ends once a supply is empty, so it has come as far as the player who has placed the
// most of their free cubes, as track or income markers. The label adds the Orient Express once
// it is claimed. The end has begun once a supply is empty, and the game is complete once it has
// ended, an end with fewer than two players left included.
export class BalkanRailwaysProgression implements GameProgression<BalkanRailwaysGameState> {
    progress(state: BalkanRailwaysGameState): GameProgress {
        const fewest = Math.min(...state.players.map((player) => supplyOf(state.track, player)))
        const placed = FREE_CUBES - fewest
        const cubes = placed + ' of ' + FREE_CUBES + ' cubes placed'
        const label = state.orientExpress ? cubes + ' · Orient Express claimed' : cubes
        return fewest === 0 || state.result !== undefined
            ? { fraction: 1, label, final: true }
            : { fraction: placed / FREE_CUBES, label }
    }
}
