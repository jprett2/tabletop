import { describe, expect, it } from 'vitest'
import { HexOrientation } from '@tabletop/common'
import type { HexId } from '@tabletop/sncf'
import { plainBoard } from '$lib/testing/boards.js'
import { BoardLayout } from './boardLayout.js'
import {
    BOARD_VIEW,
    PICK_ZOOM,
    PickZoom,
    pickFocus,
    picksInView,
    restingFocus,
    restingScale,
    restingShown,
    restsAtCover,
    zoomRect,
    type BoardRect
} from './pickFocus.js'

// A desktop frame at 1280 × 900 (the map height-bound) and a phone's 430 px frame.
const DESKTOP = { width: 760, height: 660 }
const PHONE = { width: 378, height: 430 }

// A board as large as a printed one, for the zoom; the fixture maps fit any frame whole.
const board = plainBoard(HexOrientation.Pointy, 20, 24)
const layout = new BoardLayout(board)

function shownScale(request: { rect: BoardRect; maxScale: number }, view = DESKTOP): number {
    const { rect, maxScale } = request
    return Math.min(view.width / rect.width, view.height / rect.height, maxScale)
}

function shownAt(point: { x: number; y: number }, scale: number, view = PHONE): BoardRect {
    const width = view.width / scale
    const height = view.height / scale
    return { x: point.x - width / 2, y: point.y - height / 2, width, height }
}

const centres = board.hexes.map((hex) => ({ hexId: hex.id, ...layout.center(hex.id) }))
const middle = centres.reduce((best, centre) =>
    Math.hypot(centre.x - layout.width / 2, centre.y - layout.height / 2) <
    Math.hypot(best.x - layout.width / 2, best.y - layout.height / 2)
        ? centre
        : best
).hexId
// A hex near the middle and the hexes round it, and the hexes at the map's four extremes.
const CLUSTER: HexId[] = [middle, ...board.touchingHexIds(middle)]
const extreme = (pick: (a: (typeof centres)[number], b: (typeof centres)[number]) => boolean) =>
    centres.reduce((best, centre) => (pick(centre, best) ? centre : best)).hexId
const SPREAD: HexId[] = [
    extreme((a, b) => a.x < b.x),
    extreme((a, b) => a.x > b.x),
    extreme((a, b) => a.y < b.y),
    extreme((a, b) => a.y > b.y)
]

describe('the resting fit', () => {
    it('rests a desktop frame on the whole map and a phone at a cover fit', () => {
        expect(restsAtCover(layout, DESKTOP)).toBe(false)
        expect(restsAtCover(layout, PHONE)).toBe(true)
    })

    it('rests a phone at least 37 px a hex, centred on the board, so the map pans', () => {
        expect(restingScale(layout, PHONE) * layout.hexWidth).toBeGreaterThanOrEqual(
            BOARD_VIEW.minRestHexPx
        )
        const request = restingFocus(layout, PHONE)
        expect(request).toBeDefined()
        if (!request) return
        expect(shownScale(request, PHONE)).toBeCloseTo(restingScale(layout, PHONE))
        expect(request.rect.x + request.rect.width / 2).toBeCloseTo(layout.width / 2)
        expect(request.rect.y + request.rect.height / 2).toBeCloseTo(layout.height / 2)
        const shown = restingShown(layout, PHONE)
        expect(shown.width).toBeLessThan(layout.width)
        expect(shown.height).toBeLessThan(layout.height)
    })

    it('leaves a desktop frame’s rest to the wrapper’s fit', () => {
        expect(restingFocus(layout, DESKTOP)).toBeUndefined()
        expect(restingScale(layout, DESKTOP)).toBeCloseTo(
            Math.min(DESKTOP.width / layout.width, DESKTOP.height / layout.height)
        )
    })
})

describe('the zoom to picks', () => {
    it('fits picks close together on a desktop frame, at most 64 px a hex', () => {
        const request = pickFocus(layout, CLUSTER, DESKTOP, layout.bounds)
        expect(request?.rect).toEqual(zoomRect(layout, CLUSTER))
        expect(request && shownScale(request) * layout.hexWidth).toBeCloseTo(PICK_ZOOM.maxHexPx)
    })

    it('stays put on a desktop frame where picks span the map', () => {
        expect(pickFocus(layout, SPREAD, DESKTOP, layout.bounds)).toBeUndefined()
    })

    it('shows a phone’s picks at least 37 px a hex', () => {
        const rest = restingScale(layout, PHONE)
        expect(rest * layout.hexWidth).toBeGreaterThanOrEqual(PICK_ZOOM.minHexPx)
        for (const picks of [CLUSTER, SPREAD]) {
            const request = pickFocus(layout, picks, PHONE, shownAt(layout.center(middle), rest))
            expect(request).toBeDefined()
            if (!request) continue
            expect(shownScale(request, PHONE) * layout.hexWidth).toBeGreaterThanOrEqual(
                PICK_ZOOM.minHexPx - 1e-9
            )
        }
    })

    it('knows when every pick lies whole in the view', () => {
        expect(picksInView(layout, SPREAD, layout.bounds)).toBe(true)
        expect(picksInView(layout, [middle], shownAt(layout.center(middle), 1))).toBe(true)
        expect(picksInView(layout, SPREAD, shownAt(layout.center(middle), 1))).toBe(false)
    })
})

describe('when the zoom follows the picks', () => {
    it('fits a build’s first picks, remembering the view, and the end of the build returns to it', () => {
        const zoom = new PickZoom()
        expect(zoom.follow({ picking: false, picks: [] })).toBeUndefined()
        expect(zoom.follow({ picking: true, picks: CLUSTER })).toEqual({
            kind: 'fit',
            picks: CLUSTER,
            remember: true
        })
        expect(zoom.follow({ picking: false, picks: [] })).toEqual({ kind: 'restore' })
        expect(zoom.follow({ picking: false, picks: [] })).toBeUndefined()
    })

    it('keeps the picks in view after a track, ignores a save’s empty set, and refits nothing for the same picks', () => {
        const zoom = new PickZoom()
        zoom.follow({ picking: true, picks: CLUSTER })
        expect(zoom.follow({ picking: true, picks: [] })).toBeUndefined()
        expect(zoom.follow({ picking: true, picks: CLUSTER })).toBeUndefined()
        expect(zoom.follow({ picking: true, picks: SPREAD })).toEqual({
            kind: 'keep-in-view',
            picks: SPREAD
        })
    })

    it('stops following after a manual pan or zoom until the next build, and still returns at its end', () => {
        const zoom = new PickZoom()
        zoom.follow({ picking: true, picks: CLUSTER })
        zoom.moveByHand()
        expect(zoom.follow({ picking: true, picks: SPREAD })).toBeUndefined()
        expect(zoom.follow({ picking: false, picks: [] })).toEqual({ kind: 'restore' })
        expect(zoom.follow({ picking: true, picks: SPREAD })).toEqual({
            kind: 'fit',
            picks: SPREAD,
            remember: true
        })
    })
})
