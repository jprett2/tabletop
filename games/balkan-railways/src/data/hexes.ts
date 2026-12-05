import * as Type from 'typebox'
import {
    addAxial,
    assertExists,
    PointyNeighborOffsets,
    type AxialCoordinates
} from '@tabletop/common'

// `hex.<row>-<dcol>` on the pointy-top board. The default lets `Value.Create` build a schema that
// holds a hex; every action sets its own.
export const HexId = Type.TemplateLiteral(
    [Type.Literal('hex.'), Type.Number(), Type.Literal('-'), Type.Number()],
    { default: 'hex.0-0' }
)
export type HexId = Type.Static<typeof HexId>

// The board's hexes in printed rows: dcol is the doubled column, so row and dcol share their parity.
export type DoubledCoordinates = {
    row: number
    dcol: number
}

const HEX_ID_PATTERN = /^hex\.(\d+)-(\d+)$/

export function hexIdAt({ row, dcol }: DoubledCoordinates): HexId {
    return `hex.${row}-${dcol}`
}

export function hexCoordinates(hexId: HexId): DoubledCoordinates {
    const match = HEX_ID_PATTERN.exec(hexId)
    assertExists(match, `Malformed hex id ${hexId}`)
    return { row: Number(match[1]), dcol: Number(match[2]) }
}

export function doubledToAxial({ row, dcol }: DoubledCoordinates): AxialCoordinates {
    return { q: (dcol - row) / 2, r: row }
}

export function axialToDoubled({ q, r }: AxialCoordinates): DoubledCoordinates {
    return { row: r, dcol: 2 * q + r }
}

// The ids of the six cells around a hex: (r, d±2) and (r±1, d±1). Some may be off the board.
export function neighbourCellIds(hexId: HexId): HexId[] {
    const axial = doubledToAxial(hexCoordinates(hexId))
    return Object.values(PointyNeighborOffsets).map((offset) =>
        hexIdAt(axialToDoubled(addAxial(axial, offset)))
    )
}

// Reading order: by row, then dcol, north to south and each row west to east.
export function compareReadingOrder(a: HexId, b: HexId): number {
    const first = hexCoordinates(a)
    const second = hexCoordinates(b)
    return first.row - second.row || first.dcol - second.dcol
}

export function inReadingOrder(hexIds: Iterable<HexId>): HexId[] {
    return [...hexIds].sort(compareReadingOrder)
}
