import { describe, expect, it } from 'vitest'
import type { HexId } from '@tabletop/iberian-railways'
import { BOARD, HEX_WIDTH, hexBox } from './boardGeometry.js'
import {
    BOARD_VIEW,
    FloorFollow,
    floorScale,
    groundReach,
    restingFocus,
    restsAtFloor
} from './viewFocus.js'

const TOLEDO: HexId = 'hex.10-16'
const MADRID_SOUTH: HexId = 'hex.9-17'
const PORTO: HexId = 'hex.7-5'
const VALENCIA: HexId = 'hex.10-26'

describe('the view', () => {
    // The map frame beside the side column at 1280 × 900, and a phone's at 390 × 844.
    const desktop = { width: 778, height: 690 }
    const phone = { width: 378, height: 630 }

    it('shows the whole board on a desktop frame, with hexes at about 41 px at 1280 × 900', () => {
        expect(restsAtFloor(desktop)).toBe(false)
        expect(restingFocus(desktop, { picks: [], railways: [], overview: false })).toBeUndefined()
        const scale = Math.min(desktop.width / BOARD.width, desktop.height / BOARD.height)
        expect(scale * HEX_WIDTH).toBeGreaterThan(40)
    })

    it('rests a phone’s frame with the board’s full height in it at no less than 37 px a hex', () => {
        expect(restsAtFloor(phone)).toBe(true)
        const scale = floorScale(phone)
        expect(scale * HEX_WIDTH).toBeGreaterThanOrEqual(37)
        expect(BOARD.height * scale).toBeGreaterThanOrEqual(phone.height)
    })

    it('centres a phone on the player’s own track at the floor', () => {
        const railways = [MADRID_SOUTH, TOLEDO]
        const focus = restingFocus(phone, { picks: [], railways, overview: false })
        const left = Math.min(...railways.map((hexId) => hexBox(hexId).x))
        const right = Math.max(...railways.map((hexId) => hexBox(hexId).x + HEX_WIDTH))
        expect(focus?.rect.x).toBeCloseTo((left + right) / 2 - 0.5, 0)
        expect(focus?.maxScale).toBe(floorScale(phone))
    })

    it('shows the whole board on a phone with no track yet, and at the end', () => {
        expect(restingFocus(phone, { picks: [], railways: [], overview: false })).toBeUndefined()
        expect(
            restingFocus(phone, { picks: [], railways: [TOLEDO], overview: true })
        ).toBeUndefined()
    })

    it('zooms to the picks and staged hexes plus a hex, no closer than 64 px a hex', () => {
        for (const view of [desktop, phone]) {
            const focus = restingFocus(view, {
                picks: [MADRID_SOUTH, TOLEDO],
                railways: [],
                overview: false
            })
            const left = Math.min(hexBox(MADRID_SOUTH).x, hexBox(TOLEDO).x)
            expect(focus?.rect.x).toBeCloseTo(left - HEX_WIDTH, 5)
            expect(focus?.maxScale).toBeCloseTo(BOARD_VIEW.maxPickHexPx / HEX_WIDTH, 5)
        }
    })

    it('zooms out just enough to show picks that span more than the floor allows', () => {
        const focus = restingFocus(phone, {
            picks: [PORTO, VALENCIA],
            railways: [],
            overview: false
        })
        const left = hexBox(PORTO).x - HEX_WIDTH
        const right = hexBox(VALENCIA).x + 2 * HEX_WIDTH
        expect(focus?.rect.x).toBeCloseTo(left, 5)
        expect((focus?.rect.x ?? 0) + (focus?.rect.width ?? 0)).toBeCloseTo(right, 5)
        expect((phone.width / (right - left)) * HEX_WIDTH).toBeLessThan(37)
    })

    it('rests when a turn opens and whenever the picks change, and stops after a move by hand', () => {
        const follow = new FloorFollow()
        expect(follow.follow({ turn: '1-dana', picks: [] })).toBe('rest')
        expect(follow.follow({ turn: '1-dana', picks: [TOLEDO] })).toBe('rest')
        expect(follow.follow({ turn: '1-dana', picks: [TOLEDO] })).toBeUndefined()
        expect(follow.follow({ turn: '1-dana', picks: [TOLEDO, MADRID_SOUTH] })).toBe('rest')
        expect(follow.follow({ turn: '1-dana', picks: [] })).toBe('rest')
        follow.moveByHand()
        expect(follow.follow({ turn: '1-dana', picks: [PORTO] })).toBeUndefined()
        expect(follow.follow({ turn: '1-rhys', picks: [] })).toBe('rest')
        expect(follow.follow({ turn: '1-rhys', picks: [PORTO] })).toBe('rest')
    })

    it('paints the ground as far as the frame reaches at its smallest zoom, and no further', () => {
        const wide = groundReach({ width: 1600, height: 684 })
        const scale = 684 / BOARD.height
        expect(wide.width).toBeGreaterThanOrEqual(1600 / scale)
        expect(wide.width).toBeLessThan(1600 / scale + 20)
        expect(wide.height).toBeGreaterThanOrEqual(BOARD.height)
        const tall = groundReach(phone)
        const phoneScale = phone.width / BOARD.width
        expect(tall.height).toBeGreaterThanOrEqual(phone.height / phoneScale)
    })
})
