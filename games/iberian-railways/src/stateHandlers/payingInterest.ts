import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import { HydratedPayInterest, PayInterest, isPayInterest } from '../actions/payInterest.js'
import type { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'
import { canPayOff } from '../rules/money.js'

export class PayingInterestStateHandler implements MachineStateHandler<
    HydratedPayInterest,
    HydratedIberianRailwaysGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedIberianRailwaysGameState>
    ): action is HydratedPayInterest {
        return isPayInterest(action)
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedIberianRailwaysGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedIberianRailwaysGameState>) {
        const playerId = context.gameState.turnPlayerId()
        context.addSystemAction(PayInterest, { playerId })
    }

    // The pay-off is asked only when it is possible.
    onAction(
        action: HydratedPayInterest,
        context: MachineContext<HydratedIberianRailwaysGameState>
    ): MachineState {
        const player = context.gameState.getPlayerState(action.playerId)
        return canPayOff(player) ? MachineState.PayingOff : MachineState.EndingTurn
    }
}
