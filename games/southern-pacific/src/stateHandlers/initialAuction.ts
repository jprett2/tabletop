import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import type { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { isAwardShare } from '../actions/awardShare.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import {
    type AuctionAction,
    auctionActionsFor,
    enterAuction,
    isAuctionAction
} from './auctionTurn.js'
import { afterInitialAuction } from './flow.js'

export class InitialAuctionStateHandler implements MachineStateHandler<
    AuctionAction,
    HydratedSpGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedSpGameState>
    ): action is AuctionAction {
        return isAuctionAction(action)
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

    onAction(action: AuctionAction, context: MachineContext<HydratedSpGameState>): MachineState {
        return isAwardShare(action)
            ? afterInitialAuction(context.gameState)
            : MachineState.InitialAuction
    }
}
