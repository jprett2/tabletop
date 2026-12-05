import { assertExists } from '@tabletop/common'
import * as Type from 'typebox'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'

// The player whose turn is open: they chose this turn's action, whoever bids or builds in it.
export function turnPlayerId(state: HydratedGulfMobileOhioGameState): string {
    const turn = state.turnManager.currentTurn()
    assertExists(turn, 'No turn is open')
    return turn.playerId
}

// The open turn's number, counted from the game's first; every action records it, so history is
// numbered from the actions themselves.
export function turnNumber(state: HydratedGulfMobileOhioGameState): number {
    const turn = state.turnManager.currentTurn()
    assertExists(turn, 'No turn is open')
    return state.turnManager.series.indexOf(turn) + 1
}

// The turn an action was taken in, as its metadata records it.
export const ActionTurn = Type.Integer({ minimum: 1 })
