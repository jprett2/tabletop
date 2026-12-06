import { describe, expect, it } from 'vitest'
import { MAP_HEXES, type HexId } from '@tabletop/texas-pacific'
import { BOARD_HEIGHT, BOARD_WIDTH, HEX_RADIUS, centerOf, hexCenter } from './boardGeometry.js'
import { PickStep } from './pickStep.js'
import {
    BOARD_VIEW,
    HEX_HEIGHT,
    HEX_WIDTH,
    PICK_ZOOM,
    PickZoom,
    GROUND_SPARE,
    groundReach,
    pickFocus,
    picksInView,
    restingScale,
    restingShown,
    restsAtCover,
    zoomRect,
    type BoardRect
} from './pickFocus.js'

// A desktop frame (the map whole, height-bound) and a phone's (the map at a cover fit).
const DESKTOP = { width: 920, height: 520 }
const PHONE = { width: 378, height: 294 }

function whole(): BoardRect {
    return { x: 0, y: 0, width: BOARD_WIDTH, height: BOARD_HEIGHT }
}

// The scale a focus shows its rect at, as the wrapper draws it: the rect fitted, up to maxScale.
function shownScale(request: { rect: BoardRect; maxScale: number }, view = DESKTOP): number {
    const { rect, maxScale } = request
    return Math.min(view.width / rect.width, view.height / rect.height, maxScale)
}

function centreOf(rect: BoardRect) {
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
}

// The part of the board a view shows at a scale, centred on a point.
function shownAt(point: { x: number; y: number }, scale: number, view = PHONE): BoardRect {
    const width = view.width / scale
    const height = view.height / scale
    return { x: point.x - width / 2, y: point.y - height / 2, width, height }
}

// Hexes near each other in the middle of the map, and three that span it.
const CLUSTER: HexId[] = ['dallas', 'fort-worth', 'c11r02']
const SPREAD: HexId[] = ['albuquerque', 'new-orleans', 'laredo']

describe('the resting fit', () => {
    it('rests a desktop frame on the whole map and a phone at a cover fit, as the wrapper does', () => {
        const contain = Math.min(
            DESKTOP.width / BOARD_WIDTH,
            DESKTOP.height / BOARD_HEIGHT,
            BOARD_VIEW.maxFitScale
        )
        expect(restsAtCover(DESKTOP)).toBe(false)
        expect(restingScale(DESKTOP)).toBeCloseTo(contain)
        expect(restsAtCover(PHONE)).toBe(true)
        expect(restingScale(PHONE)).toBeCloseTo(
            Math.max(PHONE.width / BOARD_WIDTH, PHONE.height / BOARD_HEIGHT)
        )
    })

    it('shows the board centred in the view at the resting scale, so a view at rest is known before it is measured', () => {
        const middle = { x: BOARD_WIDTH / 2, y: BOARD_HEIGHT / 2 }
        expect(restingShown(PHONE)).toEqual(shownAt(middle, restingScale(PHONE)))
        expect(restingShown(DESKTOP)).toEqual(shownAt(middle, restingScale(DESKTOP), DESKTOP))
        // A desktop frame at rest shows the whole map; a phone's cover fit shows part of it.
        const desktop = restingShown(DESKTOP)
        expect(desktop.x).toBeLessThanOrEqual(0)
        expect(desktop.y).toBeLessThanOrEqual(0)
        expect(desktop.x + desktop.width).toBeGreaterThanOrEqual(BOARD_WIDTH)
        expect(desktop.y + desktop.height).toBeGreaterThanOrEqual(BOARD_HEIGHT)
        const phone = restingShown(PHONE)
        expect(phone.width * phone.height).toBeLessThan(BOARD_WIDTH * BOARD_HEIGHT)
    })
})

describe('a narrow desktop frame', () => {
    const NARROW = { width: 384, height: 520 }

    it('rests on the whole map when the frame never covers, as wherever the sidebar sits beside the column', () => {
        expect(restsAtCover(NARROW)).toBe(true)
        expect(restsAtCover(NARROW, 0)).toBe(false)
        expect(restingScale(NARROW, 0)).toBeCloseTo(
            Math.min(NARROW.width / BOARD_WIDTH, NARROW.height / BOARD_HEIGHT)
        )
        const shown = restingShown(NARROW, 0)
        expect(shown.width).toBeGreaterThanOrEqual(BOARD_WIDTH - 1e-9)
    })

    it('zooms to picks close together from there, up to 64 px a hex', () => {
        const request = pickFocus(CLUSTER, NARROW, whole(), 0)
        expect(request?.rect).toEqual(zoomRect(CLUSTER))
        expect(request && shownScale(request, NARROW) * HEX_WIDTH).toBeGreaterThan(37)
    })
})

describe('the box the zoom fits', () => {
    it('is the picks’ box with one hex more on every side, kept inside the board', () => {
        const centres = CLUSTER.map((hexId) => centerOf(hexId))
        const left = Math.min(...centres.map((centre) => centre.x)) - HEX_RADIUS
        const top = Math.min(...centres.map((centre) => centre.y)) - HEX_HEIGHT / 2
        const right = Math.max(...centres.map((centre) => centre.x)) + HEX_RADIUS
        const bottom = Math.max(...centres.map((centre) => centre.y)) + HEX_HEIGHT / 2
        const box = zoomRect(CLUSTER)
        expect(box?.x).toBeCloseTo(left - HEX_WIDTH)
        expect(box?.y).toBeCloseTo(top - HEX_HEIGHT)
        expect(box?.width).toBeCloseTo(right - left + 2 * HEX_WIDTH)
        expect(box?.height).toBeCloseTo(bottom - top + 2 * HEX_HEIGHT)
        const all = zoomRect(MAP_HEXES.map((hex) => hex.id))
        expect(all).toEqual(whole())
    })

    it('is nothing with no picks', () => {
        expect(zoomRect([])).toBeUndefined()
        expect(pickFocus([], DESKTOP, whole())).toBeUndefined()
    })
})

describe('the zoom on a desktop frame', () => {
    const rest = restingScale(DESKTOP)

    it('fits picks close together, at most 64 px a hex', () => {
        const request = pickFocus(CLUSTER, DESKTOP, whole())
        expect(request?.rect).toEqual(zoomRect(CLUSTER))
        expect(request && shownScale(request) * HEX_WIDTH).toBeCloseTo(PICK_ZOOM.maxHexPx)
    })

    // The gain a box's fit gives over the resting fit.
    function gain(hexIds: HexId[]): number {
        const box = zoomRect(hexIds)
        if (!box) throw new Error('No box')
        return Math.min(DESKTOP.width / box.width, DESKTOP.height / box.height) / rest
    }

    it('stays put where the fit would draw hexes less than 1.1 times as big', () => {
        // Albuquerque, New Orleans and Laredo span the map: their box gains almost nothing.
        expect(gain(SPREAD)).toBeLessThan(PICK_ZOOM.minGain)
        expect(pickFocus(SPREAD, DESKTOP, whole())).toBeUndefined()
        // Six columns of the map's full height: taller than the frame at 1.1 times the rest.
        const columns = MAP_HEXES.filter((hex) => {
            const x = hexCenter(hex).x
            return x >= centerOf('dallas').x && x < centerOf('dallas').x + 6 * 60
        }).map((hex) => hex.id)
        expect(gain(columns)).toBeLessThan(PICK_ZOOM.minGain)
        expect(pickFocus(columns, DESKTOP, whole())).toBeUndefined()
    })

    it('zooms where the fit draws hexes at least 1.1 times as big, never below the resting fit', () => {
        expect(gain(CLUSTER)).toBeGreaterThanOrEqual(PICK_ZOOM.minGain)
        const request = pickFocus(CLUSTER, DESKTOP, whole())
        expect(request && shownScale(request)).toBeGreaterThanOrEqual(rest * PICK_ZOOM.minGain)
    })

    it('stays put on a frame whose resting fit already draws hexes 64 px or more', () => {
        const big = { width: 3000, height: 2000 }
        expect(restingScale(big) * HEX_WIDTH).toBeGreaterThanOrEqual(PICK_ZOOM.maxHexPx)
        expect(pickFocus(CLUSTER, big, whole())).toBeUndefined()
    })
})

describe('the zoom on a phone', () => {
    const floor = Math.max(restingScale(PHONE), PICK_ZOOM.minHexPx / HEX_WIDTH)

    it('fits picks that fit at 37 px a hex, at most 64 px a hex', () => {
        const request = pickFocus(CLUSTER, PHONE, shownAt(centerOf('dallas'), 1))
        expect(request?.rect).toEqual(zoomRect(CLUSTER))
        const scale = request ? shownScale(request, PHONE) : 0
        expect(scale * HEX_WIDTH).toBeGreaterThanOrEqual(PICK_ZOOM.minHexPx - 1e-9)
        expect(scale * HEX_WIDTH).toBeLessThanOrEqual(PICK_ZOOM.maxHexPx + 1e-9)
    })

    it('centres picks too spread to fit on the nearest group that does, at 37 px a hex or the rest', () => {
        const spread = MAP_HEXES.filter((hex) => hex.id.startsWith('c0')).map((hex) => hex.id)
        const box = zoomRect(spread)
        if (!box) throw new Error('No box')
        expect(Math.min(PHONE.width / box.width, PHONE.height / box.height)).toBeLessThan(floor)
        const shown = shownAt(centerOf('c02r03'), floor)
        const request = pickFocus(spread, PHONE, shown)
        if (!request) throw new Error('No focus')
        expect(shownScale(request, PHONE)).toBeCloseTo(floor)
        // The group: every pick whole in the view the focus shows, the nearest one among them.
        const view = shownAt(centreOf(request.rect), floor)
        const inView = spread.filter((hexId) => picksInView([hexId], view))
        expect(inView).toContain('c02r03')
        expect(inView.length).toBeGreaterThan(1)
        expect(inView.length).toBeLessThan(spread.length)
    })
})

describe('whether every pick is in view', () => {
    it('holds while each pick lies whole inside what the view shows', () => {
        expect(picksInView(CLUSTER, whole())).toBe(true)
        const centre = centerOf('dallas')
        expect(picksInView(['dallas'], shownAt(centre, 1))).toBe(true)
        expect(picksInView(['dallas', 'new-orleans'], shownAt(centre, 1))).toBe(false)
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
        expect(zoom.follow({ step: PickStep.Ranch, picks: SPREAD })).toEqual({
            kind: 'fit',
            picks: SPREAD,
            remember: true
        })
    })

    it('moves nothing for a manual pan outside a step', () => {
        const zoom = new PickZoom()
        zoom.moveByHand()
        expect(zoom.follow({ step: PickStep.Ranch, picks: CLUSTER })).toMatchObject({
            kind: 'fit'
        })
    })
})

describe('the ground’s reach', () => {
    // The view in map units at the smallest zoom: the board contained under the controls strip.
    function containedView(frame: { width: number; height: number }) {
        const scale = Math.min(
            frame.width / BOARD_WIDTH,
            (frame.height - BOARD_VIEW.insetTop) / BOARD_HEIGHT
        )
        return { width: frame.width / scale, height: frame.height / scale }
    }

    it('covers the board and everything a contained view can show, whichever way it is placed', () => {
        for (const frame of [
            { width: 920, height: 564 },
            { width: 390, height: 437 },
            { width: 390, height: 844 },
            { width: 2560, height: 1440 },
            { width: 5120, height: 1440 }
        ]) {
            const reach = groundReach(frame)
            const view = containedView(frame)
            const scale = frame.width / view.width
            // Across: the view centred on the board.
            expect(reach.x).toBeLessThanOrEqual(Math.min(0, BOARD_WIDTH / 2 - view.width / 2))
            expect(reach.x + reach.width).toBeGreaterThanOrEqual(
                Math.max(BOARD_WIDTH, BOARD_WIDTH / 2 + view.width / 2)
            )
            // Down: the board at the top under the strip, or centred (full screen).
            expect(reach.y).toBeLessThanOrEqual(-BOARD_VIEW.insetTop / scale)
            expect(reach.y).toBeLessThanOrEqual(BOARD_HEIGHT / 2 - view.height / 2)
            expect(reach.y + reach.height).toBeGreaterThanOrEqual(
                view.height - BOARD_VIEW.insetTop / scale
            )
            expect(reach.y + reach.height).toBeGreaterThanOrEqual(
                BOARD_HEIGHT / 2 + view.height / 2
            )
        }
    })

    it('reaches only a little past the board beside a phone’s frame, which the board fills across', () => {
        const reach = groundReach({ width: 390, height: 437 })
        expect(reach.x).toBe(-GROUND_SPARE)
        expect(reach.width).toBe(BOARD_WIDTH + 2 * GROUND_SPARE)
    })
})
