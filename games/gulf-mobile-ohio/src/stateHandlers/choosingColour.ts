import {
    type HydratedAction,
    type MachineStateHandler,
    MachineContext,
    assertExists
} from '@tabletop/common'
import { ChooseColour, HydratedChooseColour } from '../actions/chooseColour.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { treasuryOf } from '../rules/build.js'
import { homeOptions, leadingColours } from '../rules/charter.js'

// Charter a Railroad: the new railroad takes its colour, set by the game when one colour leads and
// chosen by the President among the tied colours otherwise; then a starting railroad builds from
// its home city, and any other railroad, or one that cannot build, goes on to its home city.
export class ChoosingColourStateHandler implements MachineStateHandler<
    HydratedChooseColour,
    HydratedGulfMobileOhioGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedGulfMobileOhioGameState>
    ): action is HydratedChooseColour {
        return action instanceof HydratedChooseColour && action.verdict(context.gameState).legal
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedGulfMobileOhioGameState>
    ): ActionType[] {
        const state = context.gameState
        return state.building?.playerId === playerId && leadingColours(state).length > 1
            ? [ActionType.ChooseColour]
            : []
    }

    enter(context: MachineContext<HydratedGulfMobileOhioGameState>) {
        const state = context.gameState
        const building = state.building
        assertExists(building, 'No charter is in progress')
        state.activePlayerIds = [building.playerId]
        const [colour, ...tied] = leadingColours(state)
        if (tied.length === 0) {
            context.addSystemAction(ChooseColour, { playerId: building.playerId, colour })
        }
    }

    onAction(
        _action: HydratedChooseColour,
        context: MachineContext<HydratedGulfMobileOhioGameState>
    ): MachineState {
        const state = context.gameState
        const building = state.building
        assertExists(building, 'No charter is in progress')
        const { railroadId } = building
        const startsAtHome =
            state.board.railroad(railroadId).starting &&
            homeOptions(state.board, state, railroadId, treasuryOf(building)).length > 0
        return startsAtHome ? MachineState.Building : MachineState.ChoosingHome
    }
}
