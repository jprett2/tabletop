import {
    MachineContext,
    assertExists,
    type HydratedAction,
    type MachineStateHandler
} from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { AwardShare, HydratedAwardShare, isAwardShare } from '../actions/awardShare.js'
import { HydratedPassBid, isPassBid } from '../actions/passBid.js'
import { HydratedPlaceBid, isPlaceBid } from '../actions/placeBid.js'
import type { HydratedTexasPacificGameState } from '../model/gameState.js'
import { isShareAuctionOver } from '../model/shareAuction.js'
import { afterSale } from './flow.js'

type BiddingAction = HydratedPlaceBid | HydratedPassBid | HydratedAwardShare

export class ShareBiddingStateHandler implements MachineStateHandler<
    BiddingAction,
    HydratedTexasPacificGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedTexasPacificGameState>
    ): action is BiddingAction {
        return isPlaceBid(action) || isPassBid(action) || isAwardShare(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedTexasPacificGameState>
    ): ActionType[] {
        const state = context.gameState
        const available: [ActionType, boolean][] = [
            [ActionType.PlaceBid, HydratedPlaceBid.canBid(state, playerId)],
            [ActionType.PassBid, HydratedPassBid.canPass(state, playerId)]
        ]
        return available.filter(([, allowed]) => allowed).map(([type]) => type)
    }

    // Rulings, bidding and the free certificate: once nobody is left to bid, even when every
    // bidder was passed out as unable, the certificate is awarded.
    enter(context: MachineContext<HydratedTexasPacificGameState>) {
        const state = context.gameState
        if (isShareAuctionOver(state)) {
            state.activePlayerIds = []
            context.addSystemAction(AwardShare, {})
            return
        }
        const bidderId = state.bidding().currentBidderId
        assertExists(bidderId, 'An open share auction has a bidder')
        state.activePlayerIds = [bidderId]
    }

    onAction(
        action: BiddingAction,
        context: MachineContext<HydratedTexasPacificGameState>
    ): MachineState {
        if (!isAwardShare(action)) {
            return MachineState.ShareBidding
        }
        const sale = action.metadata?.sale
        assertExists(sale, 'Awarding a certificate records its sale')
        return afterSale(context.gameState, sale)
    }
}
