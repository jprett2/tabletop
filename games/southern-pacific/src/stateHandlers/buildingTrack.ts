import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { HydratedBuildTrack, isBuildTrack } from '../actions/buildTrack.js'
import { FinishTrack, HydratedFinishTrack, isFinishTrack } from '../actions/finishTrack.js'
import type { HydratedSpGameState } from '../model/gameState.js'

type BuildingAction = HydratedBuildTrack | HydratedFinishTrack

export class BuildingTrackStateHandler implements MachineStateHandler<
    BuildingAction,
    HydratedSpGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedSpGameState>
    ): action is BuildingAction {
        return isBuildTrack(action) || isFinishTrack(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedSpGameState>
    ): ActionType[] {
        const state = context.gameState
        const available: [ActionType, boolean][] = [
            [ActionType.BuildTrack, HydratedBuildTrack.canBuild(state, playerId)],
            [ActionType.FinishTrack, HydratedFinishTrack.canFinish(state, playerId)]
        ]
        return available.filter(([, allowed]) => allowed).map(([type]) => type)
    }

    // Build/Buy finishes without asking once nothing more can be built.
    enter(context: MachineContext<HydratedSpGameState>) {
        const state = context.gameState
        const presidentId = state.operatingPresidentId()
        state.activePlayerIds = [presidentId]
        if (!HydratedBuildTrack.canBuild(state, presidentId)) {
            context.addSystemAction(FinishTrack, {
                playerId: presidentId,
                railroadId: state.operatingRailroadId()
            })
        }
    }

    onAction(action: BuildingAction, _context: MachineContext<HydratedSpGameState>): MachineState {
        return isFinishTrack(action) ? MachineState.PayingDividends : MachineState.BuildingTrack
    }
}
