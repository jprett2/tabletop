import {
    type HydratedAction,
    type MachineStateHandler,
    MachineContext,
    assertExists
} from '@tabletop/common'
import { AwardShare, HydratedAwardShare } from '../actions/awardShare.js'
import { HydratedDropOut } from '../actions/dropOut.js'
import { HydratedPlaceBid } from '../actions/placeBid.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'

type BiddingAction = HydratedPlaceBid | HydratedDropOut | HydratedAwardShare

// An auction runs bid by bid until one bidder is left, then the game awards the share: a Charter
// share goes on to its colour, a Common share to its build.
export class BiddingStateHandler implements MachineStateHandler<
    BiddingAction,
    HydratedGulfMobileOhioGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedGulfMobileOhioGameState>
    ): action is BiddingAction {
        if (
            action instanceof HydratedPlaceBid ||
            action instanceof HydratedDropOut ||
            action instanceof HydratedAwardShare
        ) {
            return action.verdict(context.gameState).legal
        }
        return false
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedGulfMobileOhioGameState>
    ): ActionType[] {
        const state = context.gameState
        const offered: [ActionType, boolean][] = [
            [ActionType.PlaceBid, HydratedPlaceBid.canBid(state, playerId)],
            [ActionType.DropOut, HydratedDropOut.canDropOut(state, playerId)]
        ]
        return offered.filter(([, allowed]) => allowed).map(([type]) => type)
    }

    enter(context: MachineContext<HydratedGulfMobileOhioGameState>) {
        const state = context.gameState
        const bidding = state.bidding()
        const winner = bidding.winner
        if (winner !== undefined) {
            state.activePlayerIds = [winner.playerId]
            context.addSystemAction(AwardShare, { playerId: winner.playerId })
            return
        }
        const bidderId = bidding.currentBidderId
        assertExists(bidderId, 'An auction in progress has a bidder to act')
        state.activePlayerIds = [bidderId]
    }

    onAction(
        action: BiddingAction,
        _context: MachineContext<HydratedGulfMobileOhioGameState>
    ): MachineState {
        if (action instanceof HydratedAwardShare) {
            return action.metadata?.share === 'charter'
                ? MachineState.ChoosingColour
                : MachineState.Building
        }
        return MachineState.Bidding
    }
}
