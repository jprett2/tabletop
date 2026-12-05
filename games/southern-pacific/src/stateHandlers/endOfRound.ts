import {
    type HydratedAction,
    type MachineStateHandler,
    MachineContext,
    assertExists
} from '@tabletop/common'
import type { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { EndGame } from '../actions/endGame.js'
import { EndRound, type HydratedEndRound, isEndRound } from '../actions/endRound.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { startRound } from './flow.js'

// After the Bull Market the round ends and the end check decides between the game's end and a
// new round.
export class EndOfRoundStateHandler implements MachineStateHandler<
    HydratedEndRound,
    HydratedSpGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedSpGameState>
    ): action is HydratedEndRound {
        return isEndRound(action)
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedSpGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedSpGameState>) {
        context.gameState.activePlayerIds = []
        context.addSystemAction(EndRound, {})
    }

    onAction(action: HydratedEndRound, context: MachineContext<HydratedSpGameState>): MachineState {
        const metadata = action.metadata
        assertExists(metadata, 'The end check is recorded')
        if (metadata.gameEnds) {
            context.addSystemAction(EndGame, {})
            return MachineState.EndOfGame
        }
        return startRound(context.gameState)
    }
}
