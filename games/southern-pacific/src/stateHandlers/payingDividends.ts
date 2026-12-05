import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import type { MachineState } from '../definition/states.js'
import { HydratedPayDividends, isPayDividends } from '../actions/payDividends.js'
import { HydratedSkipStep, isSkipStep } from '../actions/skipStep.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { endOperation } from './flow.js'

type PayingAction = HydratedPayDividends | HydratedSkipStep

export class PayingDividendsStateHandler implements MachineStateHandler<
    PayingAction,
    HydratedSpGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedSpGameState>
    ): action is PayingAction {
        return isPayDividends(action) || isSkipStep(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedSpGameState>
    ): ActionType[] {
        const state = context.gameState
        const available: [ActionType, boolean][] = [
            [ActionType.PayDividends, HydratedPayDividends.canPay(state, playerId)],
            [ActionType.SkipStep, HydratedSkipStep.canSkip(state, playerId)]
        ]
        return available.filter(([, allowed]) => allowed).map(([type]) => type)
    }

    enter(context: MachineContext<HydratedSpGameState>) {
        const state = context.gameState
        state.activePlayerIds = [state.operatingPresidentId()]
    }

    onAction(_action: PayingAction, context: MachineContext<HydratedSpGameState>): MachineState {
        return endOperation(context.gameState)
    }
}
