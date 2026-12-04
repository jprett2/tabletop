import { assertExists } from '@tabletop/common'
import * as Type from 'typebox'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'

// The round now being played, from the round manager; setup is part of round 1. Every action
// records it, so history is numbered from the actions themselves.
export function roundNumber(state: HydratedColoradoMidlandGameState): number {
    const round = state.roundManager.currentRound
    assertExists(round, 'No round is open')
    return round.number
}

// The round an action was taken in, as its metadata records it.
export const ActionRound = Type.Integer({ minimum: 1 })
