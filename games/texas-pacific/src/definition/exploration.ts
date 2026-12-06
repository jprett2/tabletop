import type { ExplorationPopulation, GameExploration } from '@tabletop/common'
import type { TexasPacificGameState } from '../model/gameState.js'

// Nothing is hidden, so exploring starts from a plain copy of the state.
export class TexasPacificGameExploration implements GameExploration<TexasPacificGameState> {
    createFromCanonicalState(state: TexasPacificGameState): TexasPacificGameState {
        return structuredClone(state)
    }

    createFromProjectedState({
        state
    }: ExplorationPopulation<TexasPacificGameState>): TexasPacificGameState {
        return structuredClone(state)
    }
}
