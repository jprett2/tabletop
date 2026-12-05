import { describe, expect, it } from 'vitest'
import { BOARD, HEX_WIDTH, hexBox } from './boardGeometry.js'
import {
    FloorFollow,
    floorScale,
    groundReach,
    hexesInView,
    restingFocus,
    restsAtFloor
} from './viewFocus.js'

describe('the view', () => {
    const desktop = { width: 920, height: 684 }
    const phone = { width: 339, height: 520 }

    it('shows the whole board on a desktop frame, with hexes at about 41 px at 1280 × 900', () => {
        expect(restsAtFloor(desktop)).toBe(false)
        expect(restingFocus(desktop, { picks: [], railways: [] })).toBeUndefined()
        const scale = Math.min(desktop.width / BOARD.width, desktop.height / BOARD.height)
        expect(scale * HEX_WIDTH).toBeGreaterThan(40)
    })

    it('rests a phone’s 520 px frame with the board’s full height in it at no less than 37 px a hex', () => {
        expect(restsAtFloor(phone)).toBe(true)
        const scale = floorScale(phone)
        expect(scale * HEX_WIDTH).toBeGreaterThanOrEqual(37)
        expect(BOARD.height * scale).toBeGreaterThanOrEqual(phone.height)
        expect(BOARD.height * scale).toBeLessThan(phone.height + 20)
    })

    it('centres a phone on the player’s railways, or on the picks nearest them', () => {
        const railways = ['hex.3-1', 'hex.3-3'] as const
        const onRailways = restingFocus(phone, { picks: [], railways: [...railways] })
        const centre =
            hexBox('hex.3-1').x + (hexBox('hex.3-3').x + HEX_WIDTH - hexBox('hex.3-1').x) / 2
        expect(onRailways?.rect.x).toBeCloseTo(centre - 0.5, 0)
        const onPicks = restingFocus(phone, { picks: ['hex.12-40'], railways: [...railways] })
        expect(onPicks?.rect.x).toBeCloseTo(hexBox('hex.12-40').x + HEX_WIDTH / 2 - 0.5, 0)
        expect(onPicks?.maxScale).toBe(floorScale(phone))
    })

    it('moves to rest when a turn opens, keeps later picks in view, and stops after a move by hand until the next turn', () => {
        const follow = new FloorFollow()
        expect(follow.follow({ turn: '1-dana', picks: [] })).toBe('rest')
        expect(follow.follow({ turn: '1-dana', picks: ['hex.3-1'] })).toBe('keep')
        expect(follow.follow({ turn: '1-dana', picks: ['hex.3-1'] })).toBeUndefined()
        follow.moveByHand()
        expect(follow.follow({ turn: '1-dana', picks: ['hex.3-3'] })).toBeUndefined()
        expect(follow.follow({ turn: '1-rhys', picks: [] })).toBe('rest')
        expect(follow.follow({ turn: '1-rhys', picks: ['hex.3-3'] })).toBe('keep')
    })

    it('knows whether hexes lie whole in the part of the board shown', () => {
        const box = hexBox('hex.3-1')
        expect(
            hexesInView(['hex.3-1'], { x: box.x, y: box.y, width: box.width, height: box.height })
        ).toBe(true)
        expect(
            hexesInView(['hex.3-1'], {
                x: box.x + 1,
                y: box.y,
                width: box.width,
                height: box.height
            })
        ).toBe(false)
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
        expect(tall.y).toBeLessThan(0)
        expect(tall.y + tall.height).toBeGreaterThan(phone.height / phoneScale)
    })

    it('rests on the board’s centre with no railway and no pick', () => {
        const focus = restingFocus(phone, { picks: [], railways: [] })
        expect(focus?.rect.x).toBeCloseTo(BOARD.x + BOARD.width / 2 - 0.5, 5)
        expect(focus?.rect.y).toBeCloseTo(BOARD.y + BOARD.height / 2 - 0.5, 5)
    })

    it('centres on the picks nearest the railways that fit the frame together, leaving the far ones', () => {
        const near = ['hex.3-5', 'hex.4-6'] as const
        const focus = restingFocus(phone, { picks: [...near, 'hex.12-40'], railways: ['hex.3-1'] })
        const boxes = near.map(hexBox)
        const left = Math.min(...boxes.map((box) => box.x))
        const right = Math.max(...boxes.map((box) => box.x + box.width))
        expect(focus?.rect.x).toBeCloseTo((left + right) / 2 - 0.5, 5)
    })
})
