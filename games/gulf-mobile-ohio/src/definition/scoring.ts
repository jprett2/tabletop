import type { GameScoring } from '@tabletop/common'
import type { GulfMobileOhioGameState } from '../model/gameState.js'

// End of game: victory points are the only score.
export class GulfMobileOhioScoring implements GameScoring<GulfMobileOhioGameState> {
    finalScores(state: GulfMobileOhioGameState): Record<string, number> {
        return Object.fromEntries(state.players.map((player) => [player.playerId, player.vp]))
    }
}
