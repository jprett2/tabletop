import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import {
    HydratedIberianRailwaysGameState,
    type IberianRailwaysGameState
} from '../model/gameState.js'

export class IberianRailwaysHydrator implements GameHydrator<
    IberianRailwaysGameState,
    HydratedIberianRailwaysGameState
> {
    hydrateAction(data: GameAction): HydratedAction {
        throw new Error(`Unknown action type ${data.type}`)
    }

    hydrateState(state: IberianRailwaysGameState): HydratedIberianRailwaysGameState {
        return new HydratedIberianRailwaysGameState(state)
    }
}
