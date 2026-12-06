import {
    MachineContext,
    assert,
    assertExists,
    type HydratedAction,
    type MachineStateHandler
} from '@tabletop/common'
import { OPENING_AUCTION_ORDER } from '../components/railroads.js'
import type { ActionType } from '../definition/actions.js'
import type { MachineState } from '../definition/states.js'
import type { HydratedTexasPacificGameState } from '../model/gameState.js'
import { holdsShare } from '../model/network.js'

export class ChoosingDecisionStateHandler implements MachineStateHandler<
    HydratedAction,
    HydratedTexasPacificGameState
> {
    isValidAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedTexasPacificGameState>
    ): _action is HydratedAction {
        return false
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedTexasPacificGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedTexasPacificGameState>) {
        const state = context.gameState
        if (!state.turnManager.currentTurn()) {
            this.startTurn(state)
        }
        state.activePlayerIds = [state.turnPlayerId()]
    }

    onAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedTexasPacificGameState>
    ): MachineState {
        throw Error('Invalid action type')
    }

    // Initial auctions: the GH&H's recipient takes the first turn, which starts round 1; then
    // play goes clockwise (rulings: turn order).
    private startTurn(state: HydratedTexasPacificGameState) {
        if (state.turnManager.series.length > 0) {
            state.turnManager.startNextTurn(state.actionCount)
            return
        }
        const [firstRailroadId] = OPENING_AUCTION_ORDER
        assertExists(firstRailroadId, 'The initial auctions sell some railroad')
        const firstSold = state.railroad(firstRailroadId)
        const [recipientId, ...others] = state.seatOrder.filter((playerId) =>
            holdsShare(firstSold, playerId)
        )
        assertExists(recipientId, 'The initial auctions sell the GH&H’s certificate first')
        assert(others.length === 0, 'Only one player holds the GH&H after the initial auctions')
        state.turnManager.startTurn(recipientId, state.actionCount)
        state.rounds.startRound(state.actionCount)
    }
}
