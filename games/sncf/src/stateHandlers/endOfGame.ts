import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { EndGame, HydratedEndGame } from '../actions/endGame.js'
import type { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedSncfGameState } from '../model/gameState.js'

// End of the Game: the turn that left an end condition holding is over; the system scores every
// seat, and then the game offers nothing more.
export class EndOfGameStateHandler implements MachineStateHandler<
    HydratedEndGame,
    HydratedSncfGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedSncfGameState>
    ): action is HydratedEndGame {
        return action instanceof HydratedEndGame && HydratedEndGame.canEnd(context.gameState)
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedSncfGameState>
    ): ActionType[] {
        return []
    }

    // End of the Game: nobody acts; the system scores every seat, once.
    enter(context: MachineContext<HydratedSncfGameState>) {
        const state = context.gameState
        state.activePlayerIds = []
        if (HydratedEndGame.canEnd(state)) {
            context.addSystemAction(EndGame, { revealsInfo: true })
        }
    }

    // End of the Game: once scored, the game stays over.
    onAction(
        _action: HydratedEndGame,
        _context: MachineContext<HydratedSncfGameState>
    ): MachineState {
        return MachineState.EndOfGame
    }
}
