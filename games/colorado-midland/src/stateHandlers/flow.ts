import type { MachineContext } from '@tabletop/common'
import { ScoreMines } from '../actions/scoreMines.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { nextRefill } from '../rules/mines.js'
import { firstPlayerId, turnPlayerId } from '../rules/turnOrder.js'

// Ends the current turn and opens the next player's, clockwise.
export function passToNextPlayer(state: HydratedColoradoMidlandGameState): string {
    const playerId = turnPlayerId(state)
    state.turnManager.endTurn(state.actionCount)
    const nextPlayerId = state.turnManager.nextPlayer(playerId)
    state.turnManager.startTurn(nextPlayerId, state.actionCount + 1)
    return nextPlayerId
}

// A round: each player takes one action, from the First Player clockwise; once the last player in
// the turn order has acted, the round ends, starting with Score Mining VP.
export function endActionTurn(
    context: MachineContext<HydratedColoradoMidlandGameState>
): MachineState {
    const state = context.gameState
    if (turnPlayerId(state) === state.turnManager.turnOrder.at(-1)) {
        state.turnManager.endTurn(state.actionCount)
        context.addSystemAction(ScoreMines, {})
        return MachineState.EndingRound
    }
    passToNextPlayer(state)
    return MachineState.ChoosingAction
}

// Refilling: the next Replacement Order box opens its player's turn, while one is left. The turn
// order is untouched; the Replacement Order only says whose turn comes next.
export function openNextRefill(state: HydratedColoradoMidlandGameState): boolean {
    const box = nextRefill(state)
    if (box === undefined) {
        return false
    }
    state.turnManager.startTurn(box.playerId, state.actionCount + 1)
    return true
}

// A new round opens with the First Player's turn.
export function openRound(state: HydratedColoradoMidlandGameState): MachineState {
    state.turnManager.startTurn(firstPlayerId(state), state.actionCount + 1)
    return MachineState.ChoosingAction
}
