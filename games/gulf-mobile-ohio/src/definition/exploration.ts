import type { ExplorationPopulation, GameExploration } from '@tabletop/common'
import type { GulfMobileOhioGameState } from '../model/gameState.js'

// Nothing a player sees is hidden, so the projected state is the canonical state and an exploration
// starts from a copy of either one.
export class GulfMobileOhioGameExploration implements GameExploration<GulfMobileOhioGameState> {
    createFromCanonicalState(state: GulfMobileOhioGameState): GulfMobileOhioGameState {
        return structuredClone(state)
    }

    createFromProjectedState({
        state
    }: ExplorationPopulation<GulfMobileOhioGameState>): GulfMobileOhioGameState {
        return structuredClone(state)
    }
}
