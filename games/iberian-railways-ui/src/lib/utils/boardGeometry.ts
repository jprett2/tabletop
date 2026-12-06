import type { Point } from '@tabletop/common'
import { IBERIAN_MAP, hexCoordinates, type HexId } from '@tabletop/iberian-railways'

// Pointy-top hexes in printed rows, in map units of a hex radius (centre to corner) of 30. A
// doubled column is half a hex wide, so a hex's centre sits at half its doubled column plus one,
// counted from the first row and column the map uses.
export const HEX_RADIUS = 30
export const HEX_WIDTH = Math.sqrt(3) * HEX_RADIUS
export const HEX_HEIGHT = 2 * HEX_RADIUS

const PADDING = 4

const FIRST_ROW = Math.min(...IBERIAN_MAP.hexes.map((hex) => hexCoordinates(hex.id).row))
const FIRST_COLUMN = Math.min(...IBERIAN_MAP.hexes.map((hex) => hexCoordinates(hex.id).dcol))

function rawCenter(hexId: HexId): Point {
    const { row, dcol } = hexCoordinates(hexId)
    return {
        x: (HEX_WIDTH * (dcol - FIRST_COLUMN + 1)) / 2,
        y: HEX_RADIUS * (1 + 1.5 * (row - FIRST_ROW))
    }
}

const RAW = IBERIAN_MAP.hexes.map((hex) => rawCenter(hex.id))

export const BOARD_WIDTH = Math.max(...RAW.map((point) => point.x)) + HEX_WIDTH / 2 + 2 * PADDING
export const BOARD_HEIGHT = Math.max(...RAW.map((point) => point.y)) + HEX_RADIUS + 2 * PADDING

export type BoardRect = { x: number; y: number; width: number; height: number }

export const BOARD: BoardRect = { x: 0, y: 0, width: BOARD_WIDTH, height: BOARD_HEIGHT }

// The board's own map units for a point given in the unpadded grid the coast data shares.
export function fromGrid(point: Point): Point {
    return { x: point.x + PADDING, y: point.y + PADDING }
}

export function hexCenter(hexId: HexId): Point {
    return fromGrid(rawCenter(hexId))
}

export function hexCorners(center: Point, radius = HEX_RADIUS): Point[] {
    return [0, 1, 2, 3, 4, 5].map((corner) => {
        const angle = (Math.PI / 3) * corner - Math.PI / 2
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

export function hexBox(hexId: HexId): BoardRect {
    const center = hexCenter(hexId)
    return {
        x: center.x - HEX_WIDTH / 2,
        y: center.y - HEX_RADIUS,
        width: HEX_WIDTH,
        height: HEX_HEIGHT
    }
}

// Half the hex's width at a height above or below its centre: the full half-width along its
// straight sides, narrowing to the top and bottom corners.
export function hexHalfWidthAt(dy: number): number {
    const away = Math.abs(dy)
    if (away <= HEX_RADIUS / 2) {
        return HEX_WIDTH / 2
    }
    return Math.max(0, ((HEX_WIDTH / 2) * (HEX_RADIUS - away)) / (HEX_RADIUS / 2))
}

export function overlaps(a: BoardRect, b: BoardRect): boolean {
    return (
        a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
    )
}
