import { assert } from '@tabletop/common'
import { MachineState } from '../definition/states.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import type { SaleParty } from '../model/sale.js'
import { awaitedPresidentId } from '../model/trackSales.js'

// Only the President whose answer the pending sale awaits may answer it.
export function assertAwaitedPresident(state: HydratedSpGameState, playerId: string) {
    assert(state.machineState === MachineState.SaleNegotiation, 'No track sale is pending')
    assert(playerId === awaitedPresidentId(state), 'The sale awaits the other President’s answer')
}

export function isAwaitedPresident(
    state: HydratedSpGameState,
    playerId: string,
    party?: SaleParty
): boolean {
    return (
        state.sale !== undefined &&
        (party === undefined || state.sale.awaiting === party) &&
        awaitedPresidentId(state) === playerId
    )
}
