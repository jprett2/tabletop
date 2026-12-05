import type { GameScoring } from '@tabletop/common'
import type { SpGameState } from '../model/gameState.js'

export class SpScoring implements GameScoring<SpGameState> {
    finalScores(state: SpGameState): Record<string, number> {
        return Object.fromEntries(state.players.map((player) => [player.playerId, player.cash]))
    }
}
