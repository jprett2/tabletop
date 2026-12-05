import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedBuildTrack } from '../actions/buildTrack.js'
import { HydratedDeclineTakeover } from '../actions/declineTakeover.js'
import { HydratedFinishBuild, scheduleFinishBuild } from '../actions/finishBuild.js'
import { HydratedTakeOverGroup } from '../actions/takeOverGroup.js'
import { coloradoBoard } from '../data/coloradoMap.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { buildIsOver, isBuildingTurnOf } from '../rules/buildingTurn.js'
import { takeoverOffer } from '../rules/supply.js'
import { turnPlayerId } from '../rules/turnOrder.js'
import { endActionTurn } from './flow.js'

type BuildingAction =
    HydratedBuildTrack | HydratedTakeOverGroup | HydratedDeclineTakeover | HydratedFinishBuild

// Build Railroad Track: the builder places cube by cube until the Build is over, answering a
// takeover offer as soon as a railroad's last cube is placed.
export class BuildingStateHandler implements MachineStateHandler<
    BuildingAction,
    HydratedColoradoMidlandGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): action is BuildingAction {
        if (
            action instanceof HydratedBuildTrack ||
            action instanceof HydratedTakeOverGroup ||
            action instanceof HydratedDeclineTakeover ||
            action instanceof HydratedFinishBuild
        ) {
            return action.verdict(context.gameState).legal
        }
        return false
    }

    // Only the builder acts: the takeover choice first while one is offered, then placements until
    // the Build is over, then, with points left, the finish (rules-interpretations: Takeover at
    // once and final; Placement by placement).
    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): ActionType[] {
        const state = context.gameState
        if (!isBuildingTurnOf(state, playerId)) {
            return []
        }
        if (takeoverOffer(state) !== undefined) {
            return [ActionType.TakeOverGroup, ActionType.DeclineTakeover]
        }
        if (!buildIsOver(coloradoBoard(), state)) {
            return [ActionType.BuildTrack]
        }
        return state.building?.pointsLeft === 0 ? [] : [ActionType.FinishBuild]
    }

    // The Build ends by itself at 0 points, as it opens or after any choice in it.
    enter(context: MachineContext<HydratedColoradoMidlandGameState>) {
        const playerId = turnPlayerId(context.gameState)
        context.gameState.activePlayerIds = [playerId]
        scheduleFinishBuild(context, playerId)
    }

    onAction(
        action: BuildingAction,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): MachineState {
        if (action instanceof HydratedFinishBuild) {
            return endActionTurn(context)
        }
        return MachineState.Building
    }
}
