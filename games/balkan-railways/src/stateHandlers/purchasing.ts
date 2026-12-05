import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import { HydratedBuyNothing, isBuyNothing } from '../actions/buyNothing.js'
import { HydratedPurchaseInterest, isPurchaseInterest } from '../actions/purchaseInterest.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedBalkanRailwaysGameState } from '../model/gameState.js'

type PurchasingAction = HydratedPurchaseInterest | HydratedBuyNothing

export class PurchasingStateHandler implements MachineStateHandler<
    PurchasingAction,
    HydratedBalkanRailwaysGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedBalkanRailwaysGameState>
    ): action is PurchasingAction {
        return isPurchaseInterest(action) || isBuyNothing(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedBalkanRailwaysGameState>
    ): ActionType[] {
        const state = context.gameState
        if (state.turnPlayerId() !== playerId) {
            return []
        }
        return HydratedPurchaseInterest.canPurchase(state, playerId)
            ? [ActionType.PurchaseInterest, ActionType.BuyNothing]
            : [ActionType.BuyNothing]
    }

    enter(context: MachineContext<HydratedBalkanRailwaysGameState>) {
        const state = context.gameState
        state.activePlayerIds = [state.turnPlayerId()]
    }

    onAction(
        _action: PurchasingAction,
        _context: MachineContext<HydratedBalkanRailwaysGameState>
    ): MachineState {
        return MachineState.CollectingIncome
    }
}
