import { BuildNothing } from '../actions/buildNothing.js'
import { BuildTrack } from '../actions/buildTrack.js'
import { BuyNothing } from '../actions/buyNothing.js'
import { ChooseAction } from '../actions/chooseAction.js'
import { ChooseOrientExpressRoute } from '../actions/chooseOrientExpressRoute.js'
import { KeepLoans } from '../actions/keepLoans.js'
import { PayOffLoan } from '../actions/payOffLoan.js'
import { PurchaseInterest } from '../actions/purchaseInterest.js'
import { ActionType } from './actions.js'

export const BalkanRailwaysApiActions = {
    [ActionType.ChooseAction]: ChooseAction,
    [ActionType.BuildTrack]: BuildTrack,
    [ActionType.BuildNothing]: BuildNothing,
    [ActionType.PurchaseInterest]: PurchaseInterest,
    [ActionType.BuyNothing]: BuyNothing,
    [ActionType.ChooseOrientExpressRoute]: ChooseOrientExpressRoute,
    [ActionType.PayOffLoan]: PayOffLoan,
    [ActionType.KeepLoans]: KeepLoans
}
