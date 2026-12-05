import {
    type HydratedAction,
    type MachineStateHandler,
    MachineContext,
    assertExists
} from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { HydratedOfferBullShare, isOfferBullShare } from '../actions/offerBullShare.js'
import { HydratedPassOffer, isPassOffer } from '../actions/passOffer.js'
import { bullMarketOffererId } from '../model/bullMarketRules.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { afterBullMarketTurn } from './flow.js'

type OfferAction = HydratedOfferBullShare | HydratedPassOffer

export class BullMarketOfferStateHandler implements MachineStateHandler<
    OfferAction,
    HydratedSpGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedSpGameState>
    ): action is OfferAction {
        return isOfferBullShare(action) || isPassOffer(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedSpGameState>
    ): ActionType[] {
        const state = context.gameState
        const available: [ActionType, boolean][] = [
            [ActionType.OfferBullShare, HydratedOfferBullShare.canOffer(state, playerId)],
            [ActionType.PassOffer, HydratedPassOffer.canPass(state, playerId)]
        ]
        return available.filter(([, allowed]) => allowed).map(([type]) => type)
    }

    enter(context: MachineContext<HydratedSpGameState>) {
        const offererId = bullMarketOffererId(context.gameState)
        assertExists(offererId, 'A Bull Market offer is due')
        context.gameState.activePlayerIds = [offererId]
    }

    onAction(action: OfferAction, context: MachineContext<HydratedSpGameState>): MachineState {
        return isOfferBullShare(action)
            ? MachineState.BullMarketAuction
            : afterBullMarketTurn(context.gameState)
    }
}
