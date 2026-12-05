import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import { EndTurn, HydratedEndTurn, isEndTurn } from '../actions/endTurn.js'
import type { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedBalkanRailwaysGameState } from '../model/gameState.js'
import { passTurn } from './flow.js'

export class EndingTurnStateHandler implements MachineStateHandler<
    HydratedEndTurn,
    HydratedBalkanRailwaysGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedBalkanRailwaysGameState>
    ): action is HydratedEndTurn {
        return isEndTurn(action)
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedBalkanRailwaysGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedBalkanRailwaysGameState>) {
        const playerId = context.gameState.turnPlayerId()
        context.addSystemAction(EndTurn, { playerId })
    }

    onAction(
        action: HydratedEndTurn,
        context: MachineContext<HydratedBalkanRailwaysGameState>
    ): MachineState {
        const state = context.gameState
        if (action.metadata?.gameEnds) {
            state.turnManager.endTurn(state.actionCount)
            return MachineState.EndingGame
        }
        passTurn(state)
        return MachineState.ChoosingAction
    }
}
