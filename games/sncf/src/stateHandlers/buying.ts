import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedBuyShares } from '../actions/buyShares.js'
import { ActionType } from '../definition/actions.js'
import type { MachineState } from '../definition/states.js'
import type { HydratedSncfGameState } from '../model/gameState.js'
import { turnPlayerId } from '../rules/turn.js'
import { endTurn } from './turnEnd.js'

// Sell and Buy Stock: after the sale, the seat buys one or two shares of another railroad.
export class BuyingStateHandler implements MachineStateHandler<
    HydratedBuyShares,
    HydratedSncfGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedSncfGameState>
    ): action is HydratedBuyShares {
        return action instanceof HydratedBuyShares && action.isLegal(context.gameState)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedSncfGameState>
    ): ActionType[] {
        return HydratedBuyShares.canBuy(context.gameState, playerId) ? [ActionType.BuyShares] : []
    }

    // Sell and Buy Stock: the seat that sold now buys.
    enter(context: MachineContext<HydratedSncfGameState>) {
        const state = context.gameState
        state.activePlayerIds = [turnPlayerId(state)]
    }

    // Sell and Buy Stock: the buy completes the turn.
    onAction(
        _action: HydratedBuyShares,
        context: MachineContext<HydratedSncfGameState>
    ): MachineState {
        return endTurn(context.gameState)
    }
}
