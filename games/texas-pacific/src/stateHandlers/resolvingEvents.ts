import {
    MachineContext,
    assertExists,
    type HydratedAction,
    type MachineStateHandler
} from '@tabletop/common'
import type { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { EndGame, HydratedEndGame, isEndGame } from '../actions/endGame.js'
import {
    HydratedOpenTexasPacific,
    OpenTexasPacific,
    isOpenTexasPacific
} from '../actions/openTexasPacific.js'
import {
    HydratedPayGeneralDividends,
    PayGeneralDividends,
    isPayGeneralDividends
} from '../actions/payGeneralDividends.js'
import { TurnEvent, nextTurnEvent } from '../model/events.js'
import type { HydratedTexasPacificGameState } from '../model/gameState.js'
import { afterDecision } from './flow.js'

type EventAction = HydratedOpenTexasPacific | HydratedPayGeneralDividends | HydratedEndGame

// Turn: the events after a Decision resolve here, one system action each, in the order
// nextTurnEvent gives.
export class ResolvingEventsStateHandler implements MachineStateHandler<
    EventAction,
    HydratedTexasPacificGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedTexasPacificGameState>
    ): action is EventAction {
        return isOpenTexasPacific(action) || isPayGeneralDividends(action) || isEndGame(action)
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedTexasPacificGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedTexasPacificGameState>) {
        const state = context.gameState
        const event = nextTurnEvent(state)
        assertExists(event, 'Events resolve only when one is due')
        state.activePlayerIds = []
        switch (event) {
            case TurnEvent.TexasPacificOpening:
                context.addSystemAction(OpenTexasPacific, {})
                return
            case TurnEvent.GeneralDividends:
                context.addSystemAction(PayGeneralDividends, {})
                return
            case TurnEvent.EndOfGame:
                context.addSystemAction(EndGame, {})
                return
        }
    }

    // The T&P opens: its certificate is auctioned at once, and after the sale play goes on as
    // after any Decision (rulings: event order around the T&P opening). General Dividends are
    // followed by the end check, then by the next turn.
    onAction(
        action: EventAction,
        context: MachineContext<HydratedTexasPacificGameState>
    ): MachineState {
        switch (true) {
            case isOpenTexasPacific(action):
                return MachineState.ShareBidding
            case isPayGeneralDividends(action):
                return afterDecision(context.gameState)
            case isEndGame(action):
                return MachineState.EndOfGame
            default:
                throw Error('Invalid action type')
        }
    }
}
