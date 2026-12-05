import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import type { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { type HydratedEndGame, isEndGame } from '../actions/endGame.js'
import type { HydratedSpGameState } from '../model/gameState.js'

// The game is over: the system declares the winner, and nobody acts again.
export class EndOfGameStateHandler implements MachineStateHandler<
    HydratedEndGame,
    HydratedSpGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedSpGameState>
    ): action is HydratedEndGame {
        return isEndGame(action)
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedSpGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedSpGameState>) {
        context.gameState.activePlayerIds = []
    }

    onAction(
        _action: HydratedEndGame,
        _context: MachineContext<HydratedSpGameState>
    ): MachineState {
        return MachineState.EndOfGame
    }
}
