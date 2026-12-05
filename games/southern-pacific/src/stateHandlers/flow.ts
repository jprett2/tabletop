import { MachineState } from '../definition/states.js'
import type { RailroadId } from '../maps/types.js'
import { AuctionKind } from '../model/auction.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { RAILROAD_ORDER } from '../model/railroads.js'
import { openShareAuction } from '../model/shareAuctionRules.js'

// The new President builds the railroad's free first link, unless every home link is taken.
export function afterInitialAuction(state: HydratedSpGameState): MachineState {
    return state.homeLinks(state.latestInitialAuctionRailroadId()).length > 0
        ? MachineState.FreeBuild
        : openNextInitialAuction(state)
}

// The President of the railroad just auctioned opens the next railroad's auction; after the
// last, the first round begins.
export function openNextInitialAuction(state: HydratedSpGameState): MachineState {
    const railroadId = state.nextInitialAuctionRailroadId()
    if (railroadId === undefined) {
        state.roundManager.startRound(state.actionCount)
        return startOperation(state, RAILROAD_ORDER[0])
    }
    openShareAuction(state, {
        kind: AuctionKind.InitialAuction,
        railroadId,
        openerId: state.presidentId(state.latestInitialAuctionRailroadId())
    })
    return MachineState.InitialAuction
}

export function startOperation(state: HydratedSpGameState, railroadId: RailroadId): MachineState {
    state.operation = { railroadId, built: 0, bought: 0 }
    return MachineState.OfferingStock
}
