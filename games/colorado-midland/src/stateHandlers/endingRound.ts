import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedScoreMines, isScoreMines } from '../actions/scoreMines.js'
import type { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'

type EndingRoundAction = HydratedScoreMines

// The end of a round, once everyone has acted: the mines score. No player acts here; the round's
// last action schedules the scoring.
export class EndingRoundStateHandler implements MachineStateHandler<
    EndingRoundAction,
    HydratedColoradoMidlandGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedColoradoMidlandGameState>
    ): action is EndingRoundAction {
        return isScoreMines(action)
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedColoradoMidlandGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedColoradoMidlandGameState>) {
        context.gameState.activePlayerIds = []
    }

    onAction(
        _action: EndingRoundAction,
        _context: MachineContext<HydratedColoradoMidlandGameState>
    ): MachineState {
        return MachineState.EndingRound
    }
}
