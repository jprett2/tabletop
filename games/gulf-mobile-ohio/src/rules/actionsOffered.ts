import type { RailroadId } from '../data/ids.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'

// Charter a Railroad: any railroad available, its Charter share by the board (rules-interpretations:
// Actions offered). In the map's railroad order.
export function charterableRailroadIds(state: HydratedGulfMobileOhioGameState): RailroadId[] {
    return state.board.railroads
        .map((railroad) => railroad.id)
        .filter((railroadId) => state.railroads[railroadId]?.status === 'available')
}
