import { assertExists } from '@tabletop/common'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'

export function turnPlayerId(state: HydratedColoradoMidlandGameState): string {
    const turn = state.turnManager.currentTurn()
    assertExists(turn, 'No turn is open')
    return turn.playerId
}

// The round's First Player, who holds the Locomotive, leads the turn order.
export function firstPlayerId(state: HydratedColoradoMidlandGameState): string {
    const playerId = state.turnManager.turnOrder[0]
    assertExists(playerId, 'A game needs players')
    return playerId
}

// Ends the current turn and opens the next player's, clockwise.
export function passToNextPlayer(state: HydratedColoradoMidlandGameState): string {
    const playerId = turnPlayerId(state)
    state.turnManager.endTurn(state.actionCount)
    const nextPlayerId = state.turnManager.nextPlayer(playerId)
    state.turnManager.startTurn(nextPlayerId, state.actionCount + 1)
    return nextPlayerId
}
