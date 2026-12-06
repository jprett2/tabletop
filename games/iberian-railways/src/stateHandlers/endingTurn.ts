import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import { EndTurn, HydratedEndTurn, isEndTurn } from '../actions/endTurn.js'
import type { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'
import { passTurn } from './flow.js'

export class EndingTurnStateHandler implements MachineStateHandler<
    HydratedEndTurn,
    HydratedIberianRailwaysGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedIberianRailwaysGameState>
    ): action is HydratedEndTurn {
        return isEndTurn(action)
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedIberianRailwaysGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedIberianRailwaysGameState>) {
        const playerId = context.gameState.turnPlayerId()
        context.addSystemAction(EndTurn, { playerId })
    }

    onAction(
        action: HydratedEndTurn,
        context: MachineContext<HydratedIberianRailwaysGameState>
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
