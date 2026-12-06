import {
    RAILROAD_IDS,
    RANCH_INCOME,
    dividendPerShare,
    sharesHeld,
    type HydratedTexasPacificGameState,
    type RailroadId
} from '@tabletop/texas-pacific'

// One railroad a player holds: its certificates, and what they pay now.
export type HoldingLine = { railroadId: RailroadId; shares: number; amount: number }

export type PlayerView = {
    playerId: string
    cash: number
    lines: HoldingLine[]
    ranches: number
    ranchIncome: number
    // What the next General Dividends would pay, from the figures as they stand.
    nextDividend: number
    acting: boolean
}

// A player's card: cash, each railroad held in the table's order with what its certificates pay
// now, the Ranch markers with theirs, and the sum as the next dividend.
export function playerView(state: HydratedTexasPacificGameState, playerId: string): PlayerView {
    const player = state.getPlayerState(playerId)
    const lines = RAILROAD_IDS.flatMap((railroadId) => {
        const shares = sharesHeld(state.railroad(railroadId), playerId)
        return shares > 0
            ? [{ railroadId, shares, amount: shares * dividendPerShare(state, railroadId) }]
            : []
    })
    const ranchIncome = player.ranches * RANCH_INCOME
    return {
        playerId,
        cash: player.cash,
        lines,
        ranches: player.ranches,
        ranchIncome,
        nextDividend: lines.reduce((sum, line) => sum + line.amount, ranchIncome),
        acting: state.activePlayerIds.includes(playerId)
    }
}

// The cards' order: the turn order, starting from the viewer's own seat unless every seat is at
// this table or the viewer has none.
export function seatOrderFrom(
    turnOrder: readonly string[],
    viewerId: string | undefined,
    hotseat: boolean
): readonly string[] {
    const index = viewerId === undefined ? -1 : turnOrder.indexOf(viewerId)
    if (hotseat || index < 0) {
        return turnOrder
    }
    return [...turnOrder.slice(index), ...turnOrder.slice(0, index)]
}
