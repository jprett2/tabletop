import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import type { ActionType } from '../definition/actions.js'
import type { MachineState } from '../definition/states.js'
import type { HydratedBalkanRailwaysGameState } from '../model/gameState.js'

// The game is over and offers nothing more.
export class EndedStateHandler implements MachineStateHandler<
    HydratedAction,
    HydratedBalkanRailwaysGameState
> {
    isValidAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedBalkanRailwaysGameState>
    ): boolean {
        return false
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedBalkanRailwaysGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedBalkanRailwaysGameState>) {
        context.gameState.activePlayerIds = []
    }

    onAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedBalkanRailwaysGameState>
    ): MachineState {
        throw new Error('The game is over')
    }
}
