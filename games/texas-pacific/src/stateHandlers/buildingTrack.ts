import {
    MachineContext,
    assertExists,
    type HydratedAction,
    type MachineStateHandler
} from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { HydratedBuildTrack, isBuildTrack } from '../actions/buildTrack.js'
import {
    CompleteTrack,
    HydratedCompleteTrack,
    HydratedEndTrack,
    isCompleteTrack,
    isEndTrack
} from '../actions/endTrack.js'
import { HydratedGoWest, isGoWest } from '../actions/goWest.js'
import { buildChoices } from '../model/expansion.js'
import type { HydratedTexasPacificGameState } from '../model/gameState.js'
import { goWestOpen } from '../model/goWest.js'
import { afterDecision } from './flow.js'

type TrackAction = HydratedBuildTrack | HydratedGoWest | HydratedEndTrack | HydratedCompleteTrack

export class BuildingTrackStateHandler implements MachineStateHandler<
    TrackAction,
    HydratedTexasPacificGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedTexasPacificGameState>
    ): action is TrackAction {
        return (
            isBuildTrack(action) ||
            isGoWest(action) ||
            isEndTrack(action) ||
            isCompleteTrack(action)
        )
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedTexasPacificGameState>
    ): ActionType[] {
        const state = context.gameState
        const available: [ActionType, boolean][] = [
            [ActionType.BuildTrack, HydratedBuildTrack.canBuild(state, playerId)],
            [ActionType.GoWest, HydratedGoWest.canGoWest(state, playerId)],
            [ActionType.EndTrack, HydratedEndTrack.canEnd(state, playerId)]
        ]
        return available.filter(([, allowed]) => allowed).map(([type]) => type)
    }

    // Rulings, one cube per action: the decision ends by itself at three builds (the T&P has no
    // limit), or when the treasury, the cubes or the legal hexes run out, unless the railroad may
    // still Go West (rulings: when Go West may be declared).
    enter(context: MachineContext<HydratedTexasPacificGameState>) {
        const state = context.gameState
        const decision = state.trackDecision
        assertExists(decision, 'BuildingTrack needs a Track Decision under way')
        const canBuild = buildChoices(state, decision.railroadId, decision.built.length).length > 0
        if (!canBuild && !goWestOpen(state, decision)) {
            state.activePlayerIds = []
            context.addSystemAction(CompleteTrack, {})
            return
        }
        state.activePlayerIds = [state.turnPlayerId()]
    }

    onAction(
        action: TrackAction,
        context: MachineContext<HydratedTexasPacificGameState>
    ): MachineState {
        return isBuildTrack(action) ? MachineState.BuildingTrack : afterDecision(context.gameState)
    }
}
