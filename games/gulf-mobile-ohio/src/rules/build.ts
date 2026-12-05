import { assertExists } from '@tabletop/common'
import { CUBE_COST } from '../data/building.js'
import type { Building, HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { hasLegalPlacement, type BuildLimits } from './placement.js'
import { citiesReached } from './track.js'

export type FinishRefusal = 'second-city-not-reached' | 'no-cube-placed'

// A charter or Common share build spends the winning bid, its treasury for this one build.
export function treasuryOf(building: Building): number {
    assertExists(building.treasury, `A ${building.kind} build has no treasury`)
    return building.treasury
}

// Building: what the build may still spend, the treasury, or the President's own cash in a
// presidential build (rules-interpretations: Who pays for a cube).
export function moneyLeft(state: HydratedGulfMobileOhioGameState, building: Building): number {
    return building.kind === 'presidential'
        ? state.getPlayerState(building.playerId).cash
        : treasuryOf(building)
}

export function buildLimits(
    state: HydratedGulfMobileOhioGameState,
    building: Building
): BuildLimits {
    return { moneyLeft: moneyLeft(state, building), charter: building.kind === 'charter' }
}

export function canPlaceCube(state: HydratedGulfMobileOhioGameState, building: Building): boolean {
    return hasLegalPlacement(state.board, state, building.railroadId, buildLimits(state, building))
}

// Building: a charter build may stop once its railroad reaches a second city, a presidential build
// once it has placed a cube, and a Common share build at any time, none placed included
// (rules-interpretations: Building towards the second city, Common share build, Presidential
// Expansion).
export function finishRefusal(
    state: HydratedGulfMobileOhioGameState,
    building: Building
): FinishRefusal | undefined {
    switch (building.kind) {
        case 'charter':
            return citiesReached(state.board, state.track, building.railroadId).length >= 2
                ? undefined
                : 'second-city-not-reached'
        case 'presidential':
            return building.cubesPlaced > 0 ? undefined : 'no-cube-placed'
        case 'common':
            return undefined
    }
}

// A build the money left cannot add a cube to is over, and the game finishes it. With money left
// and no placement, the builder finishes it, so they may first undo a cube and try another way
// (rules-interpretations: One cube per action).
export function finishesByItself(
    state: HydratedGulfMobileOhioGameState,
    building: Building
): boolean {
    return finishRefusal(state, building) === undefined && moneyLeft(state, building) < CUBE_COST
}
