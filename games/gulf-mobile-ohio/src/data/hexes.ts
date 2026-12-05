import {
    addAxial,
    assertExists,
    FlatNeighborOffsets,
    type AxialCoordinates
} from '@tabletop/common'
import * as Type from 'typebox'

// `hex.<q>.<r>`: the hex's axial coordinates. The default lets `Value.Create` build an action schema
// that holds a hex.
export const HexId = Type.TemplateLiteral(
    [Type.Literal('hex.'), Type.Integer(), Type.Literal('.'), Type.Integer()],
    { default: 'hex.0.0' }
)
export type HexId = Type.Static<typeof HexId>

// A hex by its column and its row within the column, as the printed boards are read: flat-topped
// hexes in staggered columns, each odd column half a hex below its even neighbours.
export type ColumnCoordinates = {
    col: number
    row: number
}

const HEX_ID_PATTERN = /^hex\.(-?\d+)\.(-?\d+)$/

export function isHexId(value: string): value is HexId {
    return HEX_ID_PATTERN.test(value)
}

export function hexIdAt({ q, r }: AxialCoordinates): HexId {
    return `hex.${q}.${r}`
}

export function hexIdAtColumn({ col, row }: ColumnCoordinates): HexId {
    return hexIdAt({ q: col, r: row - (col - (col & 1)) / 2 })
}

export function hexCoordinates(hexId: HexId): AxialCoordinates {
    const match = HEX_ID_PATTERN.exec(hexId)
    assertExists(match, `Malformed hex id ${hexId}`)
    return { q: Number(match[1]), r: Number(match[2]) }
}

// The ids of the six cells around a hex; some may be off the board.
export function neighbourCellIds(hexId: HexId): HexId[] {
    const cell = hexCoordinates(hexId)
    return Object.values(FlatNeighborOffsets).map((offset) => hexIdAt(addAxial(cell, offset)))
}

// Reading order: north to south, each line west to east, a line being a half row (2r + q), so
// the staggered columns zigzag.
export function compareReadingOrder(a: HexId, b: HexId): number {
    const first = hexCoordinates(a)
    const second = hexCoordinates(b)
    const line = (cell: AxialCoordinates) => 2 * cell.r + cell.q
    return line(first) - line(second) || first.q - second.q
}
