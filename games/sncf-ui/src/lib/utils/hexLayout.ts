import { HexOrientation, type Point } from '@tabletop/common'
import { HEX_PITCH, HEX_RADIUS, type BoardRect } from './boardLayout.js'

// Where things sit inside a hex, in map units from its centre, for either orientation.

// A railroad cube: its box, an ink edge drawn on it, and a pale halo round the edge.
export type CubeBox = { x: number; y: number; size: number }
export const CUBE_EDGE = 1
export const CUBE_HALO = 1.2
export const CUBE_RX = 1.5

// The kinds of hex by what they print: a city its badge and name, Paris its name, the rest
// nothing.
export type HexFace = 'city' | 'plain' | 'paris'

// The most cubes each kind of hex holds: Paris none, a city one, a rural hex or a suburb two.
export const MOST_CUBES: Readonly<Record<HexFace, number>> = { paris: 0, city: 1, plain: 2 }

type CubeRow = { size: number; gap: number; centreX: number; centreY: number }

// One row of cubes, as big as fits: a city's one cube at its top right, beside its badge and above
// its name; one or two side by side in a plain hex.
const CUBE_ROWS: Readonly<Record<HexFace, readonly CubeRow[]>> = {
    city: [{ size: 12, gap: 0, centreX: 5, centreY: -8 }],
    plain: [
        { size: 16, gap: 0, centreX: 0, centreY: 0 },
        { size: 14, gap: 4, centreX: 0, centreY: 0 }
    ],
    paris: []
}

export function cubeBoxes(face: HexFace, count: number): CubeBox[] {
    const most = MOST_CUBES[face]
    if (count <= 0 || most === 0) {
        return []
    }
    const row = CUBE_ROWS[face][Math.min(count, most) - 1]
    const width = count * row.size + (count - 1) * row.gap
    return Array.from({ length: count }, (_, index) => ({
        x: row.centreX - width / 2 + index * (row.size + row.gap),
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

// A city's points badge, at its top left.
export const BADGE = { x: -12, y: -11.5, r: 6, fontSize: 8.5 }

// The square round the points badge.
export function badgeBox(): BoardRect {
    return { x: BADGE.x - BADGE.r, y: BADGE.y - BADGE.r, width: 2 * BADGE.r, height: 2 * BADGE.r }
}

// A city's name in one or two lines at the hex's foot, condensed, shrunk to fit.
export type NameLine = { text: string; x: number; y: number; fontSize: number; width: number }

// The rough advance of the condensed bold face, as a share of its size.
export const CHAR_WIDTH = 0.52
const NAME_SIZE = 10
const NAME_BASELINES = { one: [13], two: [10, 18] }

// How wide a hex is at a height from its centre.
export function hexWidthAt(orientation: HexOrientation, y: number): number {
    const height = Math.abs(y)
    if (orientation === HexOrientation.Flat) {
        return 2 * (HEX_RADIUS - height / Math.sqrt(3))
    }
    const half = HEX_RADIUS / 2
    return height <= half ? HEX_PITCH : HEX_PITCH * ((HEX_RADIUS - height) / half)
}

// A name splits at its space or hyphen into two lines when it is long, the hyphen kept on the
// first line.
function splitInTwo(name: string): string[] {
    const breaks = [...name.matchAll(/[ -]/g)].map((match) => match.index)
    let best: string[] = [name]
    let bestLongest = Infinity
    for (const at of breaks) {
        const keepsHyphen = name[at] === '-'
        const lines = [name.slice(0, keepsHyphen ? at + 1 : at), name.slice(at + 1)]
        const longest = Math.max(...lines.map((line) => line.length))
        if (longest < bestLongest) {
            best = lines
            bestLongest = longest
        }
    }
    return best
}

export function nameLines(orientation: HexOrientation, name: string): NameLine[] {
    const lines = name.length > 9 ? splitInTwo(name) : [name]
    const baselines = lines.length === 1 ? NAME_BASELINES.one : NAME_BASELINES.two
    return lines.map((text, index) => {
        const y = baselines[index]
        // The line's room: the hex's width at the foot of the line's box, less a margin each side.
        const room = hexWidthAt(orientation, y + 0.2 * NAME_SIZE) - 6
        const fontSize = Math.min(NAME_SIZE, room / (text.length * CHAR_WIDTH))
        return { text, x: 0, y, fontSize, width: text.length * CHAR_WIDTH * fontSize }
    })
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

// Whether a point lies inside a hex of the board's size, `margin` units in from its edge.
export function insideHex(orientation: HexOrientation, { x, y }: Point, margin = 0): boolean {
    const radius = HEX_RADIUS - margin
    const half = HEX_PITCH / 2 - margin
    if (orientation === HexOrientation.Flat) {
        return Math.abs(y) <= half && Math.abs(x) <= radius - Math.abs(y) / Math.sqrt(3)
    }
    return Math.abs(x) <= half && Math.abs(y) <= radius - Math.abs(x) / Math.sqrt(3)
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

// Text is placed on its alphabetic baseline, shifted to centre on a point in every browser.
export function centredBaseline(y: number, fontSize: number): number {
    return y + 0.35 * fontSize
}
