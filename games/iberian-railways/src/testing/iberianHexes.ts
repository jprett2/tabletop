import { IBERIAN_MAP } from '../data/iberianMap.js'
import type { HexId } from '../data/hexes.js'
import type { TrackCube } from '../model/gameState.js'

// Hexes of the provisional Iberian board that the action specs build on; they move with it.
export const BK = {
    leiria: 'hex.10-4',
    lisbon: 'hex.11-3',
    riverBetweenLisbonEvora: 'hex.11-5',
    plainLisbonEvora: 'hex.12-4',
    evora: 'hex.12-6',
    plainEastOfEvora: 'hex.11-7',
    toledo: 'hex.10-16',
    plainBesideToledo: 'hex.10-18',
    outerMadridBesideToledo: 'hex.9-17',
    outerMadridSouthEast: 'hex.9-19',
    outerMadridNorthWest: 'hex.7-17',
    innerMadrid: 'hex.8-18',
    valladolid: 'hex.5-15',
    ciudadReal: 'hex.11-17',
    cordoba: 'hex.13-15'
} as const satisfies Record<string, HexId>

// The player's cubes in the board's first hexes in reading order, far from where the specs
// build, to use up their supply.
export function cubesInFirstHexes(playerId: string, count: number, firstOrder = 1): TrackCube[] {
    return IBERIAN_MAP.hexes
        .slice(0, count)
        .map((hex, index) => ({ hexId: hex.id, playerId, order: firstOrder + index }))
}
