import {
    MachineContext,
    assertExists,
    type HydratedAction,
    type MachineStateHandler
} from '@tabletop/common'
import type { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import {
    HydratedOpenTexasPacific,
    OpenTexasPacific,
    isOpenTexasPacific
} from '../actions/openTexasPacific.js'
import { TurnEvent, nextTurnEvent } from '../model/events.js'
import type { HydratedTexasPacificGameState } from '../model/gameState.js'

type EventAction = HydratedOpenTexasPacific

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
        return isOpenTexasPacific(action)
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedTexasPacificGameState>
    ): ActionType[] {
        return []
    }

    // General Dividends get their system action with the dividends themselves; until then a
    // turn that owes them waits here.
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
                return
        }
    }

    // The T&P opens: its certificate is auctioned at once, and after the sale play goes on as
    // after any Decision (rulings: event order around the T&P opening).
    onAction(
        _action: EventAction,
        _context: MachineContext<HydratedTexasPacificGameState>
    ): MachineState {
        return MachineState.ShareBidding
    }
}
