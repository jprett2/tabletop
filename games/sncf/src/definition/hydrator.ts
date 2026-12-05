import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import { HydratedSncfGameState, type SncfGameState } from '../model/gameState.js'

export class SncfHydrator implements GameHydrator<SncfGameState, HydratedSncfGameState> {
    hydrateAction(data: GameAction): HydratedAction {
        throw new Error(`Unknown action type ${data.type}`)
    }

    hydrateState(state: SncfGameState): HydratedSncfGameState {
        return new HydratedSncfGameState(state)
    }
}
