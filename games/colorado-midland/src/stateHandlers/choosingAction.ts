import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedBuild } from '../actions/build.js'
import { HydratedShutDownMine, hasOwnMine } from '../actions/shutDownMine.js'
import { HydratedStartRailroad } from '../actions/startRailroad.js'
import { coloradoBoard } from '../data/coloradoMap.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { canStartRailroad } from '../rules/startRailroad.js'
import { firstPlayerId, turnPlayerId } from '../rules/turnOrder.js'
import { endActionTurn } from './flow.js'

type ChoosingActionAction = HydratedBuild | HydratedStartRailroad | HydratedShutDownMine

// A round: the turn player takes exactly one action.
export class ChoosingActionStateHandler implements MachineStateHandler<
    ChoosingActionAction,
    HydratedColoradoMidlandGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): action is ChoosingActionAction {
        if (action instanceof HydratedBuild) {
            return action.isAllowed(context.gameState)
        }
        if (action instanceof HydratedStartRailroad || action instanceof HydratedShutDownMine) {
            return action.verdict(context.gameState).legal
        }
        return false
    }

    // Build always; Start a Railroad for the First Player while a group is unused and a city has
    // room; Shut Down a Mine with a mine of one's own on the track
    // (rules-interpretations: Always one action).
    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): ActionType[] {
        const state = context.gameState
        if (playerId !== turnPlayerId(state)) {
            return []
        }
        const available: [ActionType, boolean][] = [
            [ActionType.Build, true],
            [
                ActionType.StartRailroad,
                playerId === firstPlayerId(state) && canStartRailroad(coloradoBoard(), state)
            ],
            [ActionType.ShutDownMine, hasOwnMine(state, playerId)]
        ]
        return available.filter(([, allowed]) => allowed).map(([type]) => type)
    }

    enter(context: MachineContext<HydratedColoradoMidlandGameState>) {
        context.gameState.activePlayerIds = [turnPlayerId(context.gameState)]
    }

    onAction(
        action: ChoosingActionAction,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): MachineState {
        if (action instanceof HydratedBuild) {
            return MachineState.Building
        }
        return endActionTurn(context)
    }
}
