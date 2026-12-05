import type { HexId } from '@tabletop/gulf-mobile-ohio'
import { HEX_HEIGHT, HEX_WIDTH, type BoardGeometry, type BoardRect } from './boardGeometry.js'

// The zoom that follows the picks, after Colorado Midland's, laid out on the geometry of whichever
// map the game plays.

export type { BoardRect }
export type ViewSize = { width: number; height: number }
type BoardPoint = { x: number; y: number }

// How the map's wrapper shows the board: a strip kept clear at a desktop frame's top for the zoom
// controls, its largest zoom, the largest scale it rests at with the
// whole map fitted, and the floor a hex is drawn at on a phone. A view whose whole-map fit would
// draw hexes under the floor rests at a cover fit instead (a phone), and the map pans.
export const BOARD_VIEW = {
    insetTop: 44,
    maxScale: 3,
    maxFitScale: 1.2,
    minRestHexPx: 37
}

// The fit scale below which the wrapper rests a view at a cover fit.
export const COVER_BELOW_SCALE = BOARD_VIEW.minRestHexPx / HEX_WIDTH

// The zoom to a step's picks: a hex at most this wide on screen; on a phone at least this wide;
// and on a desktop frame no move unless it draws hexes this many times as wide as at rest.
export const PICK_ZOOM = { maxHexPx: 64, minHexPx: 37, minGain: 1.1 }

// The map steps whose picks the zoom follows: a build's hexes, and a charter's home cities.
export enum PickStep {
    Build = 'build',
    Home = 'home'
}

function containScale(rect: ViewSize, view: ViewSize): number {
    return Math.min(view.width / rect.width, view.height / rect.height)
}

// Whether the wrapper rests this view at a cover fit (a phone) rather than the whole map.
export function restsAtCover(geometry: BoardGeometry, view: ViewSize): boolean {
    return Math.min(containScale(geometry.bounds, view), BOARD_VIEW.maxFitScale) < COVER_BELOW_SCALE
}

// The scale the map rests this view at: the whole map fitted, or on a phone the cover fit or the
// resting floor, whichever is larger.
export function restingScale(geometry: BoardGeometry, view: ViewSize): number {
    const board = geometry.bounds
    const cap = Math.min(BOARD_VIEW.maxFitScale, BOARD_VIEW.maxScale)
    if (!restsAtCover(geometry, view)) {
        return Math.min(containScale(board, view), cap)
    }
    const cover = Math.max(view.width / board.width, view.height / board.height)
    return Math.min(Math.max(cover, BOARD_VIEW.minRestHexPx / HEX_WIDTH), cap)
}

// Where the table rests a phone: the board's centre at the resting scale, a focus the wrapper
// keeps through resizes. A desktop frame rests at the wrapper's own fit, so none.
export function restingFocus(geometry: BoardGeometry, view: ViewSize): FocusRequest | undefined {
    if (!restsAtCover(geometry, view)) {
        return undefined
    }
    return {
        rect: unitRectAt(centreOf(geometry.bounds)),
        maxScale: restingScale(geometry, view)
    }
}

// The part of the board a view at rest shows: the board centred, at the resting scale. Known
// from the view's size alone, so it holds before the wrapper has measured anything.
export function restingShown(geometry: BoardGeometry, view: ViewSize): BoardRect {
    const board = geometry.bounds
    const scale = restingScale(geometry, view)
    const width = view.width / scale
    const height = view.height / scale
    return { x: board.width / 2 - width / 2, y: board.height / 2 - height / 2, width, height }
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

function containsBox(outer: BoardRect, inner: BoardRect): boolean {
    return (
        inner.x >= outer.x &&
        inner.y >= outer.y &&
        inner.x + inner.width <= outer.x + outer.width &&
        inner.y + inner.height <= outer.y + outer.height
    )
}

function centreOf(rect: BoardRect): BoardPoint {
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
}

// A one-unit rect at a point: focused, it is shown at exactly the scale the focus may reach.
function unitRectAt(point: BoardPoint): BoardRect {
    return { x: point.x - 0.5, y: point.y - 0.5, width: 1, height: 1 }
}

// The box the zoom fits: the picks' box with one hex more on every side, kept inside the board.
export function zoomRect(geometry: BoardGeometry, picks: readonly HexId[]): BoardRect | undefined {
    if (picks.length === 0) {
        return undefined
    }
    const board = geometry.bounds
    const box = picks.map((hexId) => geometry.box(hexId)).reduce(unionBox)
    const x = Math.max(board.x, box.x - HEX_WIDTH)
    const y = Math.max(board.y, box.y - HEX_HEIGHT)
    return {
        x,
        y,
        width: Math.min(board.width, box.x + box.width + HEX_WIDTH) - x,
        height: Math.min(board.height, box.y + box.height + HEX_HEIGHT) - y
    }
}

// The box of the picks nearest a point that fit a view's size together: they join nearest first
// (map order breaks a tie), each only while their box still fits.
function nearestGroup(
    geometry: BoardGeometry,
    picks: readonly HexId[],
    point: BoardPoint,
    size: ViewSize
): BoardRect {
    const distance = (box: BoardRect) => {
        const centre = centreOf(box)
        return Math.hypot(centre.x - point.x, centre.y - point.y)
    }
    const [nearest, ...rest] = picks
        .map((hexId) => geometry.box(hexId))
        .toSorted((a, b) => distance(a) - distance(b))
    let group = nearest
    for (const box of rest) {
        const joined = unionBox(group, box)
        if (joined.width <= size.width && joined.height <= size.height) {
            group = joined
        }
    }
    return group
}

// What the wrapper's focusRect is given: a rect, and the largest scale it may show it at.
export type FocusRequest = { rect: BoardRect; maxScale: number }

// The focus on a step's picks, or none to stay put. `view` is the frame's size, `shown` the board
// it shows now.
//
// On a desktop frame: their zoom box fitted, at most 64 px a hex and never below the resting fit,
// and only where that draws hexes at least 1.1 times as wide. On a phone: their zoom box fitted
// with hexes at least 37 px (or the rest, if larger), at most 64 px; where it does not fit at that
// size, the nearest group of picks that does, centred, at that size.
export function pickFocus(
    geometry: BoardGeometry,
    picks: readonly HexId[],
    view: ViewSize,
    shown: BoardRect
): FocusRequest | undefined {
    const rect = zoomRect(geometry, picks)
    if (!rect) {
        return undefined
    }
    const rest = restingScale(geometry, view)
    const largest = PICK_ZOOM.maxHexPx / HEX_WIDTH
    if (!restsAtCover(geometry, view)) {
        const maxScale = Math.max(rest, largest)
        const scale = Math.min(containScale(rect, view), maxScale)
        return scale >= rest * PICK_ZOOM.minGain ? { rect, maxScale } : undefined
    }
    const floor = Math.max(rest, PICK_ZOOM.minHexPx / HEX_WIDTH)
    if (containScale(rect, view) >= floor) {
        return { rect, maxScale: Math.max(floor, largest) }
    }
    const size = { width: view.width / floor, height: view.height / floor }
    const group = nearestGroup(geometry, picks, centreOf(shown), size)
    return { rect: unitRectAt(centreOf(group)), maxScale: floor }
}

// Whether every pick lies whole inside the board a view shows.
export function picksInView(
    geometry: BoardGeometry,
    picks: readonly HexId[],
    shown: BoardRect
): boolean {
    return picks.every((hexId) => containsBox(shown, geometry.box(hexId)))
}

// How the view moves for the picks: fit them (first remembering the view, to return to when the
// step ends), fit them again only if one has left the view, or return to the remembered view.
export type PickMove =
    | { kind: 'fit'; picks: readonly HexId[]; remember: boolean }
    | { kind: 'keep-in-view'; picks: readonly HexId[] }
    | { kind: 'restore' }

// When the map zooms to a step's picks. A step's first picks are fitted; after a placement the next
// picks are fitted again only once one has left the view. A manual pan or zoom stops the following
// until the next step. When the step ends, the view returns to where it was before the first zoom.
// An empty set (a save in flight) moves nothing.
export class PickZoom {
    private step: PickStep | undefined
    private started = false
    private byHand = false
    private remembered = false
    private key = ''

    follow({
        step,
        picks
    }: {
        step: PickStep | undefined
        picks: readonly HexId[]
    }): PickMove | undefined {
        if (step !== this.step) {
            this.step = step
            this.started = false
            this.byHand = false
            this.key = ''
            if (step === undefined && this.remembered) {
                this.remembered = false
                return { kind: 'restore' }
            }
        }
        if (step === undefined || picks.length === 0) {
            return undefined
        }
        const key = picks.join(' ')
        if (!this.started) {
            this.started = true
            this.key = key
            const remember = !this.remembered
            this.remembered = true
            return { kind: 'fit', picks, remember }
        }
        if (key === this.key) {
            return undefined
        }
        this.key = key
        return this.byHand ? undefined : { kind: 'keep-in-view', picks }
    }

    // The player panned or zoomed: the view stays where they left it until the next step.
    moveByHand() {
        if (this.started) {
            this.byHand = true
        }
    }
}
