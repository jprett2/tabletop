import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import { HydratedBuyNothing, isBuyNothing } from '../actions/buyNothing.js'
import { HydratedPurchaseInterest, isPurchaseInterest } from '../actions/purchaseInterest.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'

type PurchasingAction = HydratedPurchaseInterest | HydratedBuyNothing

export class PurchasingStateHandler implements MachineStateHandler<
    PurchasingAction,
    HydratedIberianRailwaysGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedIberianRailwaysGameState>
    ): action is PurchasingAction {
        return isPurchaseInterest(action) || isBuyNothing(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedIberianRailwaysGameState>
    ): ActionType[] {
        const state = context.gameState
        if (state.turnPlayerId() !== playerId) {
            return []
        }
        return HydratedPurchaseInterest.canPurchase(state, playerId)
            ? [ActionType.PurchaseInterest, ActionType.BuyNothing]
            : [ActionType.BuyNothing]
    }

    enter(context: MachineContext<HydratedIberianRailwaysGameState>) {
        const state = context.gameState
        state.activePlayerIds = [state.turnPlayerId()]
    }

    onAction(
        _action: PurchasingAction,
        _context: MachineContext<HydratedIberianRailwaysGameState>
    ): MachineState {
        return MachineState.CollectingIncome
    }
}
