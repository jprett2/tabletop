import { MachineState } from '../definition/states.js'
import type { RailroadId } from '../maps/types.js'
import { AuctionKind } from '../model/auction.js'
import { bullMarketOffererId } from '../model/bullMarketRules.js'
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
        return startRound(state)
    }
    openShareAuction(state, {
        kind: AuctionKind.InitialAuction,
        railroadId,
        openerId: state.presidentId(state.latestInitialAuctionRailroadId())
    })
    return MachineState.InitialAuction
}

// A round starts with the next action, and the SP operates first.
export function startRound(state: HydratedSpGameState): MachineState {
    state.roundManager.startRound(state.actionCount + 1)
    return startOperation(state, RAILROAD_ORDER[0])
}

export function startOperation(state: HydratedSpGameState, railroadId: RailroadId): MachineState {
    state.operation = { railroadId, built: 0, bought: 0 }
    return MachineState.OfferingStock
}

// The next Bull Market offer, or the end of the round once every player has offered or passed.
export function afterBullMarketTurn(state: HydratedSpGameState): MachineState {
    if (bullMarketOffererId(state) !== undefined) {
        return MachineState.BullMarketOffer
    }
    state.bullMarket = undefined
    return MachineState.EndOfRound
}

// Each railroad operates once a round, in Railroad Order; the Bull Market follows the last.
export function endOperation(state: HydratedSpGameState): MachineState {
    const next = RAILROAD_ORDER[RAILROAD_ORDER.indexOf(state.operatingRailroadId()) + 1]
    if (next === undefined) {
        state.operation = undefined
        return MachineState.BullMarketCard
    }
    return startOperation(state, next)
}
