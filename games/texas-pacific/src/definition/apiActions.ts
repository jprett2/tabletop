import { BuildTrack } from '../actions/buildTrack.js'
import { ChooseRanch } from '../actions/chooseRanch.js'
import { ChooseStock } from '../actions/chooseStock.js'
import { ChooseTrack } from '../actions/chooseTrack.js'
import { EndTrack } from '../actions/endTrack.js'
import { GoWest } from '../actions/goWest.js'
import { PassBid } from '../actions/passBid.js'
import { PlaceBid } from '../actions/placeBid.js'
import { ActionType } from './actions.js'

export const TexasPacificApiActions = {
    [ActionType.PlaceBid]: PlaceBid,
    [ActionType.PassBid]: PassBid,
    [ActionType.ChooseStock]: ChooseStock,
    [ActionType.ChooseRanch]: ChooseRanch,
    [ActionType.ChooseTrack]: ChooseTrack,
    [ActionType.BuildTrack]: BuildTrack,
    [ActionType.GoWest]: GoWest,
    [ActionType.EndTrack]: EndTrack
}
