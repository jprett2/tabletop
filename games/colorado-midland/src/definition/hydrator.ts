import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import {
    HydratedChooseFirstRailroad,
    isChooseFirstRailroad
} from '../actions/chooseFirstRailroad.js'
import { HydratedPlaceClaim, isPlaceClaim } from '../actions/placeClaim.js'
import {
    HydratedColoradoMidlandGameState,
    type ColoradoMidlandGameState
} from '../model/gameState.js'

export class ColoradoMidlandHydrator implements GameHydrator<
    ColoradoMidlandGameState,
    HydratedColoradoMidlandGameState
> {
    hydrateAction(data: GameAction): HydratedAction {
        switch (true) {
            case isChooseFirstRailroad(data):
                return new HydratedChooseFirstRailroad(data)
            case isPlaceClaim(data):
                return new HydratedPlaceClaim(data)
            default:
                throw new Error(`Unknown action type ${data.type}`)
        }
    }

    hydrateState(state: ColoradoMidlandGameState): HydratedColoradoMidlandGameState {
        return new HydratedColoradoMidlandGameState(state)
    }
}
