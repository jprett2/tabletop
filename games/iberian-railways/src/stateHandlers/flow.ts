import { assert } from '@tabletop/common'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'

// Ends the turn player's turn and opens the next turn, with the action after this one, for the
// next player in seat order still in the game (rules-interpretations.md, Turn order, Removal).
// When the turn comes back round the table, the round ends and the next one starts with it.
export function passTurn(state: HydratedIberianRailwaysGameState) {
    const playerId = state.turnPlayerId()
    state.turnManager.endTurn(state.actionCount)
    const { turnOrder } = state.turnManager
    const nextPlayerId = state.turnManager.nextPlayer(
        playerId,
        (candidate) => !state.out.includes(candidate)
    )
    assert(!state.out.includes(nextPlayerId), 'A player still in the game takes the next turn')
    const start = state.actionCount + 1
    if (turnOrder.indexOf(nextPlayerId) <= turnOrder.indexOf(playerId)) {
        state.roundManager.endRound(state.actionCount)
        state.roundManager.startRound(start)
    }
    state.turnManager.startTurn(nextPlayerId, start)
}
