import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { HydratedAcceptOffer, isAcceptOffer } from '../actions/acceptOffer.js'
import { HydratedCounterOffer, isCounterOffer } from '../actions/counterOffer.js'
import { HydratedDeclineOffer, isDeclineOffer } from '../actions/declineOffer.js'
import { HydratedWithdrawOffer, isWithdrawOffer } from '../actions/withdrawOffer.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { awaitedPresidentId } from '../model/trackSales.js'

type NegotiatingAction =
    HydratedAcceptOffer | HydratedDeclineOffer | HydratedCounterOffer | HydratedWithdrawOffer

// The President whose answer the sale awaits acts, the seller's out of the operating turn; once
// the sale is made or given up, Build/Buy goes on.
export class SaleNegotiationStateHandler implements MachineStateHandler<
    NegotiatingAction,
    HydratedSpGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedSpGameState>
    ): action is NegotiatingAction {
        return (
            isAcceptOffer(action) ||
            isDeclineOffer(action) ||
            isCounterOffer(action) ||
            isWithdrawOffer(action)
        )
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedSpGameState>
    ): ActionType[] {
        const state = context.gameState
        const available: [ActionType, boolean][] = [
            [ActionType.AcceptOffer, HydratedAcceptOffer.canAccept(state, playerId)],
            [ActionType.DeclineOffer, HydratedDeclineOffer.canDecline(state, playerId)],
            [ActionType.CounterOffer, HydratedCounterOffer.canCounter(state, playerId)],
            [ActionType.WithdrawOffer, HydratedWithdrawOffer.canWithdraw(state, playerId)]
        ]
        return available.filter(([, allowed]) => allowed).map(([type]) => type)
    }

    // The buyer's President keeps the turn while the seller's President answers out of it.
    enter(context: MachineContext<HydratedSpGameState>) {
        context.gameState.activePlayerIds = [awaitedPresidentId(context.gameState)]
    }

    onAction(
        action: NegotiatingAction,
        _context: MachineContext<HydratedSpGameState>
    ): MachineState {
        return isCounterOffer(action) ? MachineState.SaleNegotiation : MachineState.BuildingTrack
    }
}
