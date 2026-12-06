import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import { HydratedKeepLoans, isKeepLoans } from '../actions/keepLoans.js'
import { HydratedPayOffLoan, isPayOffLoan } from '../actions/payOffLoan.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'

type PayingOffAction = HydratedPayOffLoan | HydratedKeepLoans

export class PayingOffStateHandler implements MachineStateHandler<
    PayingOffAction,
    HydratedIberianRailwaysGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedIberianRailwaysGameState>
    ): action is PayingOffAction {
        return isPayOffLoan(action) || isKeepLoans(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedIberianRailwaysGameState>
    ): ActionType[] {
        return context.gameState.turnPlayerId() === playerId
            ? [ActionType.PayOffLoan, ActionType.KeepLoans]
            : []
    }

    enter(context: MachineContext<HydratedIberianRailwaysGameState>) {
        const state = context.gameState
        state.activePlayerIds = [state.turnPlayerId()]
    }

    onAction(
        _action: PayingOffAction,
        _context: MachineContext<HydratedIberianRailwaysGameState>
    ): MachineState {
        return MachineState.EndingTurn
    }
}
