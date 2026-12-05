import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import { HydratedSncfGameState, type SncfProjectedState } from '../model/gameState.js'

export class SncfHydrator implements GameHydrator<SncfProjectedState, HydratedSncfGameState> {
    hydrateAction(data: GameAction): HydratedAction {
        throw new Error(`Unknown action type ${data.type}`)
    }

    hydrateState(state: SncfProjectedState): HydratedSncfGameState {
        return new HydratedSncfGameState(state)
    }
}
