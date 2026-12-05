import type { Point } from '@tabletop/common'
import { hexCoordinates, type BoardMap, type HexId } from '@tabletop/gulf-mobile-ohio'

// The board is drawn from the map's own data: flat-topped hexes in staggered columns, axial q to
// the south-east and r to the south, in map units of a hex radius (centre to corner) of 32.
export const HEX_RADIUS = 32
export const HEX_HALF_HEIGHT = (Math.sqrt(3) / 2) * HEX_RADIUS
// A flat hex's width, corner to corner, and its height, flat side to flat side.
export const HEX_WIDTH = 2 * HEX_RADIUS
export const HEX_HEIGHT = 2 * HEX_HALF_HEIGHT

// Room round the hexes for the pills on the top row's cities.
const PADDING = 14

export type BoardRect = { x: number; y: number; width: number; height: number }

function rawCenter(hexId: HexId): Point {
    const { q, r } = hexCoordinates(hexId)
    return { x: 1.5 * HEX_RADIUS * q, y: HEX_HEIGHT * (r + q / 2) }
}

// Where each hex of one map sits on the drawn board, and the board's size. Any map, the expansion
// maps included, is laid out from its hexes alone.
export class BoardGeometry {
    readonly width: number
    readonly height: number
    readonly hexIds: readonly HexId[]
    private readonly minX: number
    private readonly minY: number

    constructor(hexIds: readonly HexId[]) {
        this.hexIds = hexIds
        const raw = hexIds.map(rawCenter)
        const xs = raw.map((point) => point.x)
        const ys = raw.map((point) => point.y)
        this.minX = raw.length ? Math.min(...xs) : 0
        this.minY = raw.length ? Math.min(...ys) : 0
        this.width = (raw.length ? Math.max(...xs) - this.minX : 0) + HEX_WIDTH + 2 * PADDING
        this.height = (raw.length ? Math.max(...ys) - this.minY : 0) + HEX_HEIGHT + 2 * PADDING
    }

    center(hexId: HexId): Point {
        const raw = rawCenter(hexId)
        return {
            x: raw.x - this.minX + HEX_RADIUS + PADDING,
            y: raw.y - this.minY + HEX_HALF_HEIGHT + PADDING
        }
    }

    box(hexId: HexId): BoardRect {
        const center = this.center(hexId)
        return {
            x: center.x - HEX_WIDTH / 2,
            y: center.y - HEX_HEIGHT / 2,
            width: HEX_WIDTH,
            height: HEX_HEIGHT
        }
    }

    // The whole board as a rect, in map units.
    get bounds(): BoardRect {
        return { x: 0, y: 0, width: this.width, height: this.height }
    }
}

const geometries = new WeakMap<BoardMap, BoardGeometry>()

// The geometry of a board, laid out once per board.
export function boardGeometry(board: BoardMap): BoardGeometry {
    let geometry = geometries.get(board)
    if (!geometry) {
        geometry = new BoardGeometry(board.hexes.map((hex) => hex.id))
        geometries.set(board, geometry)
    }
    return geometry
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

// A closed outline of a hex, for joining many into one path.
export function hexOutline(center: Point, radius = HEX_RADIUS): string {
    const [first, ...rest] = hexCorners(center, radius)
    return `M${first.x.toFixed(1)} ${first.y.toFixed(1)}${rest
        .map(({ x, y }) => `L${x.toFixed(1)} ${y.toFixed(1)}`)
        .join('')}Z`
}

// Whether a point, relative to a hex's centre, lies inside a flat-topped hex of the radius.
export function insideHex(point: Point, radius = HEX_RADIUS): boolean {
    const halfHeight = (Math.sqrt(3) / 2) * radius
    const x = Math.abs(point.x)
    const y = Math.abs(point.y)
    return y <= halfHeight + 1e-9 && x <= radius - y / Math.sqrt(3) + 1e-9
}
