import type { GameScoring } from '@tabletop/common'
import { BALKAN_MAP } from '../data/balkanMap.js'
import type { BalkanRailwaysGameState } from '../model/gameState.js'
import { scoreGame } from '../rules/scoring.js'

// Each player's victory points from the seven awards; a removed player scores none
// (rules-interpretations.md, Awards, Removed players at scoring).
export class BalkanRailwaysScoring implements GameScoring<BalkanRailwaysGameState> {
    finalScores(state: BalkanRailwaysGameState): Record<string, number> {
        return scoreGame(BALKAN_MAP, state).victoryPoints
    }
}
