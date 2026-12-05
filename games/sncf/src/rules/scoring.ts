import { assertExists } from '@tabletop/common'
import { OVER_LIMIT_PENALTY } from '../data/limits.js'
import { stockLimit } from '../data/playerCounts.js'
import { RAILROAD_IDS } from '../data/railroads.js'
import type { SncfProjectedState } from '../model/gameState.js'
import { knownShares } from '../model/playerState.js'

function playerOf(state: SncfProjectedState, playerId: string) {
    const player = state.players.find((candidate) => candidate.playerId === playerId)
    assertExists(player, `No player ${playerId}`)
    return player
}

// Stock Limit: the shares the seat holds over the limit for the player count, read from its
// public share count.
export function overLimitCount(state: SncfProjectedState, playerId: string): number {
    const { shareCount } = playerOf(state, playerId)
    return Math.max(0, shareCount - stockLimit(state.players.length))
}

// End of the Game, Stock Limit: each share scores its railroad's points, less 20 for each share
// over the limit; a score may fall below zero (rules-interpretations: Scoring). Reads the scored
// seat's own holdings and public counts only, so a seat may see its own score at any time.
export function scoreOf(state: SncfProjectedState, playerId: string): number {
    const shares = knownShares(playerOf(state, playerId))
    const held = RAILROAD_IDS.reduce(
        (sum, railroadId) => sum + (shares[railroadId] ?? 0) * state.points[railroadId],
        0
    )
    return held - OVER_LIMIT_PENALTY * overLimitCount(state, playerId)
}

// Setup: the seats in turn order from the Locomotive's, as the turn manager holds them.
export function seatsFromLocomotive(state: SncfProjectedState): readonly string[] {
    return state.turnManager.turnOrder
}

// End of the Game: most points first; among tied seats the one latest after the Locomotive's
// comes first (rules-interpretations: Ties).
export function rankBySeatFromLocomotive(
    state: SncfProjectedState,
    scores: Readonly<Record<string, number>>
): string[] {
    const seats = seatsFromLocomotive(state)
    const scoreOfSeat = (playerId: string) => {
        const score = scores[playerId]
        assertExists(score, `No score for ${playerId}`)
        return score
    }
    return [...seats].sort(
        (a, b) => scoreOfSeat(b) - scoreOfSeat(a) || seats.indexOf(b) - seats.indexOf(a)
    )
}
