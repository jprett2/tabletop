import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { HydratedOfferBullShare, isOfferBullShare } from '../actions/offerBullShare.js'
import { HydratedPassOffer, isPassOffer } from '../actions/passOffer.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { activateTurnPlayer, endBullMarketTurn } from './flow.js'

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
        activateTurnPlayer(context.gameState)
    }

    onAction(action: OfferAction, context: MachineContext<HydratedSpGameState>): MachineState {
        return isOfferBullShare(action)
            ? MachineState.BullMarketAuction
            : endBullMarketTurn(context.gameState)
    }
}
