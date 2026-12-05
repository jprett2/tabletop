import { MachineState } from '../definition/states.js'
import type { HydratedSncfGameState } from '../model/gameState.js'
import { endTriggers } from '../rules/endOfGame.js'

// The Turn: every turn ends here, once a build has ended or finished, or a buy is made. Then the
// end is checked (End of the Game); if the game goes on, the next seat in turn order chooses an
// action.
export function endTurn(state: HydratedSncfGameState): MachineState {
    state.turnManager.endTurn(state.actionCount)
    if (endTriggers(state).length > 0) {
        return MachineState.EndOfGame
    }
    state.activePlayerIds = [state.turnManager.startNextTurn(state.actionCount + 1)]
    return MachineState.ChoosingAction
}
