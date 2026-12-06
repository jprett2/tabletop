import type { ExplorationPopulation, GameExploration } from '@tabletop/common'
import type { IberianRailwaysGameState } from '../model/gameState.js'

// Nothing is hidden, so the projected state is the canonical state and an exploration starts
// from a copy of either one.
export class IberianRailwaysGameExploration implements GameExploration<IberianRailwaysGameState> {
    createFromCanonicalState(state: IberianRailwaysGameState): IberianRailwaysGameState {
        return structuredClone(state)
    }

    createFromProjectedState({
        state
    }: ExplorationPopulation<IberianRailwaysGameState>): IberianRailwaysGameState {
        return structuredClone(state)
    }
}
