import {
    MachineContext,
    assert,
    assertExists,
    type HydratedAction,
    type MachineStateHandler
} from '@tabletop/common'
import { OPENING_AUCTION_ORDER } from '../components/railroads.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { HydratedChooseRanch, isChooseRanch } from '../actions/chooseRanch.js'
import { HydratedChooseStock, isChooseStock } from '../actions/chooseStock.js'
import { HydratedChooseTrack, isChooseTrack } from '../actions/chooseTrack.js'
import type { HydratedTexasPacificGameState } from '../model/gameState.js'
import { holdsShare } from '../model/network.js'
import { afterDecision } from './flow.js'

type DecisionAction = HydratedChooseStock | HydratedChooseRanch | HydratedChooseTrack

export class ChoosingDecisionStateHandler implements MachineStateHandler<
    DecisionAction,
    HydratedTexasPacificGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedTexasPacificGameState>
    ): action is DecisionAction {
        return isChooseStock(action) || isChooseRanch(action) || isChooseTrack(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedTexasPacificGameState>
    ): ActionType[] {
        const state = context.gameState
        const available: [ActionType, boolean][] = [
            [ActionType.ChooseStock, HydratedChooseStock.canChooseStock(state, playerId)],
            [ActionType.ChooseRanch, HydratedChooseRanch.canChooseRanch(state, playerId)],
            [ActionType.ChooseTrack, HydratedChooseTrack.canChooseTrack(state, playerId)]
        ]
        return available.filter(([, allowed]) => allowed).map(([type]) => type)
    }

    enter(context: MachineContext<HydratedTexasPacificGameState>) {
        const state = context.gameState
        if (!state.turnManager.currentTurn()) {
            this.startTurn(state)
        }
        state.activePlayerIds = [state.turnPlayerId()]
    }

    // Stock opens its auction at once; Ranch resolves at once; Track opens building for its
    // railroad, if it names one.
    onAction(
        action: DecisionAction,
        context: MachineContext<HydratedTexasPacificGameState>
    ): MachineState {
        switch (true) {
            case isChooseStock(action):
                return MachineState.ShareBidding
            case isChooseRanch(action):
                return afterDecision(context.gameState)
            case isChooseTrack(action):
                return action.railroadId === undefined
                    ? afterDecision(context.gameState)
                    : MachineState.BuildingTrack
            default:
                throw Error('Invalid action type')
        }
    }

    // Initial auctions: the GH&H's recipient takes the first turn, which starts round 1; then
    // play goes clockwise, and the first turn after General Dividends starts the next round
    // (rulings: turn order).
    private startTurn(state: HydratedTexasPacificGameState) {
        if (state.turnManager.series.length > 0) {
            state.turnManager.startNextTurn(state.actionCount)
            if (state.rounds.currentRound === undefined) {
                state.rounds.startRound(state.actionCount)
            }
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
