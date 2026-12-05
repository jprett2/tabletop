import { describe, expect, it } from 'vitest'
import { PickStep } from '$lib/model/session.svelte.js'
import { BOARD, linkPickBox } from './boardLayout.js'
import {
    BOARD_VIEW,
    PICK_ZOOM,
    PickZoom,
    groundReach,
    pickFocus,
    picksInView,
    restingScale,
    restingShown,
    restsAtCover,
    zoomRect
} from './pickFocus.js'

const DESKTOP = { width: 820, height: 722 }
const PHONE = { width: 378, height: 540 }

const HOUSTON = ['beaumont~houston', 'galveston~houston', 'cleveland~houston']
const ACROSS = [
    'amarillo~plainview',
    'fort-smith~tulsa',
    'beaumont~lake-charles',
    'corpus-christi~victoria'
]

function contains(outer: { x: number; y: number; width: number; height: number }, linkId: string) {
    const box = linkPickBox(linkId)
    return (
        box.x >= outer.x &&
        box.y >= outer.y &&
        box.x + box.width <= outer.x + outer.width &&
        box.y + box.height <= outer.y + outer.height
    )
}

describe('the view at rest', () => {
    it('fits the whole board on a desktop frame and covers a phone’s', () => {
        expect(restsAtCover(DESKTOP)).toBe(false)
        expect(restsAtCover(PHONE)).toBe(true)
        expect(restingScale(DESKTOP)).toBeCloseTo(
            Math.min(DESKTOP.width / BOARD.width, DESKTOP.height / BOARD.height)
        )
        expect(restingScale(PHONE)).toBeCloseTo(
            Math.max(PHONE.width / BOARD.width, PHONE.height / BOARD.height)
        )
    })

    it('shows the board centred at the resting scale', () => {
        const shown = restingShown(DESKTOP)
        expect(shown.x + shown.width / 2).toBeCloseTo(BOARD.x + BOARD.width / 2)
        expect(shown.y + shown.height / 2).toBeCloseTo(BOARD.y + BOARD.height / 2)
    })
})

describe('the zoom to rings', () => {
    it('frames every ring and its tag, kept inside the board', () => {
        const rect = zoomRect(HOUSTON)
        expect(rect).toBeDefined()
        for (const linkId of HOUSTON) expect(contains(rect ?? BOARD, linkId)).toBe(true)
        expect(rect?.x).toBeGreaterThanOrEqual(BOARD.x)
        expect(rect?.y).toBeGreaterThanOrEqual(BOARD.y)
        expect(zoomRect([])).toBeUndefined()
    })

    it('zooms a desktop frame onto rings close together, no closer than the cap', () => {
        const focus = pickFocus(HOUSTON, DESKTOP)
        expect(focus).toEqual({ rect: zoomRect(HOUSTON), maxScale: PICK_ZOOM.maxScale })
    })

    it('leaves a desktop frame at rest when the rings span the board', () => {
        expect(pickFocus(ACROSS, DESKTOP)).toBeUndefined()
    })

    it('on a phone frames every ring, zooming out as far as it takes to show them all', () => {
        const focus = pickFocus(ACROSS, PHONE)
        expect(focus).toEqual({ rect: zoomRect(ACROSS), maxScale: PICK_ZOOM.phoneMaxScale })
        const rect = zoomRect(ACROSS) ?? BOARD
        expect(Math.min(PHONE.width / rect.width, PHONE.height / rect.height)).toBeLessThan(
            restingScale(PHONE)
        )
    })

    it('knows when every ring lies whole in the board a view shows', () => {
        const rect = zoomRect(HOUSTON) ?? BOARD
        expect(picksInView(HOUSTON, rect)).toBe(true)
        expect(picksInView(ACROSS, rect)).toBe(false)
    })
})

describe('following the rings', () => {
    it('fits a step’s first rings, remembering the view to return to', () => {
        const zoom = new PickZoom()
        expect(zoom.follow({ step: PickStep.Build, picks: HOUSTON })).toEqual({
            kind: 'fit',
            picks: HOUSTON,
            remember: true
        })
        expect(zoom.follow({ step: PickStep.Build, picks: HOUSTON })).toBeUndefined()
    })

    it('keeps later rings in view, until the view is moved by hand', () => {
        const zoom = new PickZoom()
        zoom.follow({ step: PickStep.Build, picks: HOUSTON })
        expect(zoom.follow({ step: PickStep.Build, picks: ACROSS })).toEqual({
            kind: 'keep-in-view',
            picks: ACROSS
        })
        zoom.moveByHand()
        expect(zoom.follow({ step: PickStep.Build, picks: HOUSTON })).toBeUndefined()
    })

    it('moves nothing while a save is in flight, and returns to the remembered view when the step ends', () => {
        const zoom = new PickZoom()
        zoom.follow({ step: PickStep.Free, picks: HOUSTON })
        expect(zoom.follow({ step: PickStep.Free, picks: [] })).toBeUndefined()
        expect(zoom.follow({ step: undefined, picks: [] })).toEqual({ kind: 'restore' })
        expect(zoom.follow({ step: undefined, picks: [] })).toBeUndefined()
    })
})

describe('the ground', () => {
    it('reaches at least the whole board, and past it as far as a wide frame shows', () => {
        const reach = groundReach({ width: 1600, height: 722 })
        expect(reach.x).toBeLessThan(BOARD.x)
        expect(reach.x + reach.width).toBeGreaterThan(BOARD.x + BOARD.width)
        expect(reach.y).toBeLessThanOrEqual(BOARD.y)
        expect(reach.y + reach.height).toBeGreaterThanOrEqual(BOARD.y + BOARD.height)
    })

    it('covers a full-screen frame too big for the board, where the fit stops at its largest scale', () => {
        const frame = {
            width: BOARD.width * BOARD_VIEW.maxFitScale * 2,
            height: BOARD.height * BOARD_VIEW.maxFitScale * 1.5
        }
        const reach = groundReach(frame)
        // At the largest fit scale the frame shows this much of the map, centred on the board.
        const shownWidth = frame.width / BOARD_VIEW.maxFitScale
        const shownHeight = frame.height / BOARD_VIEW.maxFitScale
        expect(reach.width).toBeGreaterThanOrEqual(shownWidth)
        expect(reach.height).toBeGreaterThanOrEqual(shownHeight)
        expect(reach.x).toBeLessThanOrEqual(BOARD.x + BOARD.width / 2 - shownWidth / 2)
        expect(reach.y).toBeLessThanOrEqual(BOARD.y + BOARD.height / 2 - shownHeight / 2)
    })
})
