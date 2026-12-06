import type { Point } from '@tabletop/common'
import { MAP_HEXES, mapHex, type HexId, type MapHex } from '@tabletop/texas-pacific'

// Map units: a flat-top hex's radius, centre to corner, and the board's margin round its hexes.
export const HEX_RADIUS = 40
const MARGIN = 20
const ROW_HEIGHT = Math.sqrt(3) * HEX_RADIUS

// The printed columns run west to east with odd columns half a hex lower.
export function hexCenter(hex: Pick<MapHex, 'col' | 'row'>): Point {
    return {
        x: MARGIN + HEX_RADIUS + 1.5 * HEX_RADIUS * hex.col,
        y: MARGIN + ROW_HEIGHT / 2 + ROW_HEIGHT * (hex.row + 0.5 * (hex.col % 2))
    }
}

export function centerOf(hexId: HexId): Point {
    return hexCenter(mapHex(hexId))
}

export function hexCorners(center: Point, radius = HEX_RADIUS): Point[] {
    return [0, 1, 2, 3, 4, 5].map((corner) => {
        const angle = (Math.PI / 3) * corner
        return { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) }
    })
}

export function hexPoints(center: Point, radius = HEX_RADIUS): string {
    return hexCorners(center, radius)
        .map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`)
        .join(' ')
}

// One closed subpath per hex, for a layer drawn as a single path.
export function hexPath(center: Point, radius = HEX_RADIUS): string {
    const [first, ...rest] = hexCorners(center, radius)
    return `M${first.x.toFixed(1)} ${first.y.toFixed(1)}${rest.map(({ x, y }) => `L${x.toFixed(1)} ${y.toFixed(1)}`).join('')}Z`
}

const CENTERS = MAP_HEXES.map(hexCenter)

export const BOARD_WIDTH = Math.max(...CENTERS.map((center) => center.x)) + HEX_RADIUS + MARGIN
export const BOARD_HEIGHT = Math.max(...CENTERS.map((center) => center.y)) + ROW_HEIGHT / 2 + MARGIN

// Text is placed on its alphabetic baseline, shifted to centre on a point in every browser.
export function centredBaseline(y: number, fontSize: number): number {
    return y + 0.35 * fontSize
}
