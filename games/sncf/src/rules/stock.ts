import { RAILROAD_IDS, type RailroadId } from '../data/railroads.js'
import type { HydratedSncfGameState, SncfProjectedState } from '../model/gameState.js'
import { hasSupply } from './supply.js'

// Sell and Buy Stock: how many shares one purchase takes, of a single railroad.
export type PurchaseCount = 1 | 2

// Sell and Buy Stock: after selling the railroad, some other railroad has a share in its box to
// buy; the colour just sold may not be bought back.
export function leavesABuy(state: SncfProjectedState, soldRailroadId: RailroadId): boolean {
    return RAILROAD_IDS.some(
        (railroadId) => railroadId !== soldRailroadId && hasSupply(state, railroadId)
    )
}

// Sell and Buy Stock: the colours the seat may sell, in railroad order: those it holds whose sale
// leaves a legal buy. Reads only the seat's own holdings.
export function sellableRailroads(state: HydratedSncfGameState, playerId: string): RailroadId[] {
    const player = state.getPlayerState(playerId)
    return RAILROAD_IDS.filter(
        (railroadId) => player.sharesOf(railroadId) > 0 && leavesABuy(state, railroadId)
    )
}

// Sell and Buy Stock: one or two shares of a single railroad from its box, not the colour sold this
// turn; a purchase may take the seat past the stock limit (rules-interpretations: Buying past the
// limit).
export function mayBuy(
    state: SncfProjectedState,
    railroadId: RailroadId,
    count: PurchaseCount
): boolean {
    return (
        state.trade !== undefined &&
        railroadId !== state.trade.soldRailroadId &&
        state.boxes[railroadId] >= count
    )
}

// Sell and Buy Stock: the railroads with a share to buy, in railroad order.
export function buyableRailroads(state: SncfProjectedState): RailroadId[] {
    return RAILROAD_IDS.filter((railroadId) => mayBuy(state, railroadId, 1))
}
