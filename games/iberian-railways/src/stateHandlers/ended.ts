import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import type { ActionType } from '../definition/actions.js'
import type { MachineState } from '../definition/states.js'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'

// The game is over and offers nothing more.
export class EndedStateHandler implements MachineStateHandler<
    HydratedAction,
    HydratedIberianRailwaysGameState
> {
    isValidAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedIberianRailwaysGameState>
    ): boolean {
        return false
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedIberianRailwaysGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedIberianRailwaysGameState>) {
        context.gameState.activePlayerIds = []
    }

    onAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedIberianRailwaysGameState>
    ): MachineState {
        throw new Error('The game is over')
    }
}
