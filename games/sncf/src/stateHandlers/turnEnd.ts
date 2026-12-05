import { MachineState } from '../definition/states.js'
import type { HydratedSncfGameState } from '../model/gameState.js'

// The Turn: every turn ends here, once a build has ended or finished, or a buy is made. The next
// seat in turn order then chooses an action. The End of the Game check is not made yet.
export function endTurn(state: HydratedSncfGameState): MachineState {
    state.turnManager.endTurn(state.actionCount)
    state.activePlayerIds = [state.turnManager.startNextTurn(state.actionCount + 1)]
    return MachineState.ChoosingAction
}
