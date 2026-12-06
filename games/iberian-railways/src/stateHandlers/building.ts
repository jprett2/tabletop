import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import { HydratedBuildNothing, isBuildNothing } from '../actions/buildNothing.js'
import { HydratedBuildTrack, isBuildTrack } from '../actions/buildTrack.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'

type BuildingAction = HydratedBuildTrack | HydratedBuildNothing

export class BuildingStateHandler implements MachineStateHandler<
    BuildingAction,
    HydratedIberianRailwaysGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedIberianRailwaysGameState>
    ): action is BuildingAction {
        return isBuildTrack(action) || isBuildNothing(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedIberianRailwaysGameState>
    ): ActionType[] {
        const state = context.gameState
        if (state.turnPlayerId() !== playerId) {
            return []
        }
        return HydratedBuildTrack.canBuild(state, playerId)
            ? [ActionType.BuildTrack, ActionType.BuildNothing]
            : [ActionType.BuildNothing]
    }

    enter(context: MachineContext<HydratedIberianRailwaysGameState>) {
        const state = context.gameState
        state.activePlayerIds = [state.turnPlayerId()]
    }

    onAction(
        _action: BuildingAction,
        _context: MachineContext<HydratedIberianRailwaysGameState>
    ): MachineState {
        return MachineState.CollectingIncome
    }
}
