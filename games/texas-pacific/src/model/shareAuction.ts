import { PassableBidding, assertExists, turnOrderFrom } from '@tabletop/common'
import type { RailroadId } from '../components/railroads.js'
import type { HydratedTexasPacificGameState, ShareAuctionKind } from './gameState.js'
import { findRailroad, railroadIncome, sharesSold, type BoardState } from './network.js'

// Initial auctions and Stock: the minimum is the income divided by one more than the
// certificates sold, rounded up; for a railroad with none sold, its income.
export function minimumBid(board: BoardState, railroadId: RailroadId): number {
    const sold = sharesSold(findRailroad(board, railroadId))
    return Math.ceil(railroadIncome(board, railroadId) / (sold + 1))
}

// Rulings, bidding: whole dollars, each bid above the last and at least the minimum.
export function smallestBid(state: HydratedTexasPacificGameState): number {
    const auction = state.shareAuction
    assertExists(auction, 'No share auction in progress')
    const bidding = state.bidding()
    return bidding.hasBid ? bidding.highBid + 1 : minimumBid(state, auction.railroadId)
}

// Initial auctions, Stock and the T&P opening: bidding runs clockwise from the opener.
export function openShareAuction(
    state: HydratedTexasPacificGameState,
    kind: ShareAuctionKind,
    railroadId: RailroadId,
    openerId: string
): string[] {
    state.shareAuction = {
        kind,
        railroadId,
        bidding: PassableBidding.openWithoutBid(
            `${railroadId}-${state.actionCount}`,
            turnOrderFrom(state.seatOrder, openerId)
        )
    }
    return withdrawUnableBidders(state)
}

// Rulings, bidding: a player who cannot afford the next legal bid is passed out.
function withdrawUnableBidders(state: HydratedTexasPacificGameState): string[] {
    const auction = state.shareAuction
    assertExists(auction, 'No share auction in progress')
    const before = state.bidding().remainingPlayerIds
    auction.bidding = state
        .bidding()
        .withdrawBelow(smallestBid(state), (playerId) => state.getPlayerState(playerId).cash)
    const after = state.bidding().remainingPlayerIds
    return before.filter((playerId) => !after.includes(playerId))
}
