import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedChooseFirstRailroad } from '../actions/chooseFirstRailroad.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { firstPlayerId } from '../rules/turnOrder.js'

// Setup: the First Player picks the first railroad before the Mine Track is filled.
export class ChoosingFirstRailroadStateHandler implements MachineStateHandler<
    HydratedChooseFirstRailroad,
    HydratedColoradoMidlandGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): action is HydratedChooseFirstRailroad {
        return (
            action instanceof HydratedChooseFirstRailroad && action.verdict(context.gameState).legal
        )
    }

    // Only the First Player chooses (rules-interpretations: First railroad).
    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): ActionType[] {
        return playerId === firstPlayerId(context.gameState) ? [ActionType.ChooseFirstRailroad] : []
    }

    enter(context: MachineContext<HydratedColoradoMidlandGameState>) {
        context.gameState.activePlayerIds = [firstPlayerId(context.gameState)]
    }

    // Setup: the First Player also places the first claim, so their turn goes on.
    onAction(
        _action: HydratedChooseFirstRailroad,
        _context: MachineContext<HydratedColoradoMidlandGameState>
    ): MachineState {
        return MachineState.FillingMineTrack
    }
}
