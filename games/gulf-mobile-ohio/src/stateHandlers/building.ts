import {
    type HydratedAction,
    type MachineStateHandler,
    MachineContext,
    assertExists
} from '@tabletop/common'
import { FinishBuild, HydratedFinishBuild } from '../actions/finishBuild.js'
import { HydratedPlaceCube } from '../actions/placeCube.js'
import { DIVIDEND_SPACE } from '../data/dividends.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { canPlaceCube, finishRefusal, finishesByItself } from '../rules/build.js'
import { endActionTurn } from './flow.js'

type BuildingAction = HydratedPlaceCube | HydratedFinishBuild

// Building: the builder places cube by cube, and finishes once the build may stop; the game
// finishes it when the money left cannot pay for a cube (rules-interpretations: One cube per
// action).
export class BuildingStateHandler implements MachineStateHandler<
    BuildingAction,
    HydratedGulfMobileOhioGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedGulfMobileOhioGameState>
    ): action is BuildingAction {
        if (action instanceof HydratedPlaceCube || action instanceof HydratedFinishBuild) {
            return action.verdict(context.gameState).legal
        }
        return false
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedGulfMobileOhioGameState>
    ): ActionType[] {
        const state = context.gameState
        const building = state.building
        if (building?.playerId !== playerId) {
            return []
        }
        const offered: [ActionType, boolean][] = [
            [ActionType.PlaceCube, canPlaceCube(state, building)],
            [ActionType.FinishBuild, finishRefusal(state, building) === undefined]
        ]
        return offered.filter(([, allowed]) => allowed).map(([type]) => type)
    }

    // Entered as a build opens and after each cube.
    enter(context: MachineContext<HydratedGulfMobileOhioGameState>) {
        const state = context.gameState
        const building = state.building
        assertExists(building, 'No build is in progress')
        state.activePlayerIds = [building.playerId]
        if (finishesByItself(state, building)) {
            context.addSystemAction(FinishBuild, { playerId: building.playerId })
        }
    }

    onAction(
        action: BuildingAction,
        context: MachineContext<HydratedGulfMobileOhioGameState>
    ): MachineState {
        if (action instanceof HydratedPlaceCube) {
            return MachineState.Building
        }
        if (context.gameState.saleMarker === DIVIDEND_SPACE) {
            return MachineState.PayingDividends
        }
        assertExists(action.metadata, 'A finished build records its kind')
        return endActionTurn(
            context.gameState,
            action.metadata.kind === 'charter' ? 'charter-completed' : 'completed'
        )
    }
}
