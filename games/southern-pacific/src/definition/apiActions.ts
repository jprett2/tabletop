import { AwardShare } from '../actions/awardShare.js'
import { BuildTrack } from '../actions/buildTrack.js'
import { FinishTrack } from '../actions/finishTrack.js'
import { OfferStock } from '../actions/offerStock.js'
import { PassBid } from '../actions/passBid.js'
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
    [ActionType.FinishTrack]: FinishTrack
}
