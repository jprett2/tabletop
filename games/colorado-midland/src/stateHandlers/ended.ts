import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import type { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'

// End of game: the game is over and offers nothing more.
export class EndedStateHandler implements MachineStateHandler<
    HydratedAction,
    HydratedColoradoMidlandGameState
> {
    isValidAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedColoradoMidlandGameState>
    ): boolean {
        return false
    }

    // No player acts once the game is over.
    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedColoradoMidlandGameState>
    ): string[] {
        return []
    }

    enter(context: MachineContext<HydratedColoradoMidlandGameState>) {
        context.gameState.activePlayerIds = []
    }

    onAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedColoradoMidlandGameState>
    ): MachineState {
        throw Error('The game is over')
    }
}
