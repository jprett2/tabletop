import type { HydratedAction, MachineContext } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { AwardShare, type HydratedAwardShare, isAwardShare } from '../actions/awardShare.js'
import { NoSale } from '../actions/noSale.js'
import { HydratedPassBid, isPassBid } from '../actions/passBid.js'
import { HydratedPlaceBid, isPlaceBid } from '../actions/placeBid.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { auctionUnsold, auctionWinner } from '../model/shareAuctionRules.js'

export type AuctionAction = HydratedPlaceBid | HydratedPassBid | HydratedAwardShare

export function isAuctionAction(action: HydratedAction): action is AuctionAction {
    return isPlaceBid(action) || isPassBid(action) || isAwardShare(action)
}

export function auctionActionsFor(state: HydratedSpGameState, playerId: string): ActionType[] {
    const available: [ActionType, boolean][] = [
        [ActionType.PlaceBid, HydratedPlaceBid.canBid(state, playerId)],
        [ActionType.PassBid, HydratedPassBid.canPass(state, playerId)]
    ]
    return available.filter(([, allowed]) => allowed).map(([type]) => type)
}

// The next bidder acts; once bidding is over the share is awarded at once, or left unsold when
// nobody bid on a Bull Market offer.
export function enterAuction(context: MachineContext<HydratedSpGameState>) {
    const state = context.gameState
    if (auctionWinner(state)) {
        state.activePlayerIds = []
        context.addSystemAction(AwardShare, {})
        return
    }
    if (auctionUnsold(state)) {
        state.activePlayerIds = []
        context.addSystemAction(NoSale, {})
        return
    }
    const bidderId = state.currentBidderId()
    state.activePlayerIds = bidderId === undefined ? [] : [bidderId]
}
