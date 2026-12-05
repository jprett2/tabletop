import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import type { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { isAwardShare } from '../actions/awardShare.js'
import { type HydratedNoSale, isNoSale } from '../actions/noSale.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import {
    type AuctionAction,
    auctionActionsFor,
    enterAuction,
    isAuctionAction
} from './auctionTurn.js'
import { afterBullMarketTurn } from './flow.js'

type BullMarketAuctionAction = AuctionAction | HydratedNoSale

export class BullMarketAuctionStateHandler implements MachineStateHandler<
    BullMarketAuctionAction,
    HydratedSpGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedSpGameState>
    ): action is BullMarketAuctionAction {
        return isAuctionAction(action) || isNoSale(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedSpGameState>
    ): ActionType[] {
        return auctionActionsFor(context.gameState, playerId)
    }

    enter(context: MachineContext<HydratedSpGameState>) {
        enterAuction(context)
    }

    onAction(
        action: BullMarketAuctionAction,
        context: MachineContext<HydratedSpGameState>
    ): MachineState {
        return isAwardShare(action) || isNoSale(action)
            ? afterBullMarketTurn(context.gameState)
            : MachineState.BullMarketAuction
    }
}
