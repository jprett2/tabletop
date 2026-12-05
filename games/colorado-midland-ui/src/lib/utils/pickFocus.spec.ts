import { describe, expect, it } from 'vitest'
import { coloradoBoard, type HexId } from '@tabletop/colorado-midland'
import { BOARD_HEIGHT, BOARD_WIDTH, HEX_WIDTH, hexCenter } from './boardGeometry.js'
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

// A desktop frame at 1280 × 900 (the map whole, height-bound) and a phone's 430 px frame.
const DESKTOP = { width: 660, height: 640 }
const PHONE = { width: 378, height: 430 }

const board = coloradoBoard()

function whole(): BoardRect {
    return { x: 0, y: 0, width: BOARD_WIDTH, height: BOARD_HEIGHT }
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

const denver = board.cityHexId('denver')
// Denver and the hexes round it, and the hexes at the map's four extremes.
const CLUSTER: HexId[] = [denver, ...board.adjacentHexIds(denver)]
const centres = board.hexes.map((hex) => ({ hexId: hex.id, ...hexCenter(hex.id) }))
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
        expect(restsAtCover(DESKTOP)).toBe(false)
        expect(restsAtCover(PHONE)).toBe(true)
    })

    it('rests a phone at least 37 px a hex, centred on the board, so the map pans', () => {
        expect(restingScale(PHONE) * HEX_WIDTH).toBeGreaterThanOrEqual(BOARD_VIEW.minRestHexPx)
        const request = restingFocus(PHONE)
        expect(request).toBeDefined()
        if (!request) return
        expect(shownScale(request, PHONE)).toBeCloseTo(restingScale(PHONE))
        expect(request.rect.x + request.rect.width / 2).toBeCloseTo(BOARD_WIDTH / 2)
        expect(request.rect.y + request.rect.height / 2).toBeCloseTo(BOARD_HEIGHT / 2)
        const shown = restingShown(PHONE)
        expect(shown.width).toBeLessThan(BOARD_WIDTH)
        expect(shown.height).toBeLessThan(BOARD_HEIGHT)
    })

    it('leaves a desktop frame’s rest to the wrapper’s fit', () => {
        expect(restingFocus(DESKTOP)).toBeUndefined()
        expect(restingScale(DESKTOP)).toBeCloseTo(
            Math.min(DESKTOP.width / BOARD_WIDTH, DESKTOP.height / BOARD_HEIGHT)
        )
    })
})

describe('the zoom to picks', () => {
    it('fits picks close together on a desktop frame, at most 64 px a hex', () => {
        const request = pickFocus(CLUSTER, DESKTOP, whole())
        expect(request?.rect).toEqual(zoomRect(CLUSTER))
        expect(request && shownScale(request) * HEX_WIDTH).toBeCloseTo(PICK_ZOOM.maxHexPx)
    })

    it('stays put on a desktop frame where picks span the map', () => {
        expect(pickFocus(SPREAD, DESKTOP, whole())).toBeUndefined()
    })

    it('shows a phone’s picks at least 37 px a hex', () => {
        const rest = restingScale(PHONE)
        expect(rest * HEX_WIDTH).toBeGreaterThanOrEqual(PICK_ZOOM.minHexPx)
        for (const picks of [CLUSTER, SPREAD]) {
            const request = pickFocus(picks, PHONE, shownAt(hexCenter(denver), rest))
            expect(request).toBeDefined()
            if (!request) continue
            expect(shownScale(request, PHONE) * HEX_WIDTH).toBeGreaterThanOrEqual(
                PICK_ZOOM.minHexPx - 1e-9
            )
        }
    })

    it('knows when every pick lies whole in the view', () => {
        expect(picksInView(SPREAD, whole())).toBe(true)
        expect(picksInView([denver], shownAt(hexCenter(denver), 1))).toBe(true)
        expect(picksInView(SPREAD, shownAt(hexCenter(denver), 1))).toBe(false)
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
        expect(zoom.follow({ step: PickStep.Start, picks: SPREAD })).toEqual({
            kind: 'fit',
            picks: SPREAD,
            remember: true
        })
    })
})
