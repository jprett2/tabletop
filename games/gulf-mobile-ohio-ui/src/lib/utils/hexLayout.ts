import type { Point } from '@tabletop/common'
import { mapTextWidth } from '$lib/fonts/mapMetrics.js'
import { HEX_HALF_HEIGHT, HEX_RADIUS, insideHex } from './boardGeometry.js'

// Where things sit inside a hex, in map units from its centre (y down).

// A cube: its top left corner and its side.
export type CubeBox = { x: number; y: number; size: number }

// A cube's ink edge and corner rounding.
export const CUBE_EDGE = 1.3
export const CUBE_RX = 2

// A rural hex's faint square, and its one cube on it.
export const RURAL_SQUARE = 18
const RURAL_CUBE = 17

// A city's name at its foot, in the map's face, squeezed to the width when longer. `capHeight`
// is the share of the font size the letters rise above the baseline.
export const NAME = { y: 19, fontSize: 11.5, maxWidth: 44, capHeight: 0.74 }

// The pills of the railroads that start in a city and are not yet chartered, on its top edge.
export const PILL = {
    top: -HEX_HALF_HEIGHT - 6,
    height: 12,
    fontSize: 9.5,
    gap: 2,
    padding: 4
}

// The white "2" disc of the city scoring two victory points.
export const DISC = { x: -19, y: -6, r: 6.5, fontSize: 9.5 }

// The band a city's cubes sit in: under its pills and above its name.
export const CUBE_ZONE = { top: PILL.top + PILL.height + 2, bottom: 9 }

// How far a cube keeps inside the hex's edge.
const EDGE_INSET = 3

// The sides a city's cubes are drawn at, largest first: a city draws them as large as its count
// lets them.
const CITY_SIZES = [15, 13, 12, 11, 10, 9, 8, 7, 6, 5] as const

export function ruralCubeBox(): CubeBox {
    return { x: -RURAL_CUBE / 2, y: -RURAL_CUBE / 2, size: RURAL_CUBE }
}

function corners(box: CubeBox): Point[] {
    return [
        { x: box.x, y: box.y },
        { x: box.x + box.size, y: box.y },
        { x: box.x, y: box.y + box.size },
        { x: box.x + box.size, y: box.y + box.size }
    ]
}

function clearOfDisc(box: CubeBox): boolean {
    const left = DISC.x - DISC.r - 1
    const right = DISC.x + DISC.r + 1
    const top = DISC.y - DISC.r - 1
    const bottom = DISC.y + DISC.r + 1
    return box.x >= right || box.x + box.size <= left || box.y >= bottom || box.y + box.size <= top
}

function fits(box: CubeBox, twoVp: boolean): boolean {
    return (
        box.y >= CUBE_ZONE.top &&
        box.y + box.size <= CUBE_ZONE.bottom &&
        corners(box).every((corner) => insideHex(corner, HEX_RADIUS - EDGE_INSET)) &&
        (!twoVp || clearOfDisc(box))
    )
}

// A grid of `count` cubes, `columns` to a row, each row centred on `centreX`, the rows centred in
// the cube zone.
function grid(count: number, columns: number, size: number, centreX: number): CubeBox[] {
    const gap = Math.max(1.5, size * 0.15)
    const rows = Math.ceil(count / columns)
    const height = rows * size + (rows - 1) * gap
    const top = (CUBE_ZONE.top + CUBE_ZONE.bottom) / 2 - height / 2
    return Array.from({ length: count }, (_, index) => {
        const row = Math.floor(index / columns)
        const inRow = Math.min(columns, count - row * columns)
        const column = index % columns
        const width = inRow * size + (inRow - 1) * gap
        return {
            x: centreX - width / 2 + column * (size + gap),
            y: top + row * (size + gap),
            size
        }
    })
}

// A city's cubes, one per railroad there: rows clear of its name, its pills and its "2" disc, never
// overlapping, each as large as the count allows (one row before two). Beside the disc the rows move
// right, as far as they must.
export function cityCubeBoxes(count: number, { twoVp }: { twoVp: boolean }): CubeBox[] {
    if (count <= 0) return []
    for (const size of CITY_SIZES) {
        for (let columns = count; columns >= 1; columns--) {
            for (const centreX of twoVp ? [0, 3, 6, 9, 12] : [0]) {
                const boxes = grid(count, columns, size, centreX)
                if (boxes.every((box) => fits(box, twoVp))) {
                    return boxes
                }
            }
        }
    }
    const smallest = CITY_SIZES[CITY_SIZES.length - 1]
    return grid(count, Math.ceil(Math.sqrt(count)), smallest, twoVp ? 6 : 0)
}

// A city's name, squeezed to the width when longer than it.
export function nameFit(name: string): { fontSize: number; textLength: number | undefined } {
    const width = mapTextWidth(name, NAME.fontSize)
    return {
        fontSize: NAME.fontSize,
        textLength: width > NAME.maxWidth ? NAME.maxWidth : undefined
    }
}

export type PillBox = { text: string; x: number; width: number }

// The pills along a city's top edge, side by side and centred, in the order given.
export function pillBoxes(abbreviations: readonly string[]): PillBox[] {
    const widths = abbreviations.map((text) => mapTextWidth(text, PILL.fontSize) + 2 * PILL.padding)
    const total = widths.reduce((sum, width) => sum + width, 0) + PILL.gap * (widths.length - 1)
    let x = -total / 2
    return abbreviations.map((text, index) => {
        const pill = { text, x, width: widths[index] }
        x += widths[index] + PILL.gap
        return pill
    })
}

// A baseline that centres a figure of the font size on `centreY`.
export function centredBaseline(centreY: number, fontSize: number): number {
    return centreY + fontSize * 0.36
}
