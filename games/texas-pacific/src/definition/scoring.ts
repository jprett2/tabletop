import type { GameScoring } from '@tabletop/common'
import type { TexasPacificGameState } from '../model/gameState.js'

// End of game (rulings: Ranch markers at the end): each player scores their cash alone.
export class TexasPacificScoring implements GameScoring<TexasPacificGameState> {
    finalScores(state: TexasPacificGameState): Record<string, number> {
        return Object.fromEntries(state.players.map((player) => [player.playerId, player.cash]))
    }
}
