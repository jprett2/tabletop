import type { Point } from '@tabletop/common'
import type { HexId } from '@tabletop/balkan-railways'
import { BOARD, HEX_WIDTH, hexBox, type BoardRect } from './boardGeometry.js'

export type ViewSize = { width: number; height: number }

// How the map's wrapper shows the board: its largest zoom, and the narrowest hex the view rests
// at. A frame whose whole-board fit draws hexes narrower than that (a phone) rests at the board's
// full height or that width, whichever is larger, and pans. The floor is 37 px; resting half a
// pixel above it keeps every hex at 37 px or more once the wrapper has rounded its scale.
export const BOARD_VIEW = { maxScale: 3, minRestHexPx: 37.5 }

// The ground runs this far past what the frame can show at its smallest zoom.
const GROUND_SPARE = 8

function containScale(rect: ViewSize, view: ViewSize): number {
    return Math.min(view.width / rect.width, view.height / rect.height)
}

const FLOOR_SCALE = BOARD_VIEW.minRestHexPx / HEX_WIDTH

// Whether the view rests at the floor and pans, rather than showing the whole board.
export function restsAtFloor(view: ViewSize): boolean {
    return containScale(BOARD, view) < FLOOR_SCALE
}

// The scale a floor view rests at: the board's full height filling it, never under the floor.
export function floorScale(view: ViewSize): number {
    return Math.max(view.height / BOARD.height, FLOOR_SCALE)
}

function centreOf(rect: BoardRect): Point {
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
}

function unionBox(a: BoardRect, b: BoardRect): BoardRect {
    const x = Math.min(a.x, b.x)
    const y = Math.min(a.y, b.y)
    return {
        x,
        y,
        width: Math.max(a.x + a.width, b.x + b.width) - x,
        height: Math.max(a.y + a.height, b.y + b.height) - y
    }
}

function boxOf(hexIds: readonly HexId[]): BoardRect | undefined {
    return hexIds.length === 0 ? undefined : hexIds.map(hexBox).reduce(unionBox)
}

// The box of the picks nearest a point that fit a view's size together: they join nearest first
// (map order breaks a tie), each only while their box still fits.
function nearestGroup(picks: readonly HexId[], point: Point, size: ViewSize): BoardRect {
    const distance = (box: BoardRect) => {
        const centre = centreOf(box)
        return Math.hypot(centre.x - point.x, centre.y - point.y)
    }
    const [nearest, ...rest] = picks.map(hexBox).toSorted((a, b) => distance(a) - distance(b))
    let group = nearest
    for (const box of rest) {
        const joined = unionBox(group, box)
        if (joined.width <= size.width && joined.height <= size.height) {
            group = joined
        }
    }
    return group
}

// What the wrapper's focusRect is given: a one-unit rect at the point to centre, and the scale.
export type FocusRequest = { rect: BoardRect; maxScale: number }

// Where a floor view rests: centred on the picks nearest the player's railways (or the board's
// centre), or with no picks on the player's railways, at the floor scale. A whole-board view
// rests at the wrapper's own fit, so none.
export function restingFocus(
    view: ViewSize,
    { picks, railways }: { picks: readonly HexId[]; railways: readonly HexId[] }
): FocusRequest | undefined {
    if (!restsAtFloor(view)) {
        return undefined
    }
    const scale = floorScale(view)
    const home = centreOf(boxOf(railways) ?? BOARD)
    const size = { width: view.width / scale, height: view.height / scale }
    const point = picks.length > 0 ? centreOf(nearestGroup(picks, home, size)) : home
    return { rect: { x: point.x - 0.5, y: point.y - 0.5, width: 1, height: 1 }, maxScale: scale }
}

// Whether every hex lies whole inside the part of the board a view shows.
export function hexesInView(hexIds: readonly HexId[], shown: BoardRect): boolean {
    return hexIds.every((hexId) => {
        const box = hexBox(hexId)
        return (
            box.x >= shown.x &&
            box.y >= shown.y &&
            box.x + box.width <= shown.x + shown.width &&
            box.y + box.height <= shown.y + shown.height
        )
    })
}

// When a floor view moves by itself: to its rest when a turn opens, and again when the picks
// change and one has left the view. A pan or zoom by hand stops it until the next turn.
export class FloorFollow {
    private turn: string | undefined
    private picks = ''
    private byHand = false

    follow({
        turn,
        picks
    }: {
        turn: string
        picks: readonly HexId[]
    }): 'rest' | 'keep' | undefined {
        if (turn !== this.turn) {
            this.turn = turn
            this.picks = picks.join(' ')
            this.byHand = false
            return 'rest'
        }
        const key = picks.join(' ')
        if (key === this.picks || this.byHand) {
            this.picks = key
            return undefined
        }
        this.picks = key
        return 'keep'
    }

    moveByHand() {
        this.byHand = true
    }
}

// The part of the board's surface the frame can show at its smallest zoom, the whole board
// fitted, centred across and set at the frame's top (in full screen its middle): the ground is
// painted that far and no further.
export function groundReach(frame: ViewSize): BoardRect {
    const scale = containScale(BOARD, frame)
    if (!(scale > 0) || !Number.isFinite(scale)) {
        return BOARD
    }
    const shown = { width: frame.width / scale, height: frame.height / scale }
    const left = Math.min(0, BOARD.width / 2 - shown.width / 2)
    const right = Math.max(BOARD.width, BOARD.width / 2 + shown.width / 2)
    const top = Math.min(0, BOARD.height / 2 - shown.height / 2)
    const bottom = Math.max(shown.height, BOARD.height / 2 + shown.height / 2)
    return {
        x: left - GROUND_SPARE,
        y: top - GROUND_SPARE,
        width: right - left + 2 * GROUND_SPARE,
        height: bottom - top + 2 * GROUND_SPARE
    }
}
