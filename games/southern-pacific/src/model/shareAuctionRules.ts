import { PassableBidding, assert, assertExists, turnOrderFrom } from '@tabletop/common'
import type { RailroadId } from '../maps/types.js'
import { AuctionKind } from './auction.js'
import type { HydratedSpGameState } from './gameState.js'

// Opens an initial auction or an Offer Stock auction: open bidding clockwise from the opener,
// who bids first.
export function openShareAuction(
    state: HydratedSpGameState,
    {
        kind,
        railroadId,
        openerId
    }: {
        kind: AuctionKind.InitialAuction | AuctionKind.OfferStock
        railroadId: RailroadId
        openerId: string
    }
): string[] {
    state.auction = {
        kind,
        railroadId,
        bidding: PassableBidding.openWithoutBid(
            `${railroadId}-${state.actionCount}`,
            turnOrderFrom(state.turnManager.turnOrder, openerId)
        )
    }
    return withdrawUnableBidders(state)
}

// No auction has a minimum: the first bid may be $0, and each later bid beats the last by $1.
export function smallestBid(state: HydratedSpGameState): number {
    const auction = state.auction
    assertExists(auction, 'No auction in progress')
    const highBid = auction.bidding.highBid
    return highBid === undefined ? 0 : highBid + 1
}

// The opener of an initial auction or of Offer Stock must open, so the share always sells.
export function mayPass(state: HydratedSpGameState): boolean {
    const auction = state.auction
    assertExists(auction, 'No auction in progress')
    return auction.kind === AuctionKind.BullMarket || auction.bidding.highBid !== undefined
}

// Players who cannot afford the next bid drop out, so nobody waits on a forced pass.
export function withdrawUnableBidders(state: HydratedSpGameState): string[] {
    const auction = state.auction
    assertExists(auction, 'No auction in progress')
    assert(auction.kind !== AuctionKind.BullMarket, 'A Bull Market auction goes once around')
    const before = state.bidding().remainingPlayerIds
    auction.bidding = state
        .bidding()
        .withdrawBelow(smallestBid(state), (playerId) => state.getPlayerState(playerId).cash)
    const after = state.bidding().remainingPlayerIds
    return before.filter((playerId) => !after.includes(playerId))
}
