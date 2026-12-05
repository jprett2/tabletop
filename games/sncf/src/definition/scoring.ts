import type { GameScoring } from '@tabletop/common'
import type { SncfProjectedState } from '../model/gameState.js'
import { scoreOf } from '../rules/scoring.js'

// End of the Game: each seat's score, its shares at their railroads' points less the penalty.
export class SncfScoring implements GameScoring<SncfProjectedState> {
    finalScores(state: SncfProjectedState): Record<string, number> {
        return Object.fromEntries(
            state.players.map((player) => [player.playerId, scoreOf(state, player.playerId)])
        )
    }
}
