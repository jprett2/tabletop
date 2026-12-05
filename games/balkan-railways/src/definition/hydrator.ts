import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import { HydratedBuildNothing, isBuildNothing } from '../actions/buildNothing.js'
import { HydratedBuildTrack, isBuildTrack } from '../actions/buildTrack.js'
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
            case isBuildTrack(data):
                return new HydratedBuildTrack(data)
            case isBuildNothing(data):
                return new HydratedBuildNothing(data)
            default:
                throw new Error(`Unknown action type ${data.type}`)
        }
    }

    hydrateState(state: BalkanRailwaysGameState): HydratedBalkanRailwaysGameState {
        return new HydratedBalkanRailwaysGameState(state)
    }
}
