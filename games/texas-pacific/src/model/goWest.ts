import { isWestHex } from '../components/map.js'
import type { TrackDecision } from './gameState.js'
import { findRailroad, type BoardState } from './network.js'

// Go West (rulings: when Go West may be declared): right after a build into a West hex, in the
// same Track Decision, or at any point of a later Track Decision for a railroad that already
// held a West hex when the decision began.
export function goWestOpen(board: BoardState, decision: TrackDecision): boolean {
    const track = findRailroad(board, decision.railroadId).track
    const heldBefore = track.filter((hexId) => !decision.built.includes(hexId))
    const lastBuilt = decision.built.at(-1)
    return heldBefore.some(isWestHex) || (lastBuilt !== undefined && isWestHex(lastBuilt))
}
