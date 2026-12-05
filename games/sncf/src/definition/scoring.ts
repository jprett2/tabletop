import type { GameScoring } from '@tabletop/common'
import type { SncfGameState } from '../model/gameState.js'

export class SncfScoring implements GameScoring<SncfGameState> {
    finalScores(state: SncfGameState): Record<string, number> {
        return Object.fromEntries(state.players.map((player) => [player.playerId, 0]))
    }
}
