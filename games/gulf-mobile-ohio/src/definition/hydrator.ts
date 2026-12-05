import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import { HydratedAuctionCommon, isAuctionCommon } from '../actions/auctionCommon.js'
import { HydratedAwardShare, isAwardShare } from '../actions/awardShare.js'
import { HydratedCancelCharter, isCancelCharter } from '../actions/cancelCharter.js'
import { HydratedCharterRailroad, isCharterRailroad } from '../actions/charterRailroad.js'
import { HydratedChooseColour, isChooseColour } from '../actions/chooseColour.js'
import { HydratedChooseHome, isChooseHome } from '../actions/chooseHome.js'
import { HydratedDropOut, isDropOut } from '../actions/dropOut.js'
import { HydratedFinishBuild, isFinishBuild } from '../actions/finishBuild.js'
import { HydratedPass, isPass } from '../actions/pass.js'
import { HydratedPayDividends, isPayDividends } from '../actions/payDividends.js'
import { HydratedPlaceBid, isPlaceBid } from '../actions/placeBid.js'
import { HydratedPlaceCube, isPlaceCube } from '../actions/placeCube.js'
import {
    HydratedPresidentialExpansion,
    isPresidentialExpansion
} from '../actions/presidentialExpansion.js'
import type { BoardMap } from '../data/boardMap.js'
import { boardMap } from '../data/boardMaps.js'
import type { MapId } from '../data/maps.js'
import {
    HydratedGulfMobileOhioGameState,
    type GulfMobileOhioGameState
} from '../model/gameState.js'

export class GulfMobileOhioHydrator implements GameHydrator<
    GulfMobileOhioGameState,
    HydratedGulfMobileOhioGameState
> {
    // The board each map is played on.
    constructor(private readonly boardFor: (mapId: MapId) => BoardMap = boardMap) {}

    hydrateAction(data: GameAction): HydratedAction {
        switch (true) {
            case isCharterRailroad(data):
                return new HydratedCharterRailroad(data)
            case isAuctionCommon(data):
                return new HydratedAuctionCommon(data)
            case isPresidentialExpansion(data):
                return new HydratedPresidentialExpansion(data)
            case isPass(data):
                return new HydratedPass(data)
            case isPlaceBid(data):
                return new HydratedPlaceBid(data)
            case isDropOut(data):
                return new HydratedDropOut(data)
            case isAwardShare(data):
                return new HydratedAwardShare(data)
            case isChooseColour(data):
                return new HydratedChooseColour(data)
            case isChooseHome(data):
                return new HydratedChooseHome(data)
            case isCancelCharter(data):
                return new HydratedCancelCharter(data)
            case isPlaceCube(data):
                return new HydratedPlaceCube(data)
            case isFinishBuild(data):
                return new HydratedFinishBuild(data)
            case isPayDividends(data):
                return new HydratedPayDividends(data)
            default:
                throw new Error(`Unknown action type ${data.type}`)
        }
    }

    hydrateState(state: GulfMobileOhioGameState): HydratedGulfMobileOhioGameState {
        return new HydratedGulfMobileOhioGameState(state, this.boardFor(state.mapId))
    }
}
