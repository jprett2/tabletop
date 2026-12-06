import { RULE_TABLES } from '../data/ruleTables.js'
import type { TrackCube } from '../model/gameState.js'

export type SupplyHolder = {
    readonly playerId: string
    readonly incomeMarkers: number
}

// A player's cubes are track, markers on the Loans and Income tracks, or the supply; each income
// marker past the first comes out of the supply.
export function supplyOf(track: readonly TrackCube[], player: SupplyHolder): number {
    const placed = track.filter((cube) => cube.playerId === player.playerId).length
    return RULE_TABLES.cubesPerPlayer - RULE_TABLES.loanTrackCubes - player.incomeMarkers - placed
}
