import type { GameScoring } from '@tabletop/common'
import type { BalkanRailwaysGameState } from '../model/gameState.js'

// Placeholder until the awards are scored: every player at zero.
export class BalkanRailwaysScoring implements GameScoring<BalkanRailwaysGameState> {
    finalScores(state: BalkanRailwaysGameState): Record<string, number> {
        return Object.fromEntries(state.players.map((player) => [player.playerId, 0]))
    }
}
