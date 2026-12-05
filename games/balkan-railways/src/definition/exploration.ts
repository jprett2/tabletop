import type { ExplorationPopulation, GameExploration } from '@tabletop/common'
import type { BalkanRailwaysGameState } from '../model/gameState.js'

// Nothing is hidden, so the projected state is the canonical state and an exploration starts
// from a copy of either one.
export class BalkanRailwaysGameExploration implements GameExploration<BalkanRailwaysGameState> {
    createFromCanonicalState(state: BalkanRailwaysGameState): BalkanRailwaysGameState {
        return structuredClone(state)
    }

    createFromProjectedState({
        state
    }: ExplorationPopulation<BalkanRailwaysGameState>): BalkanRailwaysGameState {
        return structuredClone(state)
    }
}
