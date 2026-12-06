import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import { EndGame, HydratedEndGame, isEndGame } from '../actions/endGame.js'
import type { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'

// The turn that ended the game is over: the system scores the awards.
export class EndingGameStateHandler implements MachineStateHandler<
    HydratedEndGame,
    HydratedIberianRailwaysGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedIberianRailwaysGameState>
    ): action is HydratedEndGame {
        return isEndGame(action)
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedIberianRailwaysGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedIberianRailwaysGameState>) {
        context.gameState.activePlayerIds = []
        context.addSystemAction(EndGame, {})
    }

    onAction(
        _action: HydratedEndGame,
        _context: MachineContext<HydratedIberianRailwaysGameState>
    ): MachineState {
        return MachineState.Ended
    }
}
