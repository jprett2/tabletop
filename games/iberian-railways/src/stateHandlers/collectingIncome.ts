import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import { CollectIncome, HydratedCollectIncome, isCollectIncome } from '../actions/collectIncome.js'
import type { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'

export class CollectingIncomeStateHandler implements MachineStateHandler<
    HydratedCollectIncome,
    HydratedIberianRailwaysGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedIberianRailwaysGameState>
    ): action is HydratedCollectIncome {
        return isCollectIncome(action)
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedIberianRailwaysGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedIberianRailwaysGameState>) {
        const playerId = context.gameState.turnPlayerId()
        context.addSystemAction(CollectIncome, { playerId })
    }

    onAction(
        _action: HydratedCollectIncome,
        _context: MachineContext<HydratedIberianRailwaysGameState>
    ): MachineState {
        return MachineState.PayingInterest
    }
}
