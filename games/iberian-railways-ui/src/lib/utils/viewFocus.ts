import type { Point } from '@tabletop/common'
import type { HexId } from '@tabletop/iberian-railways'
import { BOARD, HEX_WIDTH, hexBox, type BoardRect } from './boardGeometry.js'

export type ViewSize = { width: number; height: number }

// How the map's wrapper shows the board: its largest zoom, the narrowest hex the view rests at,
// and the widest hex a zoom to the picks reaches. A frame whose whole-board fit draws hexes
// narrower than the floor (a phone) rests at the board's full height or the floor, whichever is
// larger, and pans. The floor is 37 px; resting half a pixel above it keeps every hex at 37 px or
// more once the wrapper has rounded its scale.
export const BOARD_VIEW = { maxScale: 3, minRestHexPx: 37.5, maxPickHexPx: 64 }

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

// What the wrapper's focusRect is given: the rect to show, and the largest scale to show it at.
export type FocusRequest = { rect: BoardRect; maxScale: number }

const PICK_CAP_SCALE = BOARD_VIEW.maxPickHexPx / HEX_WIDTH

function grown(rect: BoardRect, by: number): BoardRect {
    return {
        x: rect.x - by,
        y: rect.y - by,
        width: rect.width + 2 * by,
        height: rect.height + 2 * by
    }
}

// Where the view rests. With picks (or staged hexes) it zooms to their box plus a hex, at no more
// than 64 px a hex; when they span more than the frame shows at the floor it zooms out just
// enough to show them all. Without picks a whole-board view rests at the wrapper's own fit, so
// none; so does a floor view on the first turn, with no track yet, and at the end (the
// overview). Otherwise a floor view fills the frame's height round the player's own track, at
// no less than the floor.
export function restingFocus(
    view: ViewSize,
    {
        picks,
        railways,
        overview
    }: { picks: readonly HexId[]; railways: readonly HexId[]; overview: boolean }
): FocusRequest | undefined {
    const pickBox = boxOf(picks)
    if (pickBox) {
        return { rect: grown(pickBox, HEX_WIDTH), maxScale: PICK_CAP_SCALE }
    }
    if (!restsAtFloor(view) || overview || railways.length === 0) {
        return undefined
    }
    const scale = floorScale(view)
    const home = centreOf(boxOf(railways) ?? BOARD)
    return { rect: { x: home.x - 0.5, y: home.y - 0.5, width: 1, height: 1 }, maxScale: scale }
}

// When the view moves by itself: to its rest when a turn opens and whenever the picks change, so
// it follows a build as it is staged. A pan or zoom by hand stops it until the next turn.
export class FloorFollow {
    private turn: string | undefined
    private picks = ''
    private byHand = false

    follow({ turn, picks }: { turn: string; picks: readonly HexId[] }): 'rest' | undefined {
        const key = picks.join(' ')
        if (turn !== this.turn) {
            this.turn = turn
            this.picks = key
            this.byHand = false
            return 'rest'
        }
        const before = this.picks
        this.picks = key
        return key === before || this.byHand ? undefined : 'rest'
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
