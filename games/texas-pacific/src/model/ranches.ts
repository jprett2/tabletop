import { HexKind, isMapHex, mapHex, type HexId } from '../components/map.js'
import { RANCH_MARKERS } from '../components/rules.js'
import type { TexasPacificGameState } from './gameState.js'
import { occupants } from './network.js'

export type RanchBoard = Pick<TexasPacificGameState, 'railroads' | 'ranchesOnMap'>

// Ranch (rulings: which ranches may be taken): a ranch hex still holding its marker where any
// railroad has a cube, one gone West included; the taker need hold none of its certificates.
export function ranchRefusal(board: RanchBoard, hexId: HexId): string | undefined {
    if (!isMapHex(hexId) || mapHex(hexId).kind !== HexKind.Ranch) {
        return 'That hex is no ranch'
    }
    if (!board.ranchesOnMap.includes(hexId)) {
        return 'That ranch’s marker is gone'
    }
    return occupants(board, hexId).length > 0 ? undefined : 'No railroad has reached that ranch'
}

export function takeableRanches(board: RanchBoard): HexId[] {
    return board.ranchesOnMap.filter((hexId) => ranchRefusal(board, hexId) === undefined)
}

export function ranchesTaken(board: Pick<TexasPacificGameState, 'ranchesOnMap'>): number {
    return RANCH_MARKERS - board.ranchesOnMap.length
}
