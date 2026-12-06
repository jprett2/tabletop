import { assertExists } from '@tabletop/common'
import { HexKind, cityValue, isWestHex, mapHex, type HexId } from '../components/map.js'
import {
    buildableCubes,
    railroadDefinition,
    startCityRailroad,
    type RailroadId
} from '../components/railroads.js'
import type { TexasPacificGameState } from './gameState.js'
import type { RailroadState } from './railroadState.js'

export type BoardState = Pick<TexasPacificGameState, 'railroads'>

const RANCH_HEX_INCOME = 1

export function findRailroad(board: BoardState, id: RailroadId): RailroadState {
    const railroad = board.railroads.find((candidate) => candidate.id === id)
    assertExists(railroad, `No railroad ${id} in the game`)
    return railroad
}

// Setup and the T&P opening: a railroad is open once its first cube is on the map.
export function isOpen(board: BoardState, id: RailroadId): boolean {
    return findRailroad(board, id).track.length > 0
}

export function occupants(board: BoardState, hexId: HexId): RailroadId[] {
    return board.railroads
        .filter((railroad) => railroad.track.includes(hexId))
        .map((railroad) => railroad.id)
}

export function sharesSold(railroad: RailroadState): number {
    return Object.values(railroad.shares).reduce((sold, held) => sold + held, 0)
}

export function sharesLeft(railroad: RailroadState): number {
    return railroadDefinition(railroad.id).shares - sharesSold(railroad)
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

// Rulings, buildable track: the start cube is never built, and a railroad gone West has
// no cubes left.
export function cubesLeft(railroad: RailroadState): number {
    if (railroad.wentWest) {
        return 0
    }
    const built = Math.max(railroad.track.length - 1, 0)
    return buildableCubes(railroad.id) - built
}

// Track Decision (rulings: income from track): a city adds its printed value and a ranch hex
// 1, with or without its Ranch marker; a start city pays its railroad's start income; plain
// and gray hexes add nothing.
export function hexIncome(hexId: HexId): number {
    const hex = mapHex(hexId)
    switch (hex.kind) {
        case HexKind.Plain:
        case HexKind.West:
            return 0
        case HexKind.Ranch:
            return RANCH_HEX_INCOME
        case HexKind.City:
            return cityValue(hexId)
        case HexKind.StartCity: {
            const railroadId = startCityRailroad(hexId)
            assertExists(railroadId, `${hexId} is no railroad's start city`)
            const income = railroadDefinition(railroadId).startIncome
            assertExists(income, `${railroadId} has no start income`)
            return income
        }
    }
}

// Rulings, income from track: the sum of the hexes the railroad is in.
export function railroadIncome(board: BoardState, id: RailroadId): number {
    return findRailroad(board, id).track.reduce((sum, hexId) => sum + hexIncome(hexId), 0)
}

// Go West: a railroad holding Albuquerque, El Paso or a gray hex between them has reached the
// West.
export function holdsWestHex(board: BoardState, id: RailroadId): boolean {
    return findRailroad(board, id).track.some((hexId) => isWestHex(hexId))
}
