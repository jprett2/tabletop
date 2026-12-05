import { BALKAN_MAP } from '../data/balkanMap.js'
import type { HexId } from '../data/hexes.js'
import type { TrackCube } from '../model/gameState.js'

// Hexes of the provisional Balkan board that the action specs build on; they move with it.
export const BK = {
    trieste: 'hex.3-1',
    ljubljana: 'hex.3-3',
    plainLjubljanaZagreb: 'hex.3-5',
    zagreb: 'hex.3-7',
    plainEastOfZagreb: 'hex.3-9',
    rijeka: 'hex.4-2',
    mountainBesideRijeka: 'hex.4-4',
    selce: 'hex.5-3',
    plainBesideApproach: 'hex.12-38',
    approach: 'hex.12-40',
    otherApproach: 'hex.13-39',
    istanbul: 'hex.13-41'
} as const satisfies Record<string, HexId>

// The player's cubes in the board's first hexes in reading order, far from where the specs
// build, to use up their supply.
export function cubesInFirstHexes(playerId: string, count: number, firstOrder = 1): TrackCube[] {
    return BALKAN_MAP.hexes
        .slice(0, count)
        .map((hex, index) => ({ hexId: hex.id, playerId, order: firstOrder + index }))
}
