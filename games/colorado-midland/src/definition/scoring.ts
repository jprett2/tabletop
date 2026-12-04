import type { GameScoring } from '@tabletop/common'
import type { ColoradoMidlandGameState } from '../model/gameState.js'

// End of game: victory points are the only score.
export class ColoradoMidlandScoring implements GameScoring<ColoradoMidlandGameState> {
    finalScores(state: ColoradoMidlandGameState): Record<string, number> {
        return Object.fromEntries(state.players.map((player) => [player.playerId, player.vp]))
    }
}
