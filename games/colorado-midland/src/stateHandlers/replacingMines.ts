import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedPlaceClaim, PlaceClaim } from '../actions/placeClaim.js'
import { districtsHeld } from '../data/claims.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { openNextRefill } from './flow.js'

type ReplacingMinesAction = HydratedPlaceClaim

// Refilling the Mine Track: players in Replacement Order each place a claim of their choice from
// their Holdings, in their own turn (rules-interpretations: Refilling).
export class ReplacingMinesStateHandler implements MachineStateHandler<
    ReplacingMinesAction,
    HydratedColoradoMidlandGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): action is ReplacingMinesAction {
        return (
            action instanceof HydratedPlaceClaim &&
            refillPlayerId(context.gameState) !== undefined &&
            action.verdict(context.gameState).legal
        )
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): ActionType[] {
        return playerId === refillPlayerId(context.gameState) ? [ActionType.PlaceClaim] : []
    }

    // The engine places by itself for a player left with claims of a single district.
    enter(context: MachineContext<HydratedColoradoMidlandGameState>) {
        const state = context.gameState
        const playerId = refillPlayerId(state)
        state.activePlayerIds = playerId === undefined ? [] : [playerId]
        if (playerId === undefined) {
            return
        }
        const districts = districtsHeld(state.getPlayerState(playerId).holdings)
        if (districts.length === 1) {
            context.addSystemAction(PlaceClaim, { playerId, districtId: districts[0] })
        }
    }

    onAction(
        _action: ReplacingMinesAction,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): MachineState {
        const state = context.gameState
        state.turnManager.endTurn(state.actionCount)
        openNextRefill(state)
        return MachineState.ReplacingMines
    }
}

// The player whose refill turn is open, if any.
function refillPlayerId(state: HydratedColoradoMidlandGameState): string | undefined {
    return state.turnManager.currentTurn()?.playerId
}
