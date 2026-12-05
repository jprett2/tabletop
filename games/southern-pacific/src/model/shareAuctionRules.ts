import * as Type from 'typebox'
import {
    PassableBidding,
    assert,
    assertExists,
    turnOrderFrom,
    type BiddingWinner
} from '@tabletop/common'
import { RailroadId } from '../maps/types.js'
import { AuctionKind } from './auction.js'
import type { HydratedSpGameState } from './gameState.js'
import { addShareholder } from './shares.js'

// A share sold at auction: who bought it, for how much, and whether the sale moved the
// Presidency, and from whom.
export type ShareSale = Type.Static<typeof ShareSale>
export const ShareSale = Type.Object({
    railroadId: Type.Enum(RailroadId),
    kind: Type.Enum(AuctionKind),
    buyerId: Type.String(),
    price: Type.Number(),
    becamePresident: Type.Boolean(),
    formerPresidentId: Type.Optional(Type.String())
})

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

export function currentBidderId(state: HydratedSpGameState): string | undefined {
    return state.bidding().currentBidderId
}

export function placeShareBid(
    state: HydratedSpGameState,
    playerId: string,
    amount: number
): string[] {
    const auction = state.auction
    assertExists(auction, 'No auction in progress')
    auction.bidding = state.bidding().bid(playerId, amount)
    return withdrawUnableBidders(state)
}

export function passShareBid(state: HydratedSpGameState, playerId: string) {
    const auction = state.auction
    assertExists(auction, 'No auction in progress')
    auction.bidding = state.bidding().pass(playerId)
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

// The winning bid once bidding is over; undefined while it goes on.
export function auctionWinner(state: HydratedSpGameState): BiddingWinner | undefined {
    return state.bidding().winner
}

// The winner pays the bid into the railroad's treasury and takes the share; the Presidency
// moves if they now hold more shares than the President.
export function awardShare(state: HydratedSpGameState): ShareSale {
    const auction = state.auction
    assertExists(auction, 'No auction in progress')
    const winner = auctionWinner(state)
    assertExists(winner, 'The auction has no winner yet')
    const railroad = state.railroad(auction.railroadId)
    const formerPresidentId = railroad.presidentId
    state.getPlayerState(winner.playerId).cash -= winner.amount
    railroad.treasury += winner.amount
    const becamePresident = addShareholder(railroad, winner.playerId)
    state.auction = undefined
    return {
        railroadId: auction.railroadId,
        kind: auction.kind,
        buyerId: winner.playerId,
        price: winner.amount,
        becamePresident,
        ...(becamePresident && formerPresidentId !== undefined ? { formerPresidentId } : {})
    }
}
