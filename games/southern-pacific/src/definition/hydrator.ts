import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import { HydratedSpGameState, type SpGameState } from '../model/gameState.js'

export class SpHydrator implements GameHydrator<SpGameState, HydratedSpGameState> {
    hydrateAction(data: GameAction): HydratedAction {
        throw new Error(`Unknown action type ${data.type}`)
    }

    hydrateState(state: SpGameState): HydratedSpGameState {
        return new HydratedSpGameState(state)
    }
}
