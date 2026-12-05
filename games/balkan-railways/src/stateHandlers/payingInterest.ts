import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import { HydratedPayInterest, PayInterest, isPayInterest } from '../actions/payInterest.js'
import type { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedBalkanRailwaysGameState } from '../model/gameState.js'
import { canPayOff } from '../rules/money.js'

export class PayingInterestStateHandler implements MachineStateHandler<
    HydratedPayInterest,
    HydratedBalkanRailwaysGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedBalkanRailwaysGameState>
    ): action is HydratedPayInterest {
        return isPayInterest(action)
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedBalkanRailwaysGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedBalkanRailwaysGameState>) {
        const playerId = context.gameState.turnPlayerId()
        context.addSystemAction(PayInterest, { playerId })
    }

    // The pay-off is asked only when it is possible.
    onAction(
        action: HydratedPayInterest,
        context: MachineContext<HydratedBalkanRailwaysGameState>
    ): MachineState {
        const player = context.gameState.getPlayerState(action.playerId)
        return canPayOff(player) ? MachineState.PayingOff : MachineState.EndingTurn
    }
}
