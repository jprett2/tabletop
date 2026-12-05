import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import { HydratedChooseAction, isChooseAction } from '../actions/chooseAction.js'
import { ActionSpace } from '../data/actionSpaces.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedBalkanRailwaysGameState } from '../model/gameState.js'

const NEXT_STATE: Readonly<Record<ActionSpace, MachineState>> = {
    [ActionSpace.Start]: MachineState.Building,
    [ActionSpace.Expand]: MachineState.Building,
    [ActionSpace.Merge]: MachineState.Building,
    [ActionSpace.Purchase]: MachineState.Purchasing
}

export class ChoosingActionStateHandler implements MachineStateHandler<
    HydratedChooseAction,
    HydratedBalkanRailwaysGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedBalkanRailwaysGameState>
    ): action is HydratedChooseAction {
        return isChooseAction(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedBalkanRailwaysGameState>
    ): ActionType[] {
        return HydratedChooseAction.choosableSpaces(context.gameState, playerId).length > 0
            ? [ActionType.ChooseAction]
            : []
    }

    // Turns pass to the next player still in the game (rules-interpretations.md, Removal).
    enter(context: MachineContext<HydratedBalkanRailwaysGameState>) {
        const state = context.gameState
        if (!state.turnManager.currentTurn()) {
            state.turnManager.startNextTurn(
                state.actionCount,
                (playerId) => !state.out.includes(playerId)
            )
        }
        state.activePlayerIds = [state.turnPlayerId()]
    }

    onAction(
        action: HydratedChooseAction,
        _context: MachineContext<HydratedBalkanRailwaysGameState>
    ): MachineState {
        return NEXT_STATE[action.space]
    }
}
