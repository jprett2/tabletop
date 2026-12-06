import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import { HydratedAwardShare, isAwardShare } from '../actions/awardShare.js'
import { HydratedBuildTrack, isBuildTrack } from '../actions/buildTrack.js'
import { HydratedChooseRanch, isChooseRanch } from '../actions/chooseRanch.js'
import { HydratedChooseStock, isChooseStock } from '../actions/chooseStock.js'
import { HydratedChooseTrack, isChooseTrack } from '../actions/chooseTrack.js'
import { HydratedEndGame, isEndGame } from '../actions/endGame.js'
import {
    HydratedCompleteTrack,
    HydratedEndTrack,
    isCompleteTrack,
    isEndTrack
} from '../actions/endTrack.js'
import { HydratedGoWest, isGoWest } from '../actions/goWest.js'
import { HydratedOpenTexasPacific, isOpenTexasPacific } from '../actions/openTexasPacific.js'
import { HydratedPassBid, isPassBid } from '../actions/passBid.js'
import {
    HydratedPayGeneralDividends,
    isPayGeneralDividends
} from '../actions/payGeneralDividends.js'
import { HydratedPlaceBid, isPlaceBid } from '../actions/placeBid.js'
import { HydratedTexasPacificGameState, type TexasPacificGameState } from '../model/gameState.js'

export class TexasPacificHydrator implements GameHydrator<
    TexasPacificGameState,
    HydratedTexasPacificGameState
> {
    hydrateAction(data: GameAction): HydratedAction {
        switch (true) {
            case isPlaceBid(data):
                return new HydratedPlaceBid(data)
            case isPassBid(data):
                return new HydratedPassBid(data)
            case isAwardShare(data):
                return new HydratedAwardShare(data)
            case isChooseStock(data):
                return new HydratedChooseStock(data)
            case isChooseRanch(data):
                return new HydratedChooseRanch(data)
            case isChooseTrack(data):
                return new HydratedChooseTrack(data)
            case isBuildTrack(data):
                return new HydratedBuildTrack(data)
            case isGoWest(data):
                return new HydratedGoWest(data)
            case isEndTrack(data):
                return new HydratedEndTrack(data)
            case isCompleteTrack(data):
                return new HydratedCompleteTrack(data)
            case isOpenTexasPacific(data):
                return new HydratedOpenTexasPacific(data)
            case isPayGeneralDividends(data):
                return new HydratedPayGeneralDividends(data)
            case isEndGame(data):
                return new HydratedEndGame(data)
            default:
                throw new Error(`Unknown action type ${data.type}`)
        }
    }

    hydrateState(state: TexasPacificGameState): HydratedTexasPacificGameState {
        return new HydratedTexasPacificGameState(state)
    }
}
