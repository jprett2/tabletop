import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import { HydratedBuildNothing, isBuildNothing } from '../actions/buildNothing.js'
import { HydratedBuildTrack, isBuildTrack } from '../actions/buildTrack.js'
import { HydratedBuyNothing, isBuyNothing } from '../actions/buyNothing.js'
import { HydratedChooseAction, isChooseAction } from '../actions/chooseAction.js'
import {
    HydratedChooseOrientExpressRoute,
    isChooseOrientExpressRoute
} from '../actions/chooseOrientExpressRoute.js'
import { HydratedCollectIncome, isCollectIncome } from '../actions/collectIncome.js'
import { HydratedEndGame, isEndGame } from '../actions/endGame.js'
import { HydratedEndTurn, isEndTurn } from '../actions/endTurn.js'
import { HydratedKeepLoans, isKeepLoans } from '../actions/keepLoans.js'
import { HydratedPayInterest, isPayInterest } from '../actions/payInterest.js'
import { HydratedPayOffLoan, isPayOffLoan } from '../actions/payOffLoan.js'
import { HydratedPurchaseInterest, isPurchaseInterest } from '../actions/purchaseInterest.js'
import {
    HydratedBalkanRailwaysGameState,
    type BalkanRailwaysGameState
} from '../model/gameState.js'

export class BalkanRailwaysHydrator implements GameHydrator<
    BalkanRailwaysGameState,
    HydratedBalkanRailwaysGameState
> {
    hydrateAction(data: GameAction): HydratedAction {
        switch (true) {
            case isChooseAction(data):
                return new HydratedChooseAction(data)
            case isBuildTrack(data):
                return new HydratedBuildTrack(data)
            case isBuildNothing(data):
                return new HydratedBuildNothing(data)
            case isPurchaseInterest(data):
                return new HydratedPurchaseInterest(data)
            case isBuyNothing(data):
                return new HydratedBuyNothing(data)
            case isChooseOrientExpressRoute(data):
                return new HydratedChooseOrientExpressRoute(data)
            case isCollectIncome(data):
                return new HydratedCollectIncome(data)
            case isPayInterest(data):
                return new HydratedPayInterest(data)
            case isPayOffLoan(data):
                return new HydratedPayOffLoan(data)
            case isKeepLoans(data):
                return new HydratedKeepLoans(data)
            case isEndTurn(data):
                return new HydratedEndTurn(data)
            case isEndGame(data):
                return new HydratedEndGame(data)
            default:
                throw new Error(`Unknown action type ${data.type}`)
        }
    }

    hydrateState(state: BalkanRailwaysGameState): HydratedBalkanRailwaysGameState {
        return new HydratedBalkanRailwaysGameState(state)
    }
}
