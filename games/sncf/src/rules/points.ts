import type { BoardMap } from '../data/boardMap.js'
import { pointsOfColour } from '../data/cityPoints.js'
import type { HexId } from '../data/hexes.js'

// Build Railroad Track: a railroad entering a city gains the points of its colour on the board's
// map. A rural hex, a suburb and Paris give nothing (rules-interpretations: Capacity, Paris is
// closed).
export function pointsForEntering(board: BoardMap, hexId: HexId): number {
    const city = board.cityIn(hexId)
    return city === undefined ? 0 : pointsOfColour(board.id, city.colour)
}
