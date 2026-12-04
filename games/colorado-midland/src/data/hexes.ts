import {
    addAxial,
    assertExists,
    FlatNeighborOffsets,
    HexOrientation,
    PointyNeighborOffsets,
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

const HEX_ID_PATTERN = /^hex\.(-?\d+)\.(-?\d+)$/

export function hexIdAt({ q, r }: AxialCoordinates): HexId {
    return `hex.${q}.${r}`
}

export function hexCoordinates(hexId: HexId): AxialCoordinates {
    const match = HEX_ID_PATTERN.exec(hexId)
    assertExists(match, `Malformed hex id ${hexId}`)
    return { q: Number(match[1]), r: Number(match[2]) }
}

// The ids of the six cells around a hex; some may be off the board.
export function neighbourCellIds(orientation: HexOrientation, hexId: HexId): HexId[] {
    const offsets =
        orientation === HexOrientation.Pointy ? PointyNeighborOffsets : FlatNeighborOffsets
    const cell = hexCoordinates(hexId)
    return Object.values(offsets).map((offset) => hexIdAt(addAxial(cell, offset)))
}

// Reading order: north to south, each line west to east. A pointy map's lines are its rows (r); a
// flat map's are half rows (2r + q), its columns zigzagging.
export function compareReadingOrder(orientation: HexOrientation, a: HexId, b: HexId): number {
    const first = hexCoordinates(a)
    const second = hexCoordinates(b)
    const line = (cell: AxialCoordinates) =>
        orientation === HexOrientation.Pointy ? cell.r : 2 * cell.r + cell.q
    return line(first) - line(second) || first.q - second.q
}
