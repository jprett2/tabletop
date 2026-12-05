import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import { HydratedAwardShare, isAwardShare } from '../actions/awardShare.js'
import { HydratedBuildTrack, isBuildTrack } from '../actions/buildTrack.js'
import { HydratedFinishTrack, isFinishTrack } from '../actions/finishTrack.js'
import { HydratedOfferStock, isOfferStock } from '../actions/offerStock.js'
import { HydratedSkipStep, isSkipStep } from '../actions/skipStep.js'
import { HydratedPassBid, isPassBid } from '../actions/passBid.js'
import { HydratedPlaceBid, isPlaceBid } from '../actions/placeBid.js'
import { HydratedSpGameState, type SpGameState } from '../model/gameState.js'

export class SpHydrator implements GameHydrator<SpGameState, HydratedSpGameState> {
    hydrateAction(data: GameAction): HydratedAction {
        switch (true) {
            case isPlaceBid(data):
                return new HydratedPlaceBid(data)
            case isPassBid(data):
                return new HydratedPassBid(data)
            case isAwardShare(data):
                return new HydratedAwardShare(data)
            case isBuildTrack(data):
                return new HydratedBuildTrack(data)
            case isOfferStock(data):
                return new HydratedOfferStock(data)
            case isSkipStep(data):
                return new HydratedSkipStep(data)
            case isFinishTrack(data):
                return new HydratedFinishTrack(data)
            default:
                throw new Error(`Unknown action type ${data.type}`)
        }
    }

    hydrateState(state: SpGameState): HydratedSpGameState {
        return new HydratedSpGameState(state)
    }
}
