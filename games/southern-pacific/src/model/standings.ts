import * as Type from 'typebox'
import { assertExists, turnOrderFrom } from '@tabletop/common'
import type { HydratedSpGameState } from './gameState.js'

export type FinalCash = Type.Static<typeof FinalCash>
export const FinalCash = Type.Object({
    playerId: Type.String(),
    cash: Type.Number()
})

// Each player's cash, in seat order; cash is the score, shares are worth nothing.
export function finalCash(state: HydratedSpGameState): FinalCash[] {
    return state.turnManager.turnOrder.map((playerId) => ({
        playerId,
        cash: state.getPlayerState(playerId).cash
    }))
}

// The players with the most cash, in seat order.
export function richestPlayerIds(state: HydratedSpGameState): string[] {
    const standings = finalCash(state)
    const most = Math.max(...standings.map((standing) => standing.cash))
    return standings
        .filter((standing) => standing.cash === most)
        .map((standing) => standing.playerId)
}

// Most cash wins. A tie goes to the Bull Market card holder when the holder is tied, else to the
// tied player nearest clockwise from the holder; nobody shares a win.
export function winnerId(state: HydratedSpGameState): string {
    const tied = richestPlayerIds(state)
    const holderId = state.bullMarketHolderId
    assertExists(holderId, 'The Bull Market card has a holder at the end of a round')
    const winner = turnOrderFrom(state.turnManager.turnOrder, holderId).find((playerId) =>
        tied.includes(playerId)
    )
    assertExists(winner, 'A tied player is in the seat order')
    return winner
}
