import {
    CUBES_PER_RAILROAD,
    MARKERS_PER_RAILROAD,
    RAILROAD_IDS,
    type RailroadId
} from '../data/railroads.js'
import type { SncfProjectedState } from '../model/gameState.js'
import { trackCount } from './track.js'

// The cubes in a railroad's box, read from the stored count: deriving it would read every seat's
// hidden holdings (rules-interpretations: Public counts are stored).
export function boxOf(state: SncfProjectedState, railroadId: RailroadId): number {
    return state.boxes[railroadId]
}

// Build Railroad Track, Sell and Buy Stock: a railroad builds, and its stock is bought, only from
// cubes in its box.
export function hasSupply(state: SncfProjectedState, railroadId: RailroadId): boolean {
    return boxOf(state, railroadId) > 0
}

// End of the Game (France): the game ends once five boxes are empty.
export function emptyBoxCount(state: SncfProjectedState): number {
    return RAILROAD_IDS.filter((railroadId) => !hasSupply(state, railroadId)).length
}

// Components: the shares of a railroad the seats hold between them, a public count: each of its
// cubes is its marker, in its box, on the map or held (rules-interpretations: Cubes).
export function sharesHeld(state: SncfProjectedState, railroadId: RailroadId): number {
    return (
        CUBES_PER_RAILROAD -
        MARKERS_PER_RAILROAD -
        boxOf(state, railroadId) -
        trackCount(state.track, railroadId)
    )
}
