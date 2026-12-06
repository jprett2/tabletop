import type { GameScoring } from '@tabletop/common'
import type { IberianRailwaysGameState } from '../model/gameState.js'

// Placeholder until the awards are scored: every player at zero.
export class IberianRailwaysScoring implements GameScoring<IberianRailwaysGameState> {
    finalScores(state: IberianRailwaysGameState): Record<string, number> {
        return Object.fromEntries(state.players.map((player) => [player.playerId, 0]))
    }
}
