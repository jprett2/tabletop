import type { Point } from '@tabletop/common'
import { DALLAS, HexKind, type MapHex } from '@tabletop/texas-pacific'

// Where each mark sits in a hex, in map units from its centre (a hex's radius is 40).

export type CubeBox = { x: number; y: number; size: number }

export const CUBE_RX = 2

// Up to three cubes in a row, four as two and two, five as three and two.
function cubeRow(count: number, y: number): CubeBox[] {
    const size = 15
    const gap = 2
    const width = count * size + (count - 1) * gap
    return Array.from({ length: count }, (_, index) => ({
        x: -width / 2 + index * (size + gap),
        y: y - size / 2,
        size
    }))
}

const FOUR: readonly Point[] = [
    { x: -14, y: -7 },
    { x: 1, y: -7 },
    { x: -14, y: 8 },
    { x: 1, y: 8 }
]

const FIVE: readonly Point[] = [
    { x: -20, y: -7 },
    { x: -6, y: -7 },
    { x: 8, y: -7 },
    { x: -13, y: 7 },
    { x: 1, y: 7 }
]

function cubeBlock(offsets: readonly Point[], size: number, y: number): CubeBox[] {
    return offsets.map((offset) => ({ x: offset.x, y: y + offset.y - size / 2, size }))
}

export type HexMarks = {
    // The middle of the cubes' row, and the cubes themselves.
    cubeY: number
    cubes: CubeBox[]
}

// The cubes sit under a city's coins, under a start city's names, and under a ranch's marker
// while it is on the map. `shift` moves one or two aside for a pick's cost tag; three or more
// keep the middle and the tag sits over them.
export function hexMarks(hex: MapHex, count: number, markerShown: boolean, shift = 0): HexMarks {
    const cubeY =
        hex.kind === HexKind.City
            ? hex.id === DALLAS
                ? 6
                : 4
            : hex.kind === HexKind.StartCity
              ? 13
              : hex.kind === HexKind.Ranch && markerShown
                ? 15
                : 2
    const boxes =
        count <= 3
            ? cubeRow(count, cubeY)
            : count === 4
              ? cubeBlock(FOUR, 13, cubeY)
              : cubeBlock(FIVE, 12, cubeY)
    const moved = count <= 2 ? shift : 0
    return { cubeY, cubes: boxes.map((box) => ({ ...box, x: box.x + moved })) }
}

// The coins: one per printed dollar, spaced 12 apart.
export const COIN_RADIUS = 5.2

export function coinCentres(hex: MapHex): Point[] {
    const count = hex.kind === HexKind.Ranch ? 1 : (hex.value ?? 0)
    const y = hex.kind === HexKind.Ranch ? -21 : hex.id === DALLAS ? -15 : -19
    return Array.from({ length: count }, (_, index) => ({ x: (index - (count - 1) / 2) * 12, y }))
}

// A ranch's marker: larger alone, smaller above a railroad's cubes.
export function ranchMarkerPlace(occupied: boolean): { y: number; radius: number } {
    return occupied ? { y: -5, radius: 9 } : { y: 3, radius: 11 }
}

// A pick's cost tag, at the hex's right.
export const COST_TAG = { x: 8, y: -9, width: 27, height: 18, rx: 5, fontSize: 13 }

// Room made for a cost tag: the hex's name and cubes move left by this much.
export const TAG_SHIFT = -9
