import type { Point } from '@tabletop/common'
import { mapTextWidth } from '$lib/fonts/mapMetrics.js'
import { HEX_HALF_HEIGHT, HEX_RADIUS, type BoardRect } from './boardGeometry.js'

// Where things sit inside a hex, in map units from its centre.

// A railroad cube: its box, an ink edge drawn on it, and a pale halo round the edge.
export type CubeBox = { x: number; y: number; size: number }
export const CUBE_EDGE = 1
export const CUBE_HALO = 1.2
export const CUBE_RX = 1.5

// The kinds of hex by what they print: a city or district prints its name (and a district its
// value), a pass a peak, the rest nothing.
export type HexFace = 'named' | 'plain' | 'pass'

// The most cubes each kind of hex holds.
export const MOST_CUBES: Readonly<Record<HexFace, number>> = { named: 3, plain: 2, pass: 1 }

type CubeRow = { size: number; gap: number; centreY: number }

// One row of cubes, as big as fits each kind of hex: three in a named hex above its name, one or
// two in a plain hex, one above a pass's peak.
const CUBE_ROWS: Readonly<Record<HexFace, readonly CubeRow[]>> = {
    named: [
        { size: 14, gap: 3.5, centreY: 0 },
        { size: 13, gap: 3.5, centreY: 0 },
        { size: 12, gap: 3.5, centreY: 0 }
    ],
    plain: [
        { size: 16, gap: 3.5, centreY: 0 },
        { size: 15, gap: 3.5, centreY: 0 }
    ],
    pass: [{ size: 14, gap: 3.5, centreY: -5 }]
}

export function cubeBoxes(face: HexFace, count: number): CubeBox[] {
    if (count <= 0) {
        return []
    }
    const row = CUBE_ROWS[face][Math.min(count, MOST_CUBES[face]) - 1]
    const width = count * row.size + (count - 1) * row.gap
    return Array.from({ length: count }, (_, index) => ({
        x: -width / 2 + index * (row.size + row.gap),
        y: row.centreY - row.size / 2,
        size: row.size
    }))
}

// The box a cube takes on the map, its halo included.
export function cubeFootprint(box: CubeBox): BoardRect {
    const reach = CUBE_EDGE / 2 + CUBE_HALO
    return {
        x: box.x - reach,
        y: box.y - reach,
        width: box.size + 2 * reach,
        height: box.size + 2 * reach
    }
}

// A district's value badge, top left, and the cost tag of a ring, top right.
export const BADGE = { x: -10, y: -16, r: 6, fontSize: 8 }
export const COST_TAG = { x: 10, y: -16, size: 12, fontSize: 9 }

// A city or district name in one or two lines at the hex's foot, condensed, shrunk to fit.
export type NameLine = { text: string; x: number; y: number; fontSize: number; width: number }

// A name's full size; a line wider than its room at this size is shrunk to fit, measured in the
// map face's own advances (mapMetrics.ts).
export const NAME_SIZE = 8.5
const NAME_BASELINES = { one: [18], two: [15, 22.5] }

// How wide a hex is at a height from its centre.
export function hexWidthAt(y: number): number {
    return 2 * (HEX_RADIUS - Math.abs(y) / Math.sqrt(3))
}

export function nameLines(name: string): NameLine[] {
    const words = name.split(' ')
    const lines = words.length > 1 && name.length > 9 ? splitInTwo(words) : [name]
    const baselines = lines.length === 1 ? NAME_BASELINES.one : NAME_BASELINES.two
    return lines.map((text, index) => {
        const y = baselines[index]
        // The line's room: the hex's width at its baseline, less a margin each side.
        const room = hexWidthAt(y) - 6
        const fontSize = Math.min(NAME_SIZE, room / mapTextWidth(text, 1))
        return { text, x: 0, y, fontSize, width: mapTextWidth(text, fontSize) }
    })
}

// The smallest size, in screen pixels, a hex's name is drawn at. A name whose smallest line would
// be drawn smaller is left out until the map is zoomed in far enough; the hex still shows its
// colour and value, and the Mine Track, Holdings and History name every district in full.
export const LEGIBLE_NAME_PX = 8

export function nameLegible(name: string, scale: number): boolean {
    return Math.min(...nameLines(name).map((line) => line.fontSize)) * scale >= LEGIBLE_NAME_PX
}

function splitInTwo(words: readonly string[]): string[] {
    let best: string[] = [words.join(' ')]
    let bestLongest = Infinity
    for (let at = 1; at < words.length; at++) {
        const lines = [words.slice(0, at).join(' '), words.slice(at).join(' ')]
        const longest = Math.max(...lines.map((line) => line.length))
        if (longest < bestLongest) {
            best = lines
            bestLongest = longest
        }
    }
    return best
}

// The box a name line takes, from its alphabetic baseline up to the face's cap height.
export function nameBox(line: NameLine): BoardRect {
    return {
        x: line.x - line.width / 2,
        y: line.y - 0.75 * line.fontSize,
        width: line.width,
        height: 0.95 * line.fontSize
    }
}

// Whether a point lies inside a flat hex of the board's size, `margin` units in from its edge.
export function insideHex({ x, y }: Point, margin = 0): boolean {
    const radius = HEX_RADIUS - margin
    const halfHeight = HEX_HALF_HEIGHT - margin
    return Math.abs(y) <= halfHeight && Math.abs(x) <= radius - Math.abs(y) / Math.sqrt(3)
}

export function rectCorners(rect: BoardRect): Point[] {
    return [
        { x: rect.x, y: rect.y },
        { x: rect.x + rect.width, y: rect.y },
        { x: rect.x, y: rect.y + rect.height },
        { x: rect.x + rect.width, y: rect.y + rect.height }
    ]
}

export function rectsOverlap(a: BoardRect, b: BoardRect): boolean {
    return (
        a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
    )
}

// The square round the value badge.
export function badgeBox(): BoardRect {
    return { x: BADGE.x - BADGE.r, y: BADGE.y - BADGE.r, width: 2 * BADGE.r, height: 2 * BADGE.r }
}

export function costTagBox(): BoardRect {
    const half = COST_TAG.size / 2
    return {
        x: COST_TAG.x - half,
        y: COST_TAG.y - half,
        width: COST_TAG.size,
        height: COST_TAG.size
    }
}

// Text is placed on its alphabetic baseline, shifted to centre on a point in every browser.
export function centredBaseline(y: number, fontSize: number): number {
    return y + 0.35 * fontSize
}
