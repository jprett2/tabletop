import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import { HydratedAwardShare, isAwardShare } from '../actions/awardShare.js'
import { HydratedCharterRailroad, isCharterRailroad } from '../actions/charterRailroad.js'
import { HydratedDropOut, isDropOut } from '../actions/dropOut.js'
import { HydratedPass, isPass } from '../actions/pass.js'
import { HydratedPlaceBid, isPlaceBid } from '../actions/placeBid.js'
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
            case isPass(data):
                return new HydratedPass(data)
            case isPlaceBid(data):
                return new HydratedPlaceBid(data)
            case isDropOut(data):
                return new HydratedDropOut(data)
            case isAwardShare(data):
                return new HydratedAwardShare(data)
            default:
                throw new Error(`Unknown action type ${data.type}`)
        }
    }

    hydrateState(state: GulfMobileOhioGameState): HydratedGulfMobileOhioGameState {
        return new HydratedGulfMobileOhioGameState(state, this.boardFor(state.mapId))
    }
}
