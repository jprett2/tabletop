import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import { HydratedChooseAction, isChooseAction } from '../actions/chooseAction.js'
import {
    HydratedBalkanRailwaysGameState,
    type BalkanRailwaysGameState
} from '../model/gameState.js'

export class BalkanRailwaysHydrator implements GameHydrator<
    BalkanRailwaysGameState,
    HydratedBalkanRailwaysGameState
> {
    hydrateAction(data: GameAction): HydratedAction {
        switch (true) {
            case isChooseAction(data):
                return new HydratedChooseAction(data)
            default:
                throw new Error(`Unknown action type ${data.type}`)
        }
    }

    hydrateState(state: BalkanRailwaysGameState): HydratedBalkanRailwaysGameState {
        return new HydratedBalkanRailwaysGameState(state)
    }
}
