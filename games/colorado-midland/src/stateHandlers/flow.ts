import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { turnPlayerId } from '../rules/turnOrder.js'

// Ends the current turn and opens the next player's, clockwise.
export function passToNextPlayer(state: HydratedColoradoMidlandGameState): string {
    const playerId = turnPlayerId(state)
    state.turnManager.endTurn(state.actionCount)
    const nextPlayerId = state.turnManager.nextPlayer(playerId)
    state.turnManager.startTurn(nextPlayerId, state.actionCount + 1)
    return nextPlayerId
}

// A round: each player takes one action, from the First Player clockwise; once the last player in
// the turn order has acted, the round ends.
export function endActionTurn(state: HydratedColoradoMidlandGameState): MachineState {
    if (turnPlayerId(state) === state.turnManager.turnOrder.at(-1)) {
        state.turnManager.endTurn(state.actionCount)
        return MachineState.EndingRound
    }
    passToNextPlayer(state)
    return MachineState.ChoosingAction
}
