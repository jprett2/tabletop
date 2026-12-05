import { AcceptOffer } from '../actions/acceptOffer.js'
import { AwardBullMarketCard } from '../actions/awardBullMarketCard.js'
import { AwardShare } from '../actions/awardShare.js'
import { BuildTrack } from '../actions/buildTrack.js'
import { CounterOffer } from '../actions/counterOffer.js'
import { DeclineOffer } from '../actions/declineOffer.js'
import { EndGame } from '../actions/endGame.js'
import { EndRound } from '../actions/endRound.js'
import { FinishTrack } from '../actions/finishTrack.js'
import { NoSale } from '../actions/noSale.js'
import { OfferBullShare } from '../actions/offerBullShare.js'
import { OfferPurchase } from '../actions/offerPurchase.js'
import { OfferStock } from '../actions/offerStock.js'
import { PassBid } from '../actions/passBid.js'
import { PassOffer } from '../actions/passOffer.js'
import { PayDividends } from '../actions/payDividends.js'
import { PlaceBid } from '../actions/placeBid.js'
import { SkipStep } from '../actions/skipStep.js'
import { WithdrawOffer } from '../actions/withdrawOffer.js'
import { ActionType } from './actions.js'

export const SpApiActions = {
    [ActionType.PlaceBid]: PlaceBid,
    [ActionType.PassBid]: PassBid,
    [ActionType.AwardShare]: AwardShare,
    [ActionType.BuildTrack]: BuildTrack,
    [ActionType.OfferStock]: OfferStock,
    [ActionType.SkipStep]: SkipStep,
    [ActionType.FinishTrack]: FinishTrack,
    [ActionType.OfferPurchase]: OfferPurchase,
    [ActionType.AcceptOffer]: AcceptOffer,
    [ActionType.DeclineOffer]: DeclineOffer,
    [ActionType.CounterOffer]: CounterOffer,
    [ActionType.WithdrawOffer]: WithdrawOffer,
    [ActionType.PayDividends]: PayDividends,
    [ActionType.AwardBullMarketCard]: AwardBullMarketCard,
    [ActionType.OfferBullShare]: OfferBullShare,
    [ActionType.PassOffer]: PassOffer,
    [ActionType.NoSale]: NoSale,
    [ActionType.EndRound]: EndRound,
    [ActionType.EndGame]: EndGame
}
