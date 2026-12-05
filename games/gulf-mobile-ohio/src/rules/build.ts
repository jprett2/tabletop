import { assertExists } from '@tabletop/common'
import type { Building, HydratedGulfMobileOhioGameState } from '../model/gameState.js'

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
