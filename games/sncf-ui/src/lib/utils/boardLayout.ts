import { HexOrientation, type Point } from '@tabletop/common'
import { hexIdToAxial, type BoardMap, type HexId } from '@tabletop/sncf'

// The board is drawn from the map the state names, flat or pointy as its data says, in map units of
// a hex radius (centre to corner) of 30. Nothing here knows one map from another, so a transcribed
// board draws with no change.
export const HEX_RADIUS = 30

// The distance between two neighbouring hexes' centres, side to side across a hex: what "a hex is
// n px" measures, the same for either orientation.
export const HEX_PITCH = Math.sqrt(3) * HEX_RADIUS

const PADDING = 12

export type BoardRect = { x: number; y: number; width: number; height: number }
export type Segment = { from: Point; to: Point }

export class BoardLayout {
    readonly width: number
    readonly height: number
    readonly orientation: HexOrientation
    // A hex's box, corner to corner across one way and side to side the other.
    readonly hexWidth: number
    readonly hexHeight: number
    private readonly offset: Point
    private readonly corners: readonly Point[]

    constructor(private readonly board: BoardMap) {
        this.orientation = board.orientation
        const flat = this.orientation === HexOrientation.Flat
        this.hexWidth = flat ? 2 * HEX_RADIUS : HEX_PITCH
        this.hexHeight = flat ? HEX_PITCH : 2 * HEX_RADIUS
        const firstAngle = flat ? 0 : Math.PI / 6
        this.corners = [0, 1, 2, 3, 4, 5].map((corner) => {
            const angle = firstAngle + (Math.PI / 3) * corner
            return { x: Math.cos(angle), y: Math.sin(angle) }
        })
        const raw = board.hexes.map((hex) => this.rawCenter(hex.id))
        const xs = raw.map((point) => point.x)
        const ys = raw.map((point) => point.y)
        const minX = xs.length ? Math.min(...xs) : 0
        const minY = ys.length ? Math.min(...ys) : 0
        const spanX = xs.length ? Math.max(...xs) - minX : 0
        const spanY = ys.length ? Math.max(...ys) - minY : 0
        this.offset = {
            x: -minX + this.hexWidth / 2 + PADDING,
            y: -minY + this.hexHeight / 2 + PADDING
        }
        this.width = spanX + this.hexWidth + 2 * PADDING
        this.height = spanY + this.hexHeight + 2 * PADDING
    }

    get bounds(): BoardRect {
        return { x: 0, y: 0, width: this.width, height: this.height }
    }

    hexIds(): HexId[] {
        return this.board.hexes.map((hex) => hex.id)
    }

    private rawCenter(hexId: HexId): Point {
        const { q, r } = hexIdToAxial(this.orientation, hexId)
        return this.orientation === HexOrientation.Flat
            ? { x: 1.5 * HEX_RADIUS * q, y: HEX_PITCH * (r + q / 2) }
            : { x: HEX_PITCH * (q + r / 2), y: 1.5 * HEX_RADIUS * r }
    }

    center(hexId: HexId): Point {
        const raw = this.rawCenter(hexId)
        return { x: raw.x + this.offset.x, y: raw.y + this.offset.y }
    }

    cornersAt(center: Point, radius = HEX_RADIUS): Point[] {
        return this.corners.map((unit) => ({
            x: center.x + radius * unit.x,
            y: center.y + radius * unit.y
        }))
    }

    points(center: Point, radius = HEX_RADIUS): string {
        return this.cornersAt(center, radius)
            .map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`)
            .join(' ')
    }

    // A closed outline of a hex, for joining many into one path.
    outline(center: Point, radius = HEX_RADIUS): string {
        const [first, ...rest] = this.cornersAt(center, radius)
        return `M${first.x.toFixed(1)} ${first.y.toFixed(1)}${rest
            .map(({ x, y }) => `L${x.toFixed(1)} ${y.toFixed(1)}`)
            .join('')}Z`
    }

    // The side two neighbouring hexes share: centred between them, at right angles to the line
    // joining their centres, one hex radius long.
    sharedSide(a: HexId, b: HexId): Segment {
        const ca = this.center(a)
        const cb = this.center(b)
        const middle = { x: (ca.x + cb.x) / 2, y: (ca.y + cb.y) / 2 }
        const length = Math.hypot(cb.x - ca.x, cb.y - ca.y)
        const along = { x: -(cb.y - ca.y) / length, y: (cb.x - ca.x) / length }
        const half = HEX_RADIUS / 2
        return {
            from: { x: middle.x - along.x * half, y: middle.y - along.y * half },
            to: { x: middle.x + along.x * half, y: middle.y + along.y * half }
        }
    }

    hexBox(hexId: HexId): BoardRect {
        const center = this.center(hexId)
        return {
            x: center.x - this.hexWidth / 2,
            y: center.y - this.hexHeight / 2,
            width: this.hexWidth,
            height: this.hexHeight
        }
    }
}

const layouts = new WeakMap<BoardMap, BoardLayout>()

// The layout of a map, made once.
export function layoutOf(board: BoardMap): BoardLayout {
    let layout = layouts.get(board)
    if (!layout) {
        layout = new BoardLayout(board)
        layouts.set(board, layout)
    }
    return layout
}
