import { assertExists } from '@tabletop/common'
import type { BoardMap } from '../data/boardMap.js'
import type { HexId } from '../data/hexes.js'
import { RULE_TABLES } from '../data/ruleTables.js'
import type { TrackCube } from '../model/gameState.js'
import { cubesIn } from './railways.js'

// A cube's own surcharges: its hex's terrain, and the occupied surcharge once if the hex already
// holds any cube.
export function cubeSurcharge(map: BoardMap, track: readonly TrackCube[], hexId: HexId): number {
    const rule = map.rule(hexId)
    const occupied = cubesIn(track, hexId).length > 0
    return rule.terrainSurcharge + (occupied ? rule.occupiedSurcharge : 0)
}

// The table price for the build's cube count plus every cube's surcharges. A free cube (an
// Istanbul Approach's) leaves both the count and the surcharges.
export function buildPrice(
    map: BoardMap,
    track: readonly TrackCube[],
    hexIds: readonly HexId[]
): number {
    const priced = hexIds.filter((hexId) => !map.rule(hexId).freeCube)
    if (priced.length === 0) {
        return 0
    }
    const tablePrice = RULE_TABLES.buildPrices.at(priced.length - 1)
    assertExists(tablePrice, `No build price for ${priced.length} cubes`)
    const surcharges = priced.map((hexId) => cubeSurcharge(map, track, hexId))
    return surcharges.reduce((price, surcharge) => price + surcharge, tablePrice)
}

// The fewest loans whose money, with the cash in hand, covers the payment.
export function loansNeeded(cash: number, payment: number): number {
    return Math.max(0, Math.ceil((payment - cash) / RULE_TABLES.loanAmount))
}
