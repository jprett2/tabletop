import { MachineState } from '../definition/states.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { turnPlayerId } from '../rules/turns.js'

// A turn ends: a Pass, or a cancelled charter, adds one to the passes in a row, and any other action
// once complete sets them back to none (rules-interpretations: A cancelled charter is a Pass). The
// game's first action is taken, so no railroad is forced any longer. Then the next player clockwise
// chooses an action. Every turn ends here, so this is where the game's end is to be judged.
export function endActionTurn(
    state: HydratedGulfMobileOhioGameState,
    { passed }: { passed: boolean }
): MachineState {
    state.consecutivePasses = passed ? state.consecutivePasses + 1 : 0
    state.firstCharterForced = false
    const playerId = turnPlayerId(state)
    state.turnManager.endTurn(state.actionCount)
    const nextPlayerId = state.turnManager.nextPlayer(playerId)
    state.turnManager.startTurn(nextPlayerId, state.actionCount + 1)
    return MachineState.ChoosingAction
}
