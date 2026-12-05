import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedBuildTrack } from '../actions/buildTrack.js'
import { HydratedEndBuild } from '../actions/endBuild.js'
import { HydratedFinishBuild, scheduleFinishBuild } from '../actions/finishBuild.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedSncfGameState } from '../model/gameState.js'
import { turnPlayerId } from '../rules/turn.js'
import { endTurn } from './turnEnd.js'

type BuildingAction = HydratedBuildTrack | HydratedEndBuild | HydratedFinishBuild

// Build Railroad Track: the picked railroad places its track one cube at a time.
export class BuildingStateHandler implements MachineStateHandler<
    BuildingAction,
    HydratedSncfGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedSncfGameState>
    ): action is BuildingAction {
        if (action instanceof HydratedBuildTrack) {
            return action.verdict(context.gameState).legal
        }
        if (action instanceof HydratedEndBuild) {
            return HydratedEndBuild.canEnd(context.gameState, action.playerId)
        }
        return action instanceof HydratedFinishBuild
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedSncfGameState>
    ): ActionType[] {
        const state = context.gameState
        const available: [ActionType, boolean][] = [
            [ActionType.BuildTrack, HydratedBuildTrack.canBuild(state, playerId)],
            [ActionType.EndBuild, HydratedEndBuild.canEnd(state, playerId)]
        ]
        return available.filter(([, allowed]) => allowed).map(([type]) => type)
    }

    // Build Railroad Track: the build ends by itself once the railroad can place no more track.
    enter(context: MachineContext<HydratedSncfGameState>) {
        const state = context.gameState
        const playerId = turnPlayerId(state)
        state.activePlayerIds = [playerId]
        scheduleFinishBuild(context, playerId)
    }

    // Build Railroad Track: each track keeps the build open; ending or finishing it completes the
    // turn.
    onAction(action: BuildingAction, context: MachineContext<HydratedSncfGameState>): MachineState {
        if (action instanceof HydratedBuildTrack) {
            return MachineState.Building
        }
        return endTurn(context.gameState)
    }
}
