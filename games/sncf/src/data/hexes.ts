import * as Type from 'typebox'
import {
    addAxial,
    assertExists,
    FlatNeighborOffsets,
    HexOrientation,
    PointyNeighborOffsets,
    type AxialCoordinates
} from '@tabletop/common'
import { MAP_KEYS, type MapKey } from './maps.js'

// `hex.<map key>.<a>-<b>`: (row, dcol) on a pointy map, (col, drow) on a flat one. The default
// lets `Value.Create` build an action schema that holds a hex; every action sets its own.
export const HexId = Type.TemplateLiteral(
    [
        Type.Literal('hex.'),
        Type.Enum(MAP_KEYS),
        Type.Literal('.'),
        Type.Number(),
        Type.Literal('-'),
        Type.Number()
    ],
    { default: 'hex.fr.0-0' }
)
export type HexId = Type.Static<typeof HexId>

// A pointy map's hexes in rows: dcol is the doubled column, so row and dcol share their parity.
export type DoubledCoordinates = {
    row: number
    dcol: number
}

// A flat map's hexes in columns: drow is the doubled row, so col and drow share their parity.
export type FlatDoubledCoordinates = {
    col: number
    drow: number
}

const HEX_ID_PATTERN = /^hex\.([a-z]+)\.(\d+)-(\d+)$/

function isMapKey(key: string): key is MapKey {
    return MAP_KEYS.some((candidate) => candidate === key)
}

// Whether a string is a hex id of either map, as a track key read back from state is.
export function isHexId(value: string): value is HexId {
    const match = HEX_ID_PATTERN.exec(value)
    return match !== null && isMapKey(match[1])
}

function hexIdParts(hexId: HexId): { mapKey: MapKey; a: number; b: number } {
    const match = HEX_ID_PATTERN.exec(hexId)
    assertExists(match, `Malformed hex id ${hexId}`)
    const [, mapKey, a, b] = match
    if (!isMapKey(mapKey)) {
        throw new Error(`Unknown map key in hex id ${hexId}`)
    }
    return { mapKey, a: Number(a), b: Number(b) }
}

export function mapKeyOfHex(hexId: HexId): MapKey {
    return hexIdParts(hexId).mapKey
}

export function pointyHexId(mapKey: MapKey, { row, dcol }: DoubledCoordinates): HexId {
    return `hex.${mapKey}.${row}-${dcol}`
}

export function flatHexId(mapKey: MapKey, { col, drow }: FlatDoubledCoordinates): HexId {
    return `hex.${mapKey}.${col}-${drow}`
}

function doubledToAxial({ row, dcol }: DoubledCoordinates): AxialCoordinates {
    return { q: (dcol - row) / 2, r: row }
}

function axialToDoubled({ q, r }: AxialCoordinates): DoubledCoordinates {
    return { row: r, dcol: 2 * q + r }
}

function flatToAxial({ col, drow }: FlatDoubledCoordinates): AxialCoordinates {
    return { q: col, r: (drow - col) / 2 }
}

function axialToFlat({ q, r }: AxialCoordinates): FlatDoubledCoordinates {
    return { col: q, drow: 2 * r + q }
}

// The cell a hex id names, in axial coordinates, on a map of either orientation.
export function hexIdToAxial(orientation: HexOrientation, hexId: HexId): AxialCoordinates {
    const { a, b } = hexIdParts(hexId)
    return orientation === HexOrientation.Pointy
        ? doubledToAxial({ row: a, dcol: b })
        : flatToAxial({ col: a, drow: b })
}

export function axialToHexId(
    orientation: HexOrientation,
    mapKey: MapKey,
    axial: AxialCoordinates
): HexId {
    return orientation === HexOrientation.Pointy
        ? pointyHexId(mapKey, axialToDoubled(axial))
        : flatHexId(mapKey, axialToFlat(axial))
}

// The ids of the six cells around a hex, in either orientation; some may be off the board.
export function neighbourCellIds(orientation: HexOrientation, hexId: HexId): HexId[] {
    const offsets =
        orientation === HexOrientation.Pointy ? PointyNeighborOffsets : FlatNeighborOffsets
    const cell = hexIdToAxial(orientation, hexId)
    const mapKey = mapKeyOfHex(hexId)
    return Object.values(offsets).map((offset) =>
        axialToHexId(orientation, mapKey, addAxial(cell, offset))
    )
}

// Reading order: a pointy map by row, then dcol; a flat map by drow, then col. Both run north to
// south, each line west to east.
export function compareReadingOrder(orientation: HexOrientation, a: HexId, b: HexId): number {
    const first = hexIdParts(a)
    const second = hexIdParts(b)
    return orientation === HexOrientation.Pointy
        ? first.a - second.a || first.b - second.b
        : first.b - second.b || first.a - second.a
}
