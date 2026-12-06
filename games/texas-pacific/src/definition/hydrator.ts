import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import { HydratedTexasPacificGameState, type TexasPacificGameState } from '../model/gameState.js'

export class TexasPacificHydrator implements GameHydrator<
    TexasPacificGameState,
    HydratedTexasPacificGameState
> {
    hydrateAction(data: GameAction): HydratedAction {
        throw new Error(`Unknown action type ${data.type}`)
    }

    hydrateState(state: TexasPacificGameState): HydratedTexasPacificGameState {
        return new HydratedTexasPacificGameState(state)
    }
}
