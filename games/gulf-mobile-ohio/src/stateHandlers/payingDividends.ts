import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedPayDividends, PayDividends } from '../actions/payDividends.js'
import type { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { endActionTurn } from './flow.js'

// Dividends: the game pays them as the marker reaches its last space, and the turn ends.
export class PayingDividendsStateHandler implements MachineStateHandler<
    HydratedPayDividends,
    HydratedGulfMobileOhioGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedGulfMobileOhioGameState>
    ): action is HydratedPayDividends {
        return action instanceof HydratedPayDividends && action.verdict(context.gameState).legal
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedGulfMobileOhioGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedGulfMobileOhioGameState>) {
        context.gameState.activePlayerIds = []
        context.addSystemAction(PayDividends)
    }

    onAction(
        _action: HydratedPayDividends,
        context: MachineContext<HydratedGulfMobileOhioGameState>
    ): MachineState {
        return endActionTurn(context.gameState, { passed: false })
    }
}
