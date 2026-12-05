import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import {
    HydratedGulfMobileOhioGameState,
    type GulfMobileOhioGameState
} from '../model/gameState.js'

export class GulfMobileOhioHydrator implements GameHydrator<
    GulfMobileOhioGameState,
    HydratedGulfMobileOhioGameState
> {
    hydrateAction(data: GameAction): HydratedAction {
        throw new Error(`Unknown action type ${data.type}`)
    }

    hydrateState(state: GulfMobileOhioGameState): HydratedGulfMobileOhioGameState {
        return new HydratedGulfMobileOhioGameState(state)
    }
}
