import { assert } from '@tabletop/common'
import type { RailroadId } from '../maps/types.js'
import type { HydratedSpGameState } from '../model/gameState.js'

// An operating step is taken for the operating railroad by its current President.
export function assertOperatingPresident(
    state: HydratedSpGameState,
    playerId: string,
    railroadId: RailroadId
) {
    assert(railroadId === state.operatingRailroadId(), `The ${railroadId} is not operating`)
    assert(
        playerId === state.operatingPresidentId(),
        'Only the operating railroad’s President takes its steps'
    )
}

export function isOperatingPresident(state: HydratedSpGameState, playerId: string): boolean {
    return state.operation !== undefined && state.operatingPresidentId() === playerId
}
