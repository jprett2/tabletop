import { assertExists } from '@tabletop/common'
import { MachineState, type HydratedTexasPacificGameState } from '@tabletop/texas-pacific'
import { RAILROAD_STYLE } from './railroadStyle.js'

// The line naming the player being waited on and their step.
export function waitingLine(
    state: HydratedTexasPacificGameState,
    nameOf: (playerId: string) => string
): string | undefined {
    switch (state.machineState) {
        case MachineState.ShareBidding: {
            const bidderId = state.bidding().currentBidderId
            assertExists(bidderId, 'An auction under way has a bidder to act')
            return `${nameOf(bidderId)} is bidding`
        }
        case MachineState.ChoosingDecision:
            return `${nameOf(state.turnPlayerId())} is choosing an action`
        case MachineState.BuildingTrack: {
            const decision = state.trackDecision
            assertExists(decision, 'A Track Decision is under way')
            const short = RAILROAD_STYLE[decision.railroadId].short
            return `${nameOf(state.turnPlayerId())} is building ${short} track`
        }
        case MachineState.ResolvingEvents:
        case MachineState.EndOfGame:
            return undefined
    }
}
