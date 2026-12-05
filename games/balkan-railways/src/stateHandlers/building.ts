import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import { HydratedBuildNothing, isBuildNothing } from '../actions/buildNothing.js'
import { HydratedBuildTrack, isBuildTrack } from '../actions/buildTrack.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedBalkanRailwaysGameState } from '../model/gameState.js'

type BuildingAction = HydratedBuildTrack | HydratedBuildNothing

export class BuildingStateHandler implements MachineStateHandler<
    BuildingAction,
    HydratedBalkanRailwaysGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedBalkanRailwaysGameState>
    ): action is BuildingAction {
        return isBuildTrack(action) || isBuildNothing(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedBalkanRailwaysGameState>
    ): ActionType[] {
        const state = context.gameState
        if (state.turnPlayerId() !== playerId) {
            return []
        }
        return HydratedBuildTrack.canBuild(state, playerId)
            ? [ActionType.BuildTrack, ActionType.BuildNothing]
            : [ActionType.BuildNothing]
    }

    enter(context: MachineContext<HydratedBalkanRailwaysGameState>) {
        const state = context.gameState
        state.activePlayerIds = [state.turnPlayerId()]
    }

    // A build that first joins Trieste to an Approach has its builder pick the Orient Express
    // route before the income step.
    onAction(
        action: BuildingAction,
        _context: MachineContext<HydratedBalkanRailwaysGameState>
    ): MachineState {
        return isBuildTrack(action) && action.metadata?.joinsOrientExpress
            ? MachineState.ChoosingOrientExpressRoute
            : MachineState.CollectingIncome
    }
}
