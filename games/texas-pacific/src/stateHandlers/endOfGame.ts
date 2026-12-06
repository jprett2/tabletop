import { MachineContext, type HydratedAction, type MachineStateHandler } from '@tabletop/common'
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
    ): string[] {
        return []
    }

    enter(context: MachineContext<HydratedTexasPacificGameState>) {
        context.gameState.activePlayerIds = []
    }

    onAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedTexasPacificGameState>
    ): MachineState {
        throw Error('The game is over')
    }
}
