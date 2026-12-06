import { assert } from '@tabletop/common'
import type { Decision } from '../components/rules.js'
import { availableDecisions, isInEnd } from './economy.js'
import type { HydratedTexasPacificGameState } from './gameState.js'

export function canTakeDecision(
    state: HydratedTexasPacificGameState,
    playerId: string,
    decision: Decision
): boolean {
    return (
        state.isTurnPlayer(playerId) &&
        availableDecisions(state, state.getPlayerState(playerId).cash).includes(decision)
    )
}

// Turn: the player takes a Decision whose marker is not in End and moves it one box first; Ranch
// and Track may then do nothing (rulings: doing nothing).
export function takeDecision(
    state: HydratedTexasPacificGameState,
    playerId: string,
    decision: Decision
): number {
    assert(state.isTurnPlayer(playerId), 'It is not your turn')
    assert(!isInEnd(state.decisions, decision), `The ${decision} marker is in End`)
    state.decisions[decision] += 1
    return state.decisions[decision]
}
