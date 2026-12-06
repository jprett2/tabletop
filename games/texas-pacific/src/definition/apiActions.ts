import { BuildTrack } from '../actions/buildTrack.js'
import { ChooseStock } from '../actions/chooseStock.js'
import { ChooseTrack } from '../actions/chooseTrack.js'
import { EndTrack } from '../actions/endTrack.js'
import { PassBid } from '../actions/passBid.js'
import { PlaceBid } from '../actions/placeBid.js'
import { ActionType } from './actions.js'

export const TexasPacificApiActions = {
    [ActionType.PlaceBid]: PlaceBid,
    [ActionType.PassBid]: PassBid,
    [ActionType.ChooseStock]: ChooseStock,
    [ActionType.ChooseTrack]: ChooseTrack,
    [ActionType.BuildTrack]: BuildTrack,
    [ActionType.EndTrack]: EndTrack
}
