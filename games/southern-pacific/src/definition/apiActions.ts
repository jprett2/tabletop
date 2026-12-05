import { AcceptOffer } from '../actions/acceptOffer.js'
import { AwardShare } from '../actions/awardShare.js'
import { BuildTrack } from '../actions/buildTrack.js'
import { CounterOffer } from '../actions/counterOffer.js'
import { DeclineOffer } from '../actions/declineOffer.js'
import { FinishTrack } from '../actions/finishTrack.js'
import { OfferPurchase } from '../actions/offerPurchase.js'
import { OfferStock } from '../actions/offerStock.js'
import { WithdrawOffer } from '../actions/withdrawOffer.js'
import { PassBid } from '../actions/passBid.js'
import { PayDividends } from '../actions/payDividends.js'
import { PlaceBid } from '../actions/placeBid.js'
import { SkipStep } from '../actions/skipStep.js'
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
    [ActionType.PayDividends]: PayDividends
}
