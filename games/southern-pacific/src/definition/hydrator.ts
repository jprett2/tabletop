import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import { HydratedAcceptOffer, isAcceptOffer } from '../actions/acceptOffer.js'
import {
    HydratedAwardBullMarketCard,
    isAwardBullMarketCard
} from '../actions/awardBullMarketCard.js'
import { HydratedAwardShare, isAwardShare } from '../actions/awardShare.js'
import { HydratedBuildTrack, isBuildTrack } from '../actions/buildTrack.js'
import { HydratedCounterOffer, isCounterOffer } from '../actions/counterOffer.js'
import { HydratedDeclineOffer, isDeclineOffer } from '../actions/declineOffer.js'
import { HydratedEndGame, isEndGame } from '../actions/endGame.js'
import { HydratedEndRound, isEndRound } from '../actions/endRound.js'
import { HydratedFinishTrack, isFinishTrack } from '../actions/finishTrack.js'
import { HydratedNoSale, isNoSale } from '../actions/noSale.js'
import { HydratedOfferBullShare, isOfferBullShare } from '../actions/offerBullShare.js'
import { HydratedOfferPurchase, isOfferPurchase } from '../actions/offerPurchase.js'
import { HydratedOfferStock, isOfferStock } from '../actions/offerStock.js'
import { HydratedPassBid, isPassBid } from '../actions/passBid.js'
import { HydratedPassOffer, isPassOffer } from '../actions/passOffer.js'
import { HydratedPayDividends, isPayDividends } from '../actions/payDividends.js'
import { HydratedPlaceBid, isPlaceBid } from '../actions/placeBid.js'
import { HydratedSkipStep, isSkipStep } from '../actions/skipStep.js'
import { HydratedWithdrawOffer, isWithdrawOffer } from '../actions/withdrawOffer.js'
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
            case isOfferPurchase(data):
                return new HydratedOfferPurchase(data)
            case isAcceptOffer(data):
                return new HydratedAcceptOffer(data)
            case isDeclineOffer(data):
                return new HydratedDeclineOffer(data)
            case isCounterOffer(data):
                return new HydratedCounterOffer(data)
            case isWithdrawOffer(data):
                return new HydratedWithdrawOffer(data)
            case isPayDividends(data):
                return new HydratedPayDividends(data)
            case isAwardBullMarketCard(data):
                return new HydratedAwardBullMarketCard(data)
            case isOfferBullShare(data):
                return new HydratedOfferBullShare(data)
            case isPassOffer(data):
                return new HydratedPassOffer(data)
            case isNoSale(data):
                return new HydratedNoSale(data)
            case isEndRound(data):
                return new HydratedEndRound(data)
            case isEndGame(data):
                return new HydratedEndGame(data)
            default:
                throw new Error(`Unknown action type ${data.type}`)
        }
    }

    hydrateState(state: SpGameState): HydratedSpGameState {
        return new HydratedSpGameState(state)
    }
}
