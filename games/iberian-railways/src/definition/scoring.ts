import type { GameScoring } from '@tabletop/common'
import { IBERIAN_MAP } from '../data/iberianMap.js'
import type { IberianRailwaysGameState } from '../model/gameState.js'
import { scoreGame } from '../rules/scoring.js'

// Each player's victory points from the seven awards; a removed player scores none
// (rules-interpretations.md, Awards, Removed players at scoring).
export class IberianRailwaysScoring implements GameScoring<IberianRailwaysGameState> {
    finalScores(state: IberianRailwaysGameState): Record<string, number> {
        return scoreGame(IBERIAN_MAP, state).victoryPoints
    }
}
