import type { BoardMap } from '../data/boardMap.js'
import type { RailroadId } from '../data/ids.js'
import type { MapRules } from '../data/maps.js'
import type { RailroadStates, ShareStates } from '../model/gameState.js'

// The railroads a map's extra random starter is drawn from: every railroad outside its starting
// set, in the map's order.
export function extraStarterPool(board: BoardMap): RailroadId[] {
    return board.railroads.filter((railroad) => !railroad.starting).map((railroad) => railroad.id)
}

// Setup: the starting set is available, every other railroad not yet; a map that adds a random
// starter draws one more from the rest (rules-interpretations: Maps and their starting railroads).
export function initialRailroads(
    board: BoardMap,
    rules: Pick<MapRules, 'extraRandomStarter'>,
    random: () => number
): RailroadStates {
    const extra = rules.extraRandomStarter ? drawExtraStarter(board, random) : undefined
    const railroads: RailroadStates = {}
    for (const railroad of board.railroads) {
        railroads[railroad.id] = {
            status: railroad.starting || railroad.id === extra ? 'available' : 'unavailable'
        }
    }
    return railroads
}

// Setup: no share is sold, and each Charter lies on its $5 side.
export function initialShares(board: BoardMap): ShareStates {
    const shares: ShareStates = {}
    for (const railroad of board.railroads) {
        shares[railroad.id] = { charterFlipped: false }
    }
    return shares
}

function drawExtraStarter(board: BoardMap, random: () => number): RailroadId | undefined {
    const pool = extraStarterPool(board)
    return pool.length > 0 ? pool[Math.floor(random() * pool.length)] : undefined
}
