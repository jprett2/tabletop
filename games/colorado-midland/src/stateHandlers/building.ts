import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedBuildTrack } from '../actions/buildTrack.js'
import { HydratedFinishBuild, isFinishBuild, scheduleFinishBuild } from '../actions/finishBuild.js'
import { coloradoBoard } from '../data/coloradoMap.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { buildIsOver, isBuildingTurnOf } from '../rules/buildingTurn.js'
import { turnPlayerId } from '../rules/turnOrder.js'
import { endActionTurn } from './flow.js'

type BuildingAction = HydratedBuildTrack | HydratedFinishBuild

// Build Railroad Track: the builder places cube by cube until the Build is over.
export class BuildingStateHandler implements MachineStateHandler<
    BuildingAction,
    HydratedColoradoMidlandGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): action is BuildingAction {
        if (action instanceof HydratedBuildTrack) {
            return action.verdict(context.gameState).legal
        }
        return isFinishBuild(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): ActionType[] {
        const state = context.gameState
        return isBuildingTurnOf(state, playerId) && !buildIsOver(coloradoBoard(), state)
            ? [ActionType.BuildTrack]
            : []
    }

    // The Build ends by itself once it is over, as it opens or after a placement.
    enter(context: MachineContext<HydratedColoradoMidlandGameState>) {
        const playerId = turnPlayerId(context.gameState)
        context.gameState.activePlayerIds = [playerId]
        scheduleFinishBuild(context, playerId)
    }

    onAction(
        action: BuildingAction,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): MachineState {
        if (action instanceof HydratedBuildTrack) {
            return MachineState.Building
        }
        return endActionTurn(context.gameState)
    }
}
