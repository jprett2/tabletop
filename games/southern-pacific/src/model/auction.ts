import * as Type from 'typebox'
import { OnceAroundAuction, SimpleAuction } from '@tabletop/common'
import { RailroadId } from '../maps/types.js'

export enum AuctionKind {
    InitialAuction = 'InitialAuction',
    OfferStock = 'OfferStock',
    BullMarket = 'BullMarket'
}

// The opener is the bidding's auctioneer. Initial and Offer Stock auctions are open bidding;
// a Bull Market auction goes once around from the offerer's left, the offerer last.
export type ShareAuction = Type.Static<typeof ShareAuction>
export const ShareAuction = Type.Object({
    kind: Type.Enum(AuctionKind),
    railroadId: Type.Enum(RailroadId),
    bidding: Type.Union([SimpleAuction, OnceAroundAuction])
})
