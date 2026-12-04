import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { CloseMines, HydratedCloseMines, isCloseMines } from '../actions/closeMines.js'
import { HydratedScoreMines, isScoreMines } from '../actions/scoreMines.js'
import type { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { openNextRefill } from './flow.js'

type EndingRoundAction = HydratedScoreMines | HydratedCloseMines

// The end of a round, once everyone has acted: the mines score, then close. No player acts here;
// the round's last action schedules the scoring, and the scoring the closing.
export class EndingRoundStateHandler implements MachineStateHandler<
    EndingRoundAction,
    HydratedColoradoMidlandGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedColoradoMidlandGameState>
    ): action is EndingRoundAction {
        return isScoreMines(action) || isCloseMines(action)
    }

    // No player acts while the mines score and close.
    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedColoradoMidlandGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedColoradoMidlandGameState>) {
        context.gameState.activePlayerIds = []
    }

    // Once the mines have closed, the refills begin with the first Replacement Order box's turn.
    onAction(
        action: EndingRoundAction,
        context: MachineContext<HydratedColoradoMidlandGameState>
    ): MachineState {
        if (action instanceof HydratedScoreMines) {
            context.addSystemAction(CloseMines, {})
            return MachineState.EndingRound
        }
        openNextRefill(context.gameState)
        return MachineState.ReplacingMines
    }
}
