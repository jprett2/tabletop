import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import {
    HydratedChooseOrientExpressRoute,
    isChooseOrientExpressRoute
} from '../actions/chooseOrientExpressRoute.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedBalkanRailwaysGameState } from '../model/gameState.js'

// The picker is the turn player, whose build joined the route; the turn then goes on to its
// income step.
export class ChoosingOrientExpressRouteStateHandler implements MachineStateHandler<
    HydratedChooseOrientExpressRoute,
    HydratedBalkanRailwaysGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedBalkanRailwaysGameState>
    ): action is HydratedChooseOrientExpressRoute {
        return isChooseOrientExpressRoute(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedBalkanRailwaysGameState>
    ): ActionType[] {
        return context.gameState.turnPlayerId() === playerId
            ? [ActionType.ChooseOrientExpressRoute]
            : []
    }

    enter(context: MachineContext<HydratedBalkanRailwaysGameState>) {
        const state = context.gameState
        state.activePlayerIds = [state.turnPlayerId()]
    }

    onAction(
        _action: HydratedChooseOrientExpressRoute,
        _context: MachineContext<HydratedBalkanRailwaysGameState>
    ): MachineState {
        return MachineState.CollectingIncome
    }
}
