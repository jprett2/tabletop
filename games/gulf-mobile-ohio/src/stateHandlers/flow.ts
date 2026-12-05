import { MachineState } from '../definition/states.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { allColoursOnTheMap, allPassed } from '../rules/endOfGame.js'
import { turnPlayerId } from '../rules/turns.js'

// How a turn ended: a Pass or a cancelled charter, a completed Charter a Railroad action, or any
// other completed action.
export type TurnEnd = 'passed' | 'charter-completed' | 'completed'

// A turn ends: a Pass, or a cancelled charter, adds one to the passes in a row, and any other action
// once complete sets them back to none (rules-interpretations: A cancelled charter is a Pass). The
// game's first action is taken, so no railroad is forced any longer. Every turn ends here, and the
// game ends at once when every player has passed in a row, or when a completed charter leaves all
// six colours on the map (rules-interpretations: All pass, Six colours on the map); otherwise the
// next player clockwise chooses an action.
export function endActionTurn(
    state: HydratedGulfMobileOhioGameState,
    turnEnd: TurnEnd
): MachineState {
    state.consecutivePasses = turnEnd === 'passed' ? state.consecutivePasses + 1 : 0
    state.firstCharterForced = false
    if (allPassed(state) || (turnEnd === 'charter-completed' && allColoursOnTheMap(state))) {
        return MachineState.EndingGame
    }
    const playerId = turnPlayerId(state)
    state.turnManager.endTurn(state.actionCount)
    const nextPlayerId = state.turnManager.nextPlayer(playerId)
    state.turnManager.startTurn(nextPlayerId, state.actionCount + 1)
    return MachineState.ChoosingAction
}
