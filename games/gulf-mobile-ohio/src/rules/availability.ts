import type { BoardMap } from '../data/boardMap.js'
import type { HexId } from '../data/hexes.js'
import type { RailroadId } from '../data/ids.js'
import type { RailroadStates } from '../model/gameState.js'

// Making railroads available: any cube, of any railroad in any build, placed in a start city of a
// railroad not yet available makes that railroad available at once, Charter over Common
// (rules-interpretations: Availability at once). In the map's railroad order.
export function railroadsMadeAvailable(
    board: BoardMap,
    railroads: RailroadStates,
    hexId: HexId
): RailroadId[] {
    const cityId = board.cityIn(hexId)
    if (cityId === undefined) {
        return []
    }
    return board
        .railroadsStartingIn(cityId)
        .filter((railroadId) => railroads[railroadId]?.status === 'unavailable')
}

export function makeAvailable(
    railroads: RailroadStates,
    railroadIds: readonly RailroadId[]
): RailroadStates {
    const next: RailroadStates = { ...railroads }
    for (const railroadId of railroadIds) {
        next[railroadId] = { status: 'available' }
    }
    return next
}
