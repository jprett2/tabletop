import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedPlaceClaim } from '../actions/placeClaim.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { emptyPositions } from '../rules/mines.js'
import { turnPlayerId } from '../rules/turnOrder.js'
import { passToNextPlayer } from './flow.js'

// Setup: from the First Player clockwise, one claim each per pass, until the Mine Track is full.
export class FillingMineTrackStateHandler implements MachineStateHandler<
    HydratedPlaceClaim,
    HydratedColoradoMidlandGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): action is HydratedPlaceClaim {
        return action instanceof HydratedPlaceClaim && action.verdict(context.gameState).legal
    }

    // Only the player whose turn it is places a claim
    // (rules-interpretations: Filling the Mine Track).
    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): ActionType[] {
        return playerId === turnPlayerId(context.gameState) ? [ActionType.PlaceClaim] : []
    }

    enter(context: MachineContext<HydratedColoradoMidlandGameState>) {
        context.gameState.activePlayerIds = [turnPlayerId(context.gameState)]
    }

    // Three positions per player, so the last pass ends with the First Player next, opening the
    // round's actions.
    onAction(
        _action: HydratedPlaceClaim,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): MachineState {
        const state = context.gameState
        passToNextPlayer(state)
        return emptyPositions(state.mineTrack).length > 0
            ? MachineState.FillingMineTrack
            : MachineState.ChoosingAction
    }
}
