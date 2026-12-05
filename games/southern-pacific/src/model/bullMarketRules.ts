import { assertExists, turnOrderFrom } from '@tabletop/common'
import type { RailroadId } from '../maps/types.js'
import { AuctionKind } from './auction.js'
import type { HydratedSpGameState } from './gameState.js'
import { OnceAroundBidding } from './onceAroundBidding.js'
import { withdrawUnableBidders } from './shareAuctionRules.js'

// The players with the least cash, in seat order.
export function poorestPlayerIds(state: HydratedSpGameState): string[] {
    const cash = (playerId: string) => state.getPlayerState(playerId).cash
    const least = Math.min(...state.turnManager.turnOrder.map(cash))
    return state.turnManager.turnOrder.filter((playerId) => cash(playerId) === least)
}

// The poorest player takes the card. In the first Bull Market a tie goes to the tied player
// presiding over the earliest railroad in Railroad Order, else to the tied player nearest
// clockwise from the start player; later, to the tied player nearest clockwise from the holder's
// left, the holder keeping it only when no other player is tied.
export function bullMarketCardTaker(state: HydratedSpGameState): string {
    const tied = poorestPlayerIds(state)
    const holderId = state.bullMarketHolderId
    if (holderId === undefined) {
        const president = state.railroads.find(
            (railroad) => railroad.presidentId !== undefined && tied.includes(railroad.presidentId)
        )?.presidentId
        return (
            president ??
            firstOf(turnOrderFrom(state.turnManager.turnOrder, state.startPlayerId), tied)
        )
    }
    const [, ...fromLeft] = turnOrderFrom(state.turnManager.turnOrder, holderId)
    return firstOf([...fromLeft, holderId], tied)
}

function firstOf(order: readonly string[], tied: readonly string[]): string {
    const playerId = order.find((candidate) => tied.includes(candidate))
    assertExists(playerId, 'A tied player is in the seat order')
    return playerId
}

// Each player, clockwise from the card holder, offers a share or passes once; there is nothing
// to offer once every share is held.
export function bullMarketOffererId(state: HydratedSpGameState): string | undefined {
    const bullMarket = state.bullMarket
    const holderId = state.bullMarketHolderId
    if (bullMarket === undefined || holderId === undefined || !anyUnsoldShare(state)) {
        return undefined
    }
    return turnOrderFrom(state.turnManager.turnOrder, holderId).find(
        (playerId) => !bullMarket.actedPlayerIds.includes(playerId)
    )
}

export function anyUnsoldShare(state: HydratedSpGameState): boolean {
    return state.railroads.some((railroad) => state.unsoldShares(railroad.id) > 0)
}

// Bidding goes once around from the offerer's left, the offerer bidding last.
export function openBullMarketAuction(
    state: HydratedSpGameState,
    railroadId: RailroadId,
    offererId: string
): string[] {
    state.auction = {
        kind: AuctionKind.BullMarket,
        railroadId,
        bidding: OnceAroundBidding.open(
            `${railroadId}-${state.actionCount}`,
            state.turnManager.turnOrder,
            offererId
        )
    }
    return withdrawUnableBidders(state)
}
