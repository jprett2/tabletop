import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import type { MachineState } from '../definition/states.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'

// End of game: the game is over and offers nothing more.
export class EndedStateHandler implements MachineStateHandler<
    HydratedAction,
    HydratedGulfMobileOhioGameState
> {
    isValidAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedGulfMobileOhioGameState>
    ): boolean {
        return false
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedGulfMobileOhioGameState>
    ): string[] {
        return []
    }

    enter(context: MachineContext<HydratedGulfMobileOhioGameState>) {
        context.gameState.activePlayerIds = []
    }

    onAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedGulfMobileOhioGameState>
    ): MachineState {
        throw Error('The game is over')
    }
}
