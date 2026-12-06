import { assertExists } from '@tabletop/common'
import type { BoardMap } from '../data/boardMap.js'
import type { HexId } from '../data/hexes.js'
import { RULE_TABLES } from '../data/ruleTables.js'
import type { TrackCube } from '../model/gameState.js'
import { cubesIn } from './railways.js'

// A cube's own surcharges: its hex's terrain (hills or river), and the occupied surcharge if the
// hex already holds a cube.
export function cubeSurcharge(map: BoardMap, track: readonly TrackCube[], hexId: HexId): number {
    const occupied = cubesIn(track, hexId).length > 0
    return map.rule(hexId).terrainSurcharge + (occupied ? RULE_TABLES.occupiedSurcharge : 0)
}

// The table price for the build's cube count plus every cube's surcharges.
export function buildPrice(
    map: BoardMap,
    track: readonly TrackCube[],
    hexIds: readonly HexId[]
): number {
    if (hexIds.length === 0) {
        return 0
    }
    const tablePrice = RULE_TABLES.buildPrices.at(hexIds.length - 1)
    assertExists(tablePrice, `No build price for ${hexIds.length} cubes`)
    const surcharges = hexIds.map((hexId) => cubeSurcharge(map, track, hexId))
    return surcharges.reduce((price, surcharge) => price + surcharge, tablePrice)
}
