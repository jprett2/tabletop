import { MachineContext, type HydratedAction, type MachineStateHandler } from '@tabletop/common'
import type { ActionType } from '../definition/actions.js'
import type { MachineState } from '../definition/states.js'
import type { HydratedTexasPacificGameState } from '../model/gameState.js'

export class EndOfGameStateHandler implements MachineStateHandler<
    HydratedAction,
    HydratedTexasPacificGameState
> {
    isValidAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedTexasPacificGameState>
    ): _action is HydratedAction {
        return false
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedTexasPacificGameState>
    ): ActionType[] {
        return []
    }

    // End of game: the turn that paid the last General Dividends ends with the game.
    enter(context: MachineContext<HydratedTexasPacificGameState>) {
        const state = context.gameState
        state.activePlayerIds = []
        state.turnManager.endTurn(state.actionCount)
    }

    onAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedTexasPacificGameState>
    ): MachineState {
        throw Error('The game is over')
    }
}
