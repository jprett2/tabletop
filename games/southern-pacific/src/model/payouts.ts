import * as Type from 'typebox'
import type { RailroadId } from '../maps/types.js'
import type { HydratedSpGameState } from './gameState.js'

export type Payout = Type.Static<typeof Payout>
export const Payout = Type.Object({
    playerId: Type.String(),
    amount: Type.Number()
})

// Pays each player the dividend for every share of the railroad they hold, from its treasury;
// unsold shares are paid nothing.
export function payShareholders(
    state: HydratedSpGameState,
    railroadId: RailroadId,
    perShare: number
): Payout[] {
    const railroad = state.railroad(railroadId)
    return state.players.map((player) => {
        const amount = perShare * state.sharesHeld(railroadId, player.playerId)
        player.cash += amount
        railroad.treasury -= amount
        return { playerId: player.playerId, amount }
    })
}
