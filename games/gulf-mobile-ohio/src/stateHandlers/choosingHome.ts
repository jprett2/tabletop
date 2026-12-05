import {
    type HydratedAction,
    type MachineStateHandler,
    MachineContext,
    assertExists
} from '@tabletop/common'
import { CancelCharter, HydratedCancelCharter } from '../actions/cancelCharter.js'
import { ChooseHome, HydratedChooseHome } from '../actions/chooseHome.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { treasuryOf } from '../rules/build.js'
import { homeOptions } from '../rules/charter.js'
import { endActionTurn } from './flow.js'

type ChoosingHomeAction = HydratedChooseHome | HydratedCancelCharter

// Charter a Railroad: with no home city to build from, the game cancels the charter; with one, the
// game sets it; with two, the President chooses (rules-interpretations: Home city, Cancelling a
// charter).
export class ChoosingHomeStateHandler implements MachineStateHandler<
    ChoosingHomeAction,
    HydratedGulfMobileOhioGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedGulfMobileOhioGameState>
    ): action is ChoosingHomeAction {
        if (action instanceof HydratedChooseHome || action instanceof HydratedCancelCharter) {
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
        const options = homeOptions(state.board, state, building.railroadId, treasuryOf(building))
        return options.length > 1 ? [ActionType.ChooseHome] : []
    }

    enter(context: MachineContext<HydratedGulfMobileOhioGameState>) {
        const state = context.gameState
        const building = state.building
        assertExists(building, 'No charter is in progress')
        const { playerId, railroadId } = building
        state.activePlayerIds = [playerId]
        const options = homeOptions(state.board, state, railroadId, treasuryOf(building))
        const [cityId, ...others] = options
        if (cityId === undefined) {
            context.addSystemAction(CancelCharter, { playerId })
        } else if (others.length === 0) {
            context.addSystemAction(ChooseHome, { playerId, cityId })
        }
    }

    onAction(
        action: ChoosingHomeAction,
        context: MachineContext<HydratedGulfMobileOhioGameState>
    ): MachineState {
        if (action instanceof HydratedCancelCharter) {
            return endActionTurn(context.gameState, { passed: true })
        }
        return MachineState.Building
    }
}
