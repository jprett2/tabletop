import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import { HydratedBuildTrack, isBuildTrack } from '../actions/buildTrack.js'
import { HydratedChooseBuild, isChooseBuild } from '../actions/chooseBuild.js'
import { HydratedEndBuild, isEndBuild } from '../actions/endBuild.js'
import { HydratedFinishBuild, isFinishBuild } from '../actions/finishBuild.js'
import { HydratedSncfGameState, type SncfProjectedState } from '../model/gameState.js'

export class SncfHydrator implements GameHydrator<SncfProjectedState, HydratedSncfGameState> {
    hydrateAction(data: GameAction): HydratedAction {
        switch (true) {
            case isChooseBuild(data):
                return new HydratedChooseBuild(data)
            case isBuildTrack(data):
                return new HydratedBuildTrack(data)
            case isEndBuild(data):
                return new HydratedEndBuild(data)
            case isFinishBuild(data):
                return new HydratedFinishBuild(data)
            default:
                throw new Error(`Unknown action type ${data.type}`)
        }
    }

    hydrateState(state: SncfProjectedState): HydratedSncfGameState {
        return new HydratedSncfGameState(state)
    }
}
