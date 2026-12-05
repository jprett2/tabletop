import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import type { ActionType } from '../definition/actions.js'
import type { MachineState } from '../definition/states.js'
import type { HydratedSncfGameState } from '../model/gameState.js'

// End of the game: the game is over and offers nothing more.
export class EndOfGameStateHandler implements MachineStateHandler<
    HydratedAction,
    HydratedSncfGameState
> {
    isValidAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedSncfGameState>
    ): boolean {
        return false
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedSncfGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedSncfGameState>) {
        context.gameState.activePlayerIds = []
    }

    onAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedSncfGameState>
    ): MachineState {
        throw Error('The game is over')
    }
}
