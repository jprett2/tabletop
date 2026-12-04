import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { EndGame, HydratedEndGame, isEndGame } from '../actions/endGame.js'
import { EndRound, HydratedEndRound, isEndRound } from '../actions/endRound.js'
import { HydratedPlaceClaim, PlaceClaim } from '../actions/placeClaim.js'
import { districtsHeld } from '../data/claims.js'
import { coloradoBoard } from '../data/coloradoMap.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { endTriggersAtRoundEnd } from '../rules/endOfGame.js'
import { openNextRefill, openRound } from './flow.js'

type ReplacingMinesAction = HydratedPlaceClaim | HydratedEndRound | HydratedEndGame

// Refilling the Mine Track: players in Replacement Order each place a claim of their choice from
// their Holdings, in their own turn (rules-interpretations: Refilling). Once the refills are done,
// the end check reads the position: the game ends, or the round does.
export class ReplacingMinesStateHandler implements MachineStateHandler<
    ReplacingMinesAction,
    HydratedColoradoMidlandGameState
> {
    // A refill while a Replacement Order turn is open; once none is left, the end of the round or
    // of the game.
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): action is ReplacingMinesAction {
        if (action instanceof HydratedPlaceClaim) {
            return (
                refillPlayerId(context.gameState) !== undefined &&
                action.verdict(context.gameState).legal
            )
        }
        return (
            refillPlayerId(context.gameState) === undefined &&
            (isEndRound(action) || isEndGame(action))
        )
    }

    // Only the player whose refill turn is open places a claim (rules-interpretations: Refilling).
    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): ActionType[] {
        return playerId === refillPlayerId(context.gameState) ? [ActionType.PlaceClaim] : []
    }

    // The engine places by itself for a player left with claims of a single district. With no
    // refill left, the end of game is checked, only now that the round is over
    // (rules-interpretations: End check).
    enter(context: MachineContext<HydratedColoradoMidlandGameState>) {
        const state = context.gameState
        const playerId = refillPlayerId(state)
        state.activePlayerIds = playerId === undefined ? [] : [playerId]
        if (playerId === undefined) {
            const gameEnds = endTriggersAtRoundEnd(coloradoBoard(), state).length > 0
            context.addSystemAction(gameEnds ? EndGame : EndRound, {})
            return
        }
        const districts = districtsHeld(state.getPlayerState(playerId).holdings)
        if (districts.length === 1) {
            context.addSystemAction(PlaceClaim, { playerId, districtId: districts[0] })
        }
    }

    onAction(
        action: ReplacingMinesAction,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): MachineState {
        const state = context.gameState
        if (action instanceof HydratedEndGame) {
            return MachineState.Ended
        }
        if (action instanceof HydratedEndRound) {
            return openRound(state)
        }
        state.turnManager.endTurn(state.actionCount)
        openNextRefill(state)
        return MachineState.ReplacingMines
    }
}

// The player whose refill turn is open, if any.
function refillPlayerId(state: HydratedColoradoMidlandGameState): string | undefined {
    return state.turnManager.currentTurn()?.playerId
}
