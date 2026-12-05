import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import { CollectIncome, HydratedCollectIncome, isCollectIncome } from '../actions/collectIncome.js'
import type { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedBalkanRailwaysGameState } from '../model/gameState.js'

export class CollectingIncomeStateHandler implements MachineStateHandler<
    HydratedCollectIncome,
    HydratedBalkanRailwaysGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedBalkanRailwaysGameState>
    ): action is HydratedCollectIncome {
        return isCollectIncome(action)
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedBalkanRailwaysGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedBalkanRailwaysGameState>) {
        const playerId = context.gameState.turnPlayerId()
        context.addSystemAction(CollectIncome, { playerId })
    }

    onAction(
        _action: HydratedCollectIncome,
        _context: MachineContext<HydratedBalkanRailwaysGameState>
    ): MachineState {
        return MachineState.PayingInterest
    }
}
