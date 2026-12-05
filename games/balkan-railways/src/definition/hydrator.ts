import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import {
    HydratedBalkanRailwaysGameState,
    type BalkanRailwaysGameState
} from '../model/gameState.js'

export class BalkanRailwaysHydrator implements GameHydrator<
    BalkanRailwaysGameState,
    HydratedBalkanRailwaysGameState
> {
    hydrateAction(data: GameAction): HydratedAction {
        throw new Error(`Unknown action type ${data.type}`)
    }

    hydrateState(state: BalkanRailwaysGameState): HydratedBalkanRailwaysGameState {
        return new HydratedBalkanRailwaysGameState(state)
    }
}
