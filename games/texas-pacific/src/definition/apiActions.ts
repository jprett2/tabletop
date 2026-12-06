import { ChooseStock } from '../actions/chooseStock.js'
import { PassBid } from '../actions/passBid.js'
import { PlaceBid } from '../actions/placeBid.js'
import { ActionType } from './actions.js'

export const TexasPacificApiActions = {
    [ActionType.PlaceBid]: PlaceBid,
    [ActionType.PassBid]: PassBid,
    [ActionType.ChooseStock]: ChooseStock
}
