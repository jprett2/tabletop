import { assert, assertExists } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { SP_MAP } from '../maps/map.js'
import type { RailroadId } from '../maps/types.js'
import { HydratedSpGameState, type SpGameState } from '../model/gameState.js'
import type { Move, Table } from './table.js'

// The plainest move for whoever acts: skip Offer Stock, finish Build/Buy, skip Pay Dividends,
// pass a Bull Market offer.
export function plainMove(state: SpGameState): { playerId: string; move: Move } {
    const [playerId] = state.activePlayerIds
    assertExists(playerId, `Nobody acts in ${state.machineState}`)
    const railroadId = state.operation?.railroadId
    switch (state.machineState) {
        case MachineState.OfferingStock:
        case MachineState.PayingDividends:
            assertExists(railroadId, 'A railroad is operating')
            assert(state.auction === undefined, 'No share is being auctioned')
            return { playerId, move: { type: ActionType.SkipStep, railroadId } }
        case MachineState.BuildingTrack:
            assertExists(railroadId, 'A railroad is operating')
            return { playerId, move: { type: ActionType.FinishTrack, railroadId } }
        case MachineState.BullMarketOffer:
            return { playerId, move: { type: ActionType.PassOffer } }
        default:
            throw new Error(`No plain move in ${state.machineState}`)
    }
}

// Plays plain moves until the position is reached.
export function playPlainly(table: Table, until: (state: SpGameState) => boolean) {
    for (let step = 0; !until(table.state); step++) {
        assert(step < 200, 'The table never reached the position')
        const { playerId, move } = plainMove(table.state)
        table.play(playerId, move)
    }
}

export function isOver(state: SpGameState): boolean {
    return state.machineState === MachineState.EndOfGame
}

// Plays the rest of the round plainly, through the Bull Market and the end check.
export function finishRound(table: Table) {
    const round = table.state.roundManager.series.length
    playPlainly(table, (state) => isOver(state) || state.roundManager.series.length > round)
}

export function isOperating(railroadId: RailroadId, machineState: MachineState) {
    return (state: SpGameState) =>
        state.operation?.railroadId === railroadId && state.machineState === machineState
}

// Gives a railroad connected links out from what it reaches until all fifteen of its cubes are
// on the board.
export function placeEveryCube(state: SpGameState, railroadId: RailroadId) {
    for (;;) {
        const hydrated = new HydratedSpGameState(state)
        if (hydrated.cubesLeft(railroadId) === 0) {
            return
        }
        const reach = hydrated.reach(railroadId)
        const next = SP_MAP.links.find(
            (candidate) =>
                hydrated.linkOwner(candidate.id) === undefined &&
                candidate.ends.some((cityId) => reach.has(cityId))
        )
        assertExists(next, `The ${railroadId} has nowhere left to build`)
        state.links.push({ linkId: next.id, railroadId })
    }
}
