import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedBuild } from '../actions/build.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { turnPlayerId } from '../rules/turnOrder.js'

type ChoosingActionAction = HydratedBuild

// A round: the turn player takes exactly one action.
export class ChoosingActionStateHandler implements MachineStateHandler<
    ChoosingActionAction,
    HydratedColoradoMidlandGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): action is ChoosingActionAction {
        return action instanceof HydratedBuild && action.isAllowed(context.gameState)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): ActionType[] {
        return playerId === turnPlayerId(context.gameState) ? [ActionType.Build] : []
    }

    enter(context: MachineContext<HydratedColoradoMidlandGameState>) {
        context.gameState.activePlayerIds = [turnPlayerId(context.gameState)]
    }

    onAction(
        _action: ChoosingActionAction,
        _context: MachineContext<HydratedColoradoMidlandGameState>
    ): MachineState {
        return MachineState.Building
    }
}
