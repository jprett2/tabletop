import { assertExists } from '@tabletop/common'
import type { RailroadId } from '../components/railroads.js'
import type { TexasPacificGameState } from './gameState.js'
import type { RailroadState } from './railroadState.js'

export type BoardState = Pick<TexasPacificGameState, 'railroads'>

export function findRailroad(board: BoardState, id: RailroadId): RailroadState {
    const railroad = board.railroads.find((candidate) => candidate.id === id)
    assertExists(railroad, `No railroad ${id} in the game`)
    return railroad
}

export function sharesHeld(railroad: RailroadState, playerId: string): number {
    return railroad.shares[playerId] ?? 0
}

export function holdsShare(railroad: RailroadState, playerId: string): boolean {
    return sharesHeld(railroad, playerId) > 0
}

export function addShare(railroad: RailroadState, playerId: string) {
    railroad.shares[playerId] = sharesHeld(railroad, playerId) + 1
}
