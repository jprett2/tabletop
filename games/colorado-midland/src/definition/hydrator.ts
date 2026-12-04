import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import { HydratedBuild, isBuild } from '../actions/build.js'
import { HydratedBuildTrack, isBuildTrack } from '../actions/buildTrack.js'
import {
    HydratedChooseFirstRailroad,
    isChooseFirstRailroad
} from '../actions/chooseFirstRailroad.js'
import { HydratedCloseMines, isCloseMines } from '../actions/closeMines.js'
import { HydratedDeclineTakeover, isDeclineTakeover } from '../actions/declineTakeover.js'
import { HydratedEndGame, isEndGame } from '../actions/endGame.js'
import { HydratedEndRound, isEndRound } from '../actions/endRound.js'
import { HydratedFinishBuild, isFinishBuild } from '../actions/finishBuild.js'
import { HydratedPlaceClaim, isPlaceClaim } from '../actions/placeClaim.js'
import { HydratedScoreMines, isScoreMines } from '../actions/scoreMines.js'
import { HydratedShutDownMine, isShutDownMine } from '../actions/shutDownMine.js'
import { HydratedStartRailroad, isStartRailroad } from '../actions/startRailroad.js'
import { HydratedTakeOverGroup, isTakeOverGroup } from '../actions/takeOverGroup.js'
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
            case isBuild(data):
                return new HydratedBuild(data)
            case isBuildTrack(data):
                return new HydratedBuildTrack(data)
            case isFinishBuild(data):
                return new HydratedFinishBuild(data)
            case isTakeOverGroup(data):
                return new HydratedTakeOverGroup(data)
            case isDeclineTakeover(data):
                return new HydratedDeclineTakeover(data)
            case isStartRailroad(data):
                return new HydratedStartRailroad(data)
            case isShutDownMine(data):
                return new HydratedShutDownMine(data)
            case isScoreMines(data):
                return new HydratedScoreMines(data)
            case isCloseMines(data):
                return new HydratedCloseMines(data)
            case isEndRound(data):
                return new HydratedEndRound(data)
            case isEndGame(data):
                return new HydratedEndGame(data)
            default:
                throw new Error(`Unknown action type ${data.type}`)
        }
    }

    hydrateState(state: ColoradoMidlandGameState): HydratedColoradoMidlandGameState {
        return new HydratedColoradoMidlandGameState(state)
    }
}
