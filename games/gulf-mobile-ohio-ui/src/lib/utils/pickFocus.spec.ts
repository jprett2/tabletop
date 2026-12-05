import { describe, expect, it } from 'vitest'
import type { HexId } from '@tabletop/gulf-mobile-ohio'
import { LARGE_FIXTURE_BOARD } from '@tabletop/gulf-mobile-ohio/testing'
import { HEX_WIDTH, boardGeometry } from './boardGeometry.js'
import {
    BOARD_VIEW,
    PICK_ZOOM,
    PickStep,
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

// A desktop frame at 1280 × 900 (the map whole) and a phone's 572 px frame.
const DESKTOP = { width: 940, height: 700 }
const PHONE = { width: 378, height: 572 }

const board = LARGE_FIXTURE_BOARD
const geometry = boardGeometry(board)

function whole(): BoardRect {
    return geometry.bounds
}

function shownScale(request: { rect: BoardRect; maxScale: number }, view = DESKTOP): number {
    const { rect, maxScale } = request
    return Math.min(view.width / rect.width, view.height / rect.height, maxScale)
}

function shownAt(point: { x: number; y: number }, scale: number, view = PHONE): BoardRect {
    const width = view.width / scale
    const height = view.height / scale
    return { x: point.x - width / 2, y: point.y - height / 2, width, height }
}

const [firstCity] = board.cities
const middle = board.cityHexId(firstCity.id)
// A city and the hexes round it, and the hexes at the map's four extremes.
const CLUSTER: HexId[] = [middle, ...board.adjacentHexIds(middle)]
const centres = board.hexes.map((hex) => ({ hexId: hex.id, ...geometry.center(hex.id) }))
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
        expect(restsAtCover(geometry, DESKTOP)).toBe(false)
        expect(restsAtCover(geometry, PHONE)).toBe(true)
    })

    it('rests a phone at least 37 px a hex, centred on the board, so the map pans', () => {
        expect(restingScale(geometry, PHONE) * HEX_WIDTH).toBeGreaterThanOrEqual(
            BOARD_VIEW.minRestHexPx
        )
        const request = restingFocus(geometry, PHONE)
        expect(request).toBeDefined()
        if (!request) return
        expect(shownScale(request, PHONE)).toBeCloseTo(restingScale(geometry, PHONE))
        expect(request.rect.x + request.rect.width / 2).toBeCloseTo(geometry.width / 2)
        expect(request.rect.y + request.rect.height / 2).toBeCloseTo(geometry.height / 2)
        const shown = restingShown(geometry, PHONE)
        expect(shown.width).toBeLessThan(geometry.width)
    })

    it('leaves a desktop frame’s rest to the wrapper’s fit', () => {
        expect(restingFocus(geometry, DESKTOP)).toBeUndefined()
        expect(restingScale(geometry, DESKTOP)).toBeCloseTo(
            Math.min(
                DESKTOP.width / geometry.width,
                DESKTOP.height / geometry.height,
                BOARD_VIEW.maxFitScale
            )
        )
    })
})

describe('the zoom to picks', () => {
    it('fits picks close together on a frame whose whole map is small, at most 64 px a hex', () => {
        const small = { width: 640, height: 480 }
        const request = pickFocus(geometry, CLUSTER, small, whole())
        expect(request?.rect).toEqual(zoomRect(geometry, CLUSTER))
        expect(request && shownScale(request, small) * HEX_WIDTH).toBeCloseTo(PICK_ZOOM.maxHexPx)
    })

    it('stays put on a desktop frame where picks span the map', () => {
        expect(pickFocus(geometry, SPREAD, DESKTOP, whole())).toBeUndefined()
    })

    it('shows a phone’s picks at least 37 px a hex', () => {
        const rest = restingScale(geometry, PHONE)
        expect(rest * HEX_WIDTH).toBeGreaterThanOrEqual(PICK_ZOOM.minHexPx)
        for (const picks of [CLUSTER, SPREAD]) {
            const request = pickFocus(
                geometry,
                picks,
                PHONE,
                shownAt(geometry.center(middle), rest)
            )
            expect(request).toBeDefined()
            if (!request) continue
            expect(shownScale(request, PHONE) * HEX_WIDTH).toBeGreaterThanOrEqual(
                PICK_ZOOM.minHexPx - 1e-9
            )
        }
    })

    it('knows when every pick lies whole in the view', () => {
        expect(picksInView(geometry, SPREAD, whole())).toBe(true)
        expect(picksInView(geometry, [middle], shownAt(geometry.center(middle), 1))).toBe(true)
        expect(picksInView(geometry, SPREAD, shownAt(geometry.center(middle), 1))).toBe(false)
    })
})

describe('when the zoom follows the picks', () => {
    it('fits a step’s first picks, remembering the view, and the end of the step returns to it', () => {
        const zoom = new PickZoom()
        expect(zoom.follow({ step: undefined, picks: [] })).toBeUndefined()
        expect(zoom.follow({ step: PickStep.Build, picks: CLUSTER })).toEqual({
            kind: 'fit',
            picks: CLUSTER,
            remember: true
        })
        expect(zoom.follow({ step: undefined, picks: [] })).toEqual({ kind: 'restore' })
        expect(zoom.follow({ step: undefined, picks: [] })).toBeUndefined()
    })

    it('keeps the picks in view after a placement, ignores a save’s empty set, and refits nothing for the same picks', () => {
        const zoom = new PickZoom()
        zoom.follow({ step: PickStep.Build, picks: CLUSTER })
        expect(zoom.follow({ step: PickStep.Build, picks: [] })).toBeUndefined()
        expect(zoom.follow({ step: PickStep.Build, picks: CLUSTER })).toBeUndefined()
        expect(zoom.follow({ step: PickStep.Build, picks: SPREAD })).toEqual({
            kind: 'keep-in-view',
            picks: SPREAD
        })
    })

    it('stops following after a manual pan or zoom until the next step, and still returns at its end', () => {
        const zoom = new PickZoom()
        zoom.follow({ step: PickStep.Build, picks: CLUSTER })
        zoom.moveByHand()
        expect(zoom.follow({ step: PickStep.Build, picks: SPREAD })).toBeUndefined()
        expect(zoom.follow({ step: undefined, picks: [] })).toEqual({ kind: 'restore' })
        expect(zoom.follow({ step: PickStep.Home, picks: SPREAD })).toEqual({
            kind: 'fit',
            picks: SPREAD,
            remember: true
        })
    })
})
