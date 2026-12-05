import type { Point } from '@tabletop/common'
import { coloradoBoard, hexCoordinates, type HexId } from '@tabletop/colorado-midland'

// The board is drawn from the map's own data: flat hexes, axial q to the south-east and r to the
// south, in map units of a hex radius (centre to corner) of 30.
export const HEX_RADIUS = 30
export const HEX_HALF_HEIGHT = (Math.sqrt(3) / 2) * HEX_RADIUS
// A flat hex's width, corner to corner, and its height, flat side to flat side.
export const HEX_WIDTH = 2 * HEX_RADIUS
export const HEX_HEIGHT = 2 * HEX_HALF_HEIGHT

const PADDING = 12

const board = coloradoBoard()

function rawCenter(hexId: HexId): Point {
    const { q, r } = hexCoordinates(hexId)
    return { x: 1.5 * HEX_RADIUS * q, y: HEX_HEIGHT * (r + q / 2) }
}

const RAW = board.hexes.map((hex) => rawCenter(hex.id))
const MIN_X = Math.min(...RAW.map((point) => point.x))
const MIN_Y = Math.min(...RAW.map((point) => point.y))

export const BOARD_WIDTH =
    Math.max(...RAW.map((point) => point.x)) - MIN_X + HEX_WIDTH + 2 * PADDING
export const BOARD_HEIGHT =
    Math.max(...RAW.map((point) => point.y)) - MIN_Y + HEX_HEIGHT + 2 * PADDING

export function hexCenter(hexId: HexId): Point {
    const raw = rawCenter(hexId)
    return {
        x: raw.x - MIN_X + HEX_RADIUS + PADDING,
        y: raw.y - MIN_Y + HEX_HALF_HEIGHT + PADDING
    }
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

export type Segment = { from: Point; to: Point }

// The side two neighbouring hexes share: centred between them, at right angles to the line
// joining their centres, one hex radius long.
export function sharedSide(a: HexId, b: HexId): Segment {
    const ca = hexCenter(a)
    const cb = hexCenter(b)
    const middle = { x: (ca.x + cb.x) / 2, y: (ca.y + cb.y) / 2 }
    const length = Math.hypot(cb.x - ca.x, cb.y - ca.y)
    const along = { x: -(cb.y - ca.y) / length, y: (cb.x - ca.x) / length }
    const half = HEX_RADIUS / 2
    return {
        from: { x: middle.x - along.x * half, y: middle.y - along.y * half },
        to: { x: middle.x + along.x * half, y: middle.y + along.y * half }
    }
}

export type BoardRect = { x: number; y: number; width: number; height: number }

export function hexBox(hexId: HexId): BoardRect {
    const center = hexCenter(hexId)
    return {
        x: center.x - HEX_WIDTH / 2,
        y: center.y - HEX_HEIGHT / 2,
        width: HEX_WIDTH,
        height: HEX_HEIGHT
    }
}
