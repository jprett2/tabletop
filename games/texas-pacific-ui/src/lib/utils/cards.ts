import {
    cubesLeft,
    dividendPerShare,
    hexIncome,
    railroadDefinition,
    isOpen,
    railroadIncome,
    sharesHeld,
    sharesLeft,
    type HydratedTexasPacificGameState,
    type RailroadId
} from '@tabletop/texas-pacific'

export type Holding = { playerId: string; shares: number }

export type CardView = {
    railroadId: RailroadId
    open: boolean
    wentWest: boolean
    treasury: number
    income: number
    // What a certificate would pay now; none while no certificate is held.
    dividend: number | undefined
    cubesLeft: number
    // Each holder with their certificates, in seat order.
    holders: Holding[]
    unsold: number
}

export function cardView(state: HydratedTexasPacificGameState, railroadId: RailroadId): CardView {
    const railroad = state.railroad(railroadId)
    const open = isOpen(state, railroadId)
    const holders = state.players
        .map((player) => ({
            playerId: player.playerId,
            shares: sharesHeld(railroad, player.playerId)
        }))
        .filter((holding) => holding.shares > 0)
    return {
        railroadId,
        open,
        wentWest: railroad.wentWest,
        treasury: railroad.treasury,
        // Before it opens, the T&P shows the income it opens at.
        income: open
            ? railroadIncome(state, railroadId)
            : hexIncome(railroadDefinition(railroadId).startHexId),
        dividend: holders.length > 0 ? dividendPerShare(state, railroadId) : undefined,
        cubesLeft: cubesLeft(railroad),
        holders,
        unsold: sharesLeft(railroad)
    }
}

// The certificates line's one accessible name: "Certificates: Rhys 2, Ann 1, 3 left", or
// "…, all sold".
export function certificatesName(view: CardView, nameOf: (playerId: string) => string): string {
    const holdings = view.holders.map((holder) => `${nameOf(holder.playerId)} ${holder.shares}`)
    const left = view.unsold > 0 ? `${view.unsold} left` : 'all sold'
    return `Certificates: ${[...holdings, left].join(', ')}`
}
