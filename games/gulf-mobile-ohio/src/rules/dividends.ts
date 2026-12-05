import { CHARTER_DIVIDEND, COMMON_DIVIDEND, FLIPPED_CHARTER_DIVIDEND } from '../data/dividends.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'

// Dividends: what the bank pays each player, keyed by player in turn order: $5 for each Charter
// share whose Common share is unsold, $3 for each Charter share whose Common share is sold, and $3
// for each Common share (rules-interpretations: Dividends).
export function dividendsDue(state: HydratedGulfMobileOhioGameState): Record<string, number> {
    const due: Record<string, number> = {}
    for (const playerId of state.turnManager.turnOrder) {
        due[playerId] = 0
    }
    for (const shares of Object.values(state.shares)) {
        if (shares?.charterHolderId !== undefined) {
            due[shares.charterHolderId] +=
                shares.commonHolderId === undefined ? CHARTER_DIVIDEND : FLIPPED_CHARTER_DIVIDEND
        }
        if (shares?.commonHolderId !== undefined) {
            due[shares.commonHolderId] += COMMON_DIVIDEND
        }
    }
    return due
}
