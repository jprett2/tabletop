import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { EndGame, HydratedEndGame } from '../actions/endGame.js'
import type { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'

// End of the game: the game ends at once, as the turn that ended it closes.
export class EndingGameStateHandler implements MachineStateHandler<
    HydratedEndGame,
    HydratedGulfMobileOhioGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedGulfMobileOhioGameState>
    ): action is HydratedEndGame {
        return action instanceof HydratedEndGame && action.verdict(context.gameState).legal
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedGulfMobileOhioGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedGulfMobileOhioGameState>) {
        context.gameState.activePlayerIds = []
        context.addSystemAction(EndGame)
    }

    onAction(
        _action: HydratedEndGame,
        _context: MachineContext<HydratedGulfMobileOhioGameState>
    ): MachineState {
        return MachineState.Ended
    }
}
