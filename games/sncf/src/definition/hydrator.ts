import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import { HydratedBuildTrack, isBuildTrack } from '../actions/buildTrack.js'
import { HydratedBuyShares, isBuyShares } from '../actions/buyShares.js'
import { HydratedChooseBuild, isChooseBuild } from '../actions/chooseBuild.js'
import { HydratedEndBuild, isEndBuild } from '../actions/endBuild.js'
import { HydratedEndGame, isEndGame } from '../actions/endGame.js'
import { HydratedFinishBuild, isFinishBuild } from '../actions/finishBuild.js'
import { HydratedSellShare, isSellShare } from '../actions/sellShare.js'
import { HydratedStartRailroad, isStartRailroad } from '../actions/startRailroad.js'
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
            case isSellShare(data):
                return new HydratedSellShare(data)
            case isBuyShares(data):
                return new HydratedBuyShares(data)
            case isStartRailroad(data):
                return new HydratedStartRailroad(data)
            case isEndGame(data):
                return new HydratedEndGame(data)
            default:
                throw new Error(`Unknown action type ${data.type}`)
        }
    }

    hydrateState(state: SncfProjectedState): HydratedSncfGameState {
        return new HydratedSncfGameState(state)
    }
}
