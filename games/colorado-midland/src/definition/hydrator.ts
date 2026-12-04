import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import {
    HydratedColoradoMidlandGameState,
    type ColoradoMidlandGameState
} from '../model/gameState.js'

export class ColoradoMidlandHydrator implements GameHydrator<
    ColoradoMidlandGameState,
    HydratedColoradoMidlandGameState
> {
    hydrateAction(data: GameAction): HydratedAction {
        throw new Error(`Unknown action type ${data.type}`)
    }

    hydrateState(state: ColoradoMidlandGameState): HydratedColoradoMidlandGameState {
        return new HydratedColoradoMidlandGameState(state)
    }
}
