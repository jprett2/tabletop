import * as Type from 'typebox'
import { RailroadId } from '../components/railroads.js'
import type { HydratedTexasPacificGameState } from './gameState.js'
import { sharesHeld } from './network.js'

export type DividendPayout = Type.Static<typeof DividendPayout>
export const DividendPayout = Type.Object({
    playerId: Type.String(),
    railroadId: Type.Enum(RailroadId),
    shares: Type.Integer({ minimum: 1 }),
    amount: Type.Integer({ minimum: 0 })
})

// General Dividends and Go West: the bank pays every holder the dividend for each certificate
// held; the railroad's treasury is untouched.
export function payShareholders(
    state: HydratedTexasPacificGameState,
    railroadId: RailroadId,
    perShare: number
): DividendPayout[] {
    const railroad = state.railroad(railroadId)
    const payouts = state.seatOrder
        .map((playerId) => ({ playerId, shares: sharesHeld(railroad, playerId) }))
        .filter(({ shares }) => shares > 0)
        .map(({ playerId, shares }) => ({
            playerId,
            railroadId,
            shares,
            amount: perShare * shares
        }))
    for (const payout of payouts) {
        state.getPlayerState(payout.playerId).cash += payout.amount
    }
    return payouts
}
