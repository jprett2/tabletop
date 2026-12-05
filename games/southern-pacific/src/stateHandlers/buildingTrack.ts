import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { HydratedFinishTrack, isFinishTrack } from '../actions/finishTrack.js'
import type { HydratedSpGameState } from '../model/gameState.js'

type BuildingAction = HydratedFinishTrack

export class BuildingTrackStateHandler implements MachineStateHandler<
    BuildingAction,
    HydratedSpGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedSpGameState>
    ): action is BuildingAction {
        return isFinishTrack(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedSpGameState>
    ): ActionType[] {
        const state = context.gameState
        const available: [ActionType, boolean][] = [
            [ActionType.FinishTrack, HydratedFinishTrack.canFinish(state, playerId)]
        ]
        return available.filter(([, allowed]) => allowed).map(([type]) => type)
    }

    enter(context: MachineContext<HydratedSpGameState>) {
        const state = context.gameState
        state.activePlayerIds = [state.operatingPresidentId()]
    }

    onAction(_action: BuildingAction, _context: MachineContext<HydratedSpGameState>): MachineState {
        return MachineState.PayingDividends
    }
}
