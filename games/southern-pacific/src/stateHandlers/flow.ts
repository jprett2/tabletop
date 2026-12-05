import { assertExists } from '@tabletop/common'
import { MachineState } from '../definition/states.js'
import type { RailroadId } from '../maps/types.js'
import { AuctionKind } from '../model/auction.js'
import { anyUnsoldShare, nextBullMarketOffererId } from '../model/bullMarketRules.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { RAILROAD_ORDER } from '../model/railroads.js'
import { openShareAuction } from '../model/shareAuctionRules.js'

// Turns change while an action is handled, so a new turn starts with the next action.
function startTurn(state: HydratedSpGameState, playerId: string) {
    state.turnManager.startTurn(playerId, state.actionCount + 1)
}

function endTurn(state: HydratedSpGameState) {
    state.turnManager.endTurn(state.actionCount)
}

// The player whose turn it is acts, outside an auction or a track sale's answer.
export function activateTurnPlayer(state: HydratedSpGameState) {
    state.activePlayerIds = [state.turnPlayerId()]
}

// The opener's turn ends with the auction. The new President builds the railroad's free first
// link in a turn of their own, unless every home link is taken.
export function afterInitialAuction(state: HydratedSpGameState): MachineState {
    endTurn(state)
    const railroadId = state.latestInitialAuctionRailroadId()
    if (state.homeLinks(railroadId).length === 0) {
        return openNextInitialAuction(state)
    }
    startTurn(state, state.presidentId(railroadId))
    return MachineState.FreeBuild
}

export function afterFreeBuild(state: HydratedSpGameState): MachineState {
    endTurn(state)
    return openNextInitialAuction(state)
}

// The President of the railroad just auctioned opens the next railroad's auction in their turn;
// after the last, the first round begins.
function openNextInitialAuction(state: HydratedSpGameState): MachineState {
    const railroadId = state.nextInitialAuctionRailroadId()
    if (railroadId === undefined) {
        return startRound(state)
    }
    const openerId = state.presidentId(state.latestInitialAuctionRailroadId())
    openShareAuction(state, { kind: AuctionKind.InitialAuction, railroadId, openerId })
    startTurn(state, openerId)
    return MachineState.InitialAuction
}

// A round starts with the next action, and the SP operates first.
export function startRound(state: HydratedSpGameState): MachineState {
    state.roundManager.startRound(state.actionCount + 1)
    return startOperation(state, RAILROAD_ORDER[0])
}

// Each operation is its President's turn.
function startOperation(state: HydratedSpGameState, railroadId: RailroadId): MachineState {
    state.operation = { railroadId, built: 0, bought: 0 }
    startTurn(state, state.presidentId(railroadId))
    return MachineState.OfferingStock
}

// A President who takes over during Offer Stock carries the operation on in their own turn.
export function followOperatingPresident(state: HydratedSpGameState) {
    const presidentId = state.operatingPresidentId()
    if (state.turnPlayerId() !== presidentId) {
        endTurn(state)
        startTurn(state, presidentId)
    }
}

// Each railroad operates once a round, in Railroad Order; the Bull Market follows the last.
export function endOperation(state: HydratedSpGameState): MachineState {
    endTurn(state)
    const next = RAILROAD_ORDER[RAILROAD_ORDER.indexOf(state.operatingRailroadId()) + 1]
    if (next === undefined) {
        state.operation = undefined
        return MachineState.BullMarketCard
    }
    return startOperation(state, next)
}

// The offers start with the card holder's turn, unless every share is already held.
export function afterBullMarketCard(state: HydratedSpGameState): MachineState {
    const holderId = state.bullMarketHolderId
    assertExists(holderId, 'The Bull Market card has just been awarded')
    if (!anyUnsoldShare(state)) {
        return MachineState.EndOfRound
    }
    startTurn(state, holderId)
    return MachineState.BullMarketOffer
}

// An offer turn ends once the player has passed or their share's auction is over; the next
// player clockwise offers, or the round ends.
export function endBullMarketTurn(state: HydratedSpGameState): MachineState {
    endTurn(state)
    const nextId = nextBullMarketOffererId(state)
    if (nextId === undefined) {
        return MachineState.EndOfRound
    }
    startTurn(state, nextId)
    return MachineState.BullMarketOffer
}
