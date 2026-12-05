import { PassableBidding, assertExists, turnOrderFrom } from '@tabletop/common'
import type { RailroadId } from '../data/ids.js'
import type { HydratedGulfMobileOhioGameState, ShareKind } from '../model/gameState.js'

// An auction: the current player opens, bidding $0 or more, and bidding runs clockwise from them;
// each player still in raises by $1 or more or drops out for good, and the last one in wins
// (rules-interpretations: Auction order).
export function openShareAuction(
    state: HydratedGulfMobileOhioGameState,
    { railroadId, share, openerId }: { railroadId: RailroadId; share: ShareKind; openerId: string }
) {
    const seatOrder = turnOrderFrom(state.turnManager.turnOrder, openerId)
    state.auction = {
        railroadId,
        share,
        bidding: PassableBidding.openWithoutBid(`${railroadId}-${state.actionCount}`, seatOrder)
    }
}

// The least the next bid may be: $0 to open, then $1 over the high bid.
export function minimumBid(bidding: PassableBidding): number {
    return bidding.hasBid ? bidding.highBid + 1 : 0
}

// A bid is never more than the bidder's cash, and a player whose cash cannot beat the high bid
// drops out at once (rules-interpretations: Bid limit). Returns the players dropped that way.
export function placeShareBid(
    state: HydratedGulfMobileOhioGameState,
    playerId: string,
    amount: number
): string[] {
    const auction = state.auction
    assertExists(auction, 'No share is up for auction')
    auction.bidding = state.bidding().bid(playerId, amount)
    const before = state.bidding().remainingPlayerIds
    auction.bidding = state
        .bidding()
        .withdrawBelow(
            minimumBid(state.bidding()),
            (bidderId) => state.getPlayerState(bidderId).cash
        )
    const after = state.bidding().remainingPlayerIds
    return before.filter((bidderId) => !after.includes(bidderId))
}

// Dropping out is final for this auction.
export function dropOutOfAuction(state: HydratedGulfMobileOhioGameState, playerId: string) {
    const auction = state.auction
    assertExists(auction, 'No share is up for auction')
    auction.bidding = state.bidding().pass(playerId)
}
