import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { isAwardShare } from '../actions/awardShare.js'
import { HydratedOfferStock, isOfferStock } from '../actions/offerStock.js'
import { HydratedSkipStep, isSkipStep } from '../actions/skipStep.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import {
    type AuctionAction,
    auctionActionsFor,
    enterAuction,
    isAuctionAction
} from './auctionTurn.js'
import { activateTurnPlayer, followOperatingPresident } from './flow.js'

type OfferingAction = HydratedOfferStock | HydratedSkipStep | AuctionAction

// The President offers a share or skips; an offered share's auction runs in this state too.
export class OfferingStockStateHandler implements MachineStateHandler<
    OfferingAction,
    HydratedSpGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedSpGameState>
    ): action is OfferingAction {
        return context.gameState.auction === undefined
            ? isOfferStock(action) || isSkipStep(action)
            : isAuctionAction(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedSpGameState>
    ): ActionType[] {
        const state = context.gameState
        if (state.auction !== undefined) {
            return auctionActionsFor(state, playerId)
        }
        const available: [ActionType, boolean][] = [
            [ActionType.OfferStock, HydratedOfferStock.canOffer(state, playerId)],
            [ActionType.SkipStep, HydratedSkipStep.canSkip(state, playerId)]
        ]
        return available.filter(([, allowed]) => allowed).map(([type]) => type)
    }

    enter(context: MachineContext<HydratedSpGameState>) {
        const state = context.gameState
        if (state.auction !== undefined) {
            enterAuction(context)
            return
        }
        activateTurnPlayer(state)
    }

    onAction(action: OfferingAction, context: MachineContext<HydratedSpGameState>): MachineState {
        if (isAwardShare(action)) {
            followOperatingPresident(context.gameState)
            return MachineState.BuildingTrack
        }
        return isSkipStep(action) ? MachineState.BuildingTrack : MachineState.OfferingStock
    }
}
