import * as Type from 'typebox'
import { PassableBidding, assert, assertExists, turnOrderFrom } from '@tabletop/common'
import { RailroadId } from '../components/railroads.js'
import { ShareAuctionKind, type HydratedTexasPacificGameState } from './gameState.js'
import { addShare, findRailroad, railroadIncome, sharesSold, type BoardState } from './network.js'

export enum ProceedsTo {
    Treasury = 'Treasury',
    Bank = 'Bank'
}

export type ShareSale = Type.Static<typeof ShareSale>
export const ShareSale = Type.Object({
    railroadId: Type.Enum(RailroadId),
    kind: Type.Enum(ShareAuctionKind),
    buyerId: Type.String(),
    price: Type.Integer({ minimum: 0 }),
    proceedsTo: Type.Enum(ProceedsTo)
})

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

// Rulings, bidding: whole dollars, at least the smallest bid, never above the bidder's cash.
export function bidRefusal(amount: number, smallest: number, cash: number): string | undefined {
    if (!Number.isSafeInteger(amount)) {
        return 'Bids are whole dollars'
    }
    if (amount < smallest) {
        return `The bid must be at least $${smallest}`
    }
    return amount <= cash ? undefined : 'A bid cannot be more than your cash'
}

// Initial auctions, Stock and the T&P opening: bidding runs clockwise from the opener, who
// opens a Stock auction with a bid (rulings: Stock is a must-act Decision).
export function openShareAuction(
    state: HydratedTexasPacificGameState,
    kind: ShareAuctionKind,
    railroadId: RailroadId,
    openerId: string,
    openingBid?: number
): string[] {
    const id = `${railroadId}-${state.actionCount}`
    const seatOrder = turnOrderFrom(state.seatOrder, openerId)
    state.shareAuction = {
        kind,
        railroadId,
        bidding:
            openingBid === undefined
                ? PassableBidding.openWithoutBid(id, seatOrder)
                : PassableBidding.open(id, seatOrder, openerId, openingBid)
    }
    return withdrawUnableBidders(state)
}

export function placeShareBid(
    state: HydratedTexasPacificGameState,
    playerId: string,
    amount: number
): string[] {
    const auction = state.shareAuction
    assertExists(auction, 'No share auction in progress')
    auction.bidding = state.bidding().bid(playerId, amount)
    return withdrawUnableBidders(state)
}

export function passShareBid(state: HydratedTexasPacificGameState, playerId: string) {
    const auction = state.shareAuction
    assertExists(auction, 'No share auction in progress')
    auction.bidding = state.bidding().pass(playerId)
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

// An auction is over once nobody is left to bid: one bidder remains over the high bid, or
// everyone passed or was passed out before any bid.
export function isShareAuctionOver(state: HydratedTexasPacificGameState): boolean {
    return state.bidding().currentBidderId === undefined
}

// The highest bid buys the certificate and pays the treasury, or the bank for a railroad gone
// West (rulings: which certificates Stock may offer). A certificate nobody bids on goes to its
// opener for nothing (rulings: the free certificate); a Stock auction always has its opening bid.
export function settleShareAuction(state: HydratedTexasPacificGameState): ShareSale {
    const auction = state.shareAuction
    assertExists(auction, 'No share auction in progress')
    const bidding = state.bidding()
    const openerId = auction.bidding.auctioneerId
    if (bidding.unsold) {
        assert(auction.kind !== ShareAuctionKind.Stock, 'A Stock auction opens with a bid')
    }
    const winner =
        bidding.winner ??
        (bidding.unsold && openerId !== undefined ? { playerId: openerId, amount: 0 } : undefined)
    assertExists(winner, 'The share auction is still open')
    const railroad = state.railroad(auction.railroadId)
    const sale: ShareSale = {
        railroadId: auction.railroadId,
        kind: auction.kind,
        buyerId: winner.playerId,
        price: winner.amount,
        proceedsTo: railroad.wentWest ? ProceedsTo.Bank : ProceedsTo.Treasury
    }
    state.getPlayerState(sale.buyerId).cash -= sale.price
    if (sale.proceedsTo === ProceedsTo.Treasury) {
        railroad.treasury += sale.price
    }
    addShare(railroad, sale.buyerId)
    state.shareAuction = undefined
    return sale
}
