import type { ExplorationPopulation, GameExploration } from '@tabletop/common'
import type { ColoradoMidlandGameState } from '../model/gameState.js'

// Nothing a player sees is hidden, so the projected state is the canonical state and an exploration
// starts from a copy of either one.
export class ColoradoMidlandGameExploration implements GameExploration<ColoradoMidlandGameState> {
    createFromCanonicalState(state: ColoradoMidlandGameState): ColoradoMidlandGameState {
        return structuredClone(state)
    }

    createFromProjectedState({
        state
    }: ExplorationPopulation<ColoradoMidlandGameState>): ColoradoMidlandGameState {
        return structuredClone(state)
    }
}
