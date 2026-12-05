import type { PickStep } from '$lib/model/session.svelte.js'
import { BOARD, linkPickBox, type Rect } from './boardLayout.js'

export type ViewSize = { width: number; height: number }

// How the map's wrapper shows the board: no strip kept clear at the top (the zoom controls sit
// over the map), its largest zoom, the largest scale it rests at with the whole map fitted, and
// the fit below which it rests at a cover fit instead (a phone).
export const BOARD_VIEW = { insetTop: 0, maxScale: 3, maxFitScale: 1.5, coverBelowScale: 0.6 }

// The zoom to a step's rings: at most this scale on a desktop frame (a link box about 18 px) and
// on a phone (about 17 px, its hit area 39 px), with this much board round the rings; and on a
// desktop frame no move unless it draws the rings this many times as large as at rest.
export const PICK_ZOOM = { maxScale: 1.5, phoneMaxScale: 1.4, margin: 24, minGain: 1.1 }

function containScale(rect: ViewSize, view: ViewSize): number {
    return Math.min(view.width / rect.width, view.height / rect.height)
}

// Whether the wrapper rests this view at a cover fit (a phone) rather than the whole map.
export function restsAtCover(view: ViewSize): boolean {
    return Math.min(containScale(BOARD, view), BOARD_VIEW.maxFitScale) < BOARD_VIEW.coverBelowScale
}

// The scale the wrapper rests this view at: the whole map fitted, or a cover fit on a phone.
export function restingScale(view: ViewSize): number {
    const cap = Math.min(BOARD_VIEW.maxFitScale, BOARD_VIEW.maxScale)
    if (!restsAtCover(view)) {
        return Math.min(containScale(BOARD, view), cap)
    }
    return Math.min(Math.max(view.width / BOARD.width, view.height / BOARD.height), cap)
}

// The part of the board a view at rest shows: the board centred, at the resting scale. Known
// from the view's size alone, so it holds before the wrapper has measured anything.
export function restingShown(view: ViewSize): Rect {
    const scale = restingScale(view)
    const width = view.width / scale
    const height = view.height / scale
    return {
        x: BOARD.x + BOARD.width / 2 - width / 2,
        y: BOARD.y + BOARD.height / 2 - height / 2,
        width,
        height
    }
}

function unionBox(a: Rect, b: Rect): Rect {
    const x = Math.min(a.x, b.x)
    const y = Math.min(a.y, b.y)
    return {
        x,
        y,
        width: Math.max(a.x + a.width, b.x + b.width) - x,
        height: Math.max(a.y + a.height, b.y + b.height) - y
    }
}

function containsBox(outer: Rect, inner: Rect): boolean {
    return (
        inner.x >= outer.x &&
        inner.y >= outer.y &&
        inner.x + inner.width <= outer.x + outer.width &&
        inner.y + inner.height <= outer.y + outer.height
    )
}

// The box the zoom fits: every ring and its tag, with a margin round them, kept inside the board.
export function zoomRect(picks: readonly string[]): Rect | undefined {
    if (picks.length === 0) {
        return undefined
    }
    const box = picks.map(linkPickBox).reduce(unionBox)
    const x = Math.max(BOARD.x, box.x - PICK_ZOOM.margin)
    const y = Math.max(BOARD.y, box.y - PICK_ZOOM.margin)
    return {
        x,
        y,
        width: Math.min(BOARD.x + BOARD.width, box.x + box.width + PICK_ZOOM.margin) - x,
        height: Math.min(BOARD.y + BOARD.height, box.y + box.height + PICK_ZOOM.margin) - y
    }
}

// What the wrapper's focusRect is given: a rect, and the largest scale it may show it at.
export type FocusRequest = { rect: Rect; maxScale: number }

// The focus on a step's rings, or none to stay put. On a desktop frame the rings' box fitted,
// only where that draws them at least 1.1 times as large as at rest. On a phone the rings' box
// fitted at whatever scale shows every ring, so each is a finger's reach away.
export function pickFocus(picks: readonly string[], view: ViewSize): FocusRequest | undefined {
    const rect = zoomRect(picks)
    if (!rect) {
        return undefined
    }
    if (restsAtCover(view)) {
        return { rect, maxScale: PICK_ZOOM.phoneMaxScale }
    }
    const focus = { rect, maxScale: PICK_ZOOM.maxScale }
    const scale = Math.min(containScale(rect, view), PICK_ZOOM.maxScale)
    return scale >= restingScale(view) * PICK_ZOOM.minGain ? focus : undefined
}

// Whether every ring lies whole inside the board a view shows.
export function picksInView(picks: readonly string[], shown: Rect): boolean {
    return picks.every((linkId) => containsBox(shown, linkPickBox(linkId)))
}

// How the view moves for the rings: fit them (first remembering the view, to return to when the
// step ends), fit them again only if one has left the view, or return to the remembered view.
export type PickMove =
    | { kind: 'fit'; picks: readonly string[]; remember: boolean }
    | { kind: 'keep-in-view'; picks: readonly string[] }
    | { kind: 'restore' }

// When the map zooms to a step's rings. A step's first rings are fitted; after a build the next
// rings are fitted again only once one has left the view. A manual pan or zoom stops the
// following until the next step. When the step ends, the view returns to where it was before
// the first zoom. An empty set (a save in flight) moves nothing.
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
        picks: readonly string[]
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

// How far past the board the frame can ever show, in map units: the view at the smallest zoom the
// wrapper allows (the whole map contained, but never above the fit's cap, so a big full-screen
// frame shows more round the map), centred, with a little to spare. The land and water paint
// only inside it: WebKit keeps a bitmap for all of the board's SVG it paints, so ground no view
// can reach still costs memory on a phone.
export const GROUND_SPARE = 8

export function groundReach(frame: ViewSize): Rect {
    const scale = Math.min(containScale(BOARD, frame), BOARD_VIEW.maxFitScale, BOARD_VIEW.maxScale)
    if (!(scale > 0) || !Number.isFinite(scale)) {
        return BOARD
    }
    const width = Math.max(BOARD.width, frame.width / scale) + 2 * GROUND_SPARE
    const height = Math.max(BOARD.height, frame.height / scale) + 2 * GROUND_SPARE
    return {
        x: BOARD.x + BOARD.width / 2 - width / 2,
        y: BOARD.y + BOARD.height / 2 - height / 2,
        width,
        height
    }
}
