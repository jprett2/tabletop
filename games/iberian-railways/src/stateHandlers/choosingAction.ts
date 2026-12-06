import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import { HydratedChooseAction, isChooseAction } from '../actions/chooseAction.js'
import { ActionSpace } from '../data/actionSpaces.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'

const NEXT_STATE: Readonly<Record<ActionSpace, MachineState>> = {
    [ActionSpace.Start]: MachineState.Building,
    [ActionSpace.Expand]: MachineState.Building,
    [ActionSpace.Merge]: MachineState.Building,
    [ActionSpace.Purchase]: MachineState.Purchasing
}

export class ChoosingActionStateHandler implements MachineStateHandler<
    HydratedChooseAction,
    HydratedIberianRailwaysGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedIberianRailwaysGameState>
    ): action is HydratedChooseAction {
        return isChooseAction(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedIberianRailwaysGameState>
    ): ActionType[] {
        return HydratedChooseAction.choosableSpaces(context.gameState, playerId).length > 0
            ? [ActionType.ChooseAction]
            : []
    }

    // Setup opens the first turn and the end of each turn opens the next.
    enter(context: MachineContext<HydratedIberianRailwaysGameState>) {
        const state = context.gameState
        state.activePlayerIds = [state.turnPlayerId()]
    }

    onAction(
        action: HydratedChooseAction,
        _context: MachineContext<HydratedIberianRailwaysGameState>
    ): MachineState {
        return NEXT_STATE[action.space]
    }
}
