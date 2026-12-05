import { AwardShare } from '../actions/awardShare.js'
import { BuildTrack } from '../actions/buildTrack.js'
import { PassBid } from '../actions/passBid.js'
import { PlaceBid } from '../actions/placeBid.js'
import { ActionType } from './actions.js'

export const SpApiActions = {
    [ActionType.PlaceBid]: PlaceBid,
    [ActionType.PassBid]: PassBid,
    [ActionType.AwardShare]: AwardShare,
    [ActionType.BuildTrack]: BuildTrack
}
