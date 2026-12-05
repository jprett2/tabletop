import { RAILROAD_IDS, type RailroadId } from '../data/railroads.js'
import type { SncfGameState } from '../model/gameState.js'

// The cubes in a railroad's box, read from the stored count: deriving it would read every seat's
// hidden holdings (rules-interpretations: Public counts are stored).
export function boxOf(state: SncfGameState, railroadId: RailroadId): number {
    return state.boxes[railroadId]
}

// Build Railroad Track, Sell and Buy Stock: a railroad builds, and its stock is bought, only from
// cubes in its box.
export function hasSupply(state: SncfGameState, railroadId: RailroadId): boolean {
    return boxOf(state, railroadId) > 0
}

// End of the Game (France): the game ends once five boxes are empty.
export function emptyBoxCount(state: SncfGameState): number {
    return RAILROAD_IDS.filter((railroadId) => !hasSupply(state, railroadId)).length
}
