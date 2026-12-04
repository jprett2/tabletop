import type { GameScoring } from '@tabletop/common'
import type { ColoradoMidlandGameState } from '../model/gameState.js'

export class ColoradoMidlandScoring implements GameScoring<ColoradoMidlandGameState> {
    finalScores(state: ColoradoMidlandGameState): Record<string, number> {
        return Object.fromEntries(state.players.map((player) => [player.playerId, 0]))
    }
}
