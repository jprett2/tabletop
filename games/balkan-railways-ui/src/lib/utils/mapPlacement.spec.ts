import { describe, expect, it } from 'vitest'
import { BALKAN_MAP } from '@tabletop/balkan-railways'
import { LAND_OUTLINES } from '$lib/data/coast.js'
import { BOARD, HEX_WIDTH, fromGrid, hexBox, overlaps } from './boardGeometry.js'
import { awardsPanelRect, panelRect } from './marginPanel.js'
import { CONTROL_BAR, SEA_NAMES, onLand } from './seaNames.js'
import {
    FloorFollow,
    floorScale,
    groundReach,
    hexesInView,
    restingFocus,
    restsAtFloor
} from './viewFocus.js'

const HEX_BOXES = BALKAN_MAP.hexes.map((hex) => ({ hexId: hex.id, box: hexBox(hex.id) }))

describe('the margin panel', () => {
    it('covers no hex, with or without the Orient Express row, so it covers none at any zoom or look', () => {
        for (const claimed of [false, true]) {
            const panel = panelRect(claimed)
            expect(
                HEX_BOXES.filter(({ box }) => overlaps(box, panel)).map(({ hexId }) => hexId)
            ).toEqual([])
            expect(panel.y + panel.height).toBeLessThanOrEqual(BOARD.height)
            expect(panel.x).toBeGreaterThanOrEqual(0)
        }
    })

    it('holds the seven awards at the end in the same corner, covering no hex', () => {
        const panel = awardsPanelRect()
        expect(
            HEX_BOXES.filter(({ box }) => overlaps(box, panel)).map(({ hexId }) => hexId)
        ).toEqual([])
        expect(panel.y + panel.height).toBeLessThanOrEqual(BOARD.height)
        expect(panel.x).toBeGreaterThanOrEqual(0)
    })
})

describe('the atlas look’s sea names', () => {
    it('names the Adriatic, Black and Aegean Seas', () => {
        expect(SEA_NAMES.map((name) => name.text)).toEqual([
            'Adriatic Sea',
            'Black Sea',
            'Aegean Sea'
        ])
    })

    it('keeps every name off every hex, the land, the shore, the margin panel and the control bar, inside the board', () => {
        for (const { text, box } of SEA_NAMES) {
            expect(
                HEX_BOXES.filter((hex) => overlaps(hex.box, box)).map((hex) => hex.hexId),
                text
            ).toEqual([])
            expect(overlaps(panelRect(true), box), text).toBe(false)
            expect(overlaps(awardsPanelRect(), box), text).toBe(false)
            expect(overlaps(CONTROL_BAR, box), text).toBe(false)
            const corners = [
                { x: box.x, y: box.y },
                { x: box.x + box.width, y: box.y + box.height },
                { x: box.x + box.width / 2, y: box.y + box.height / 2 }
            ]
            expect(corners.some(onLand), text).toBe(false)
            const shoreInside = LAND_OUTLINES.flat()
                .map(fromGrid)
                .filter(
                    ({ x, y }) =>
                        x >= box.x &&
                        x <= box.x + box.width &&
                        y >= box.y &&
                        y <= box.y + box.height
                )
            expect(shoreInside, text).toEqual([])
            expect(box.x).toBeGreaterThanOrEqual(0)
            expect(box.x + box.width).toBeLessThanOrEqual(BOARD.width)
        }
    })

    it('draws every hex on land or by the shore, so no hex sits out at sea in the atlas', () => {
        const atSea = BALKAN_MAP.hexes.filter((hex) => {
            const box = hexBox(hex.id)
            return !onLand({ x: box.x + box.width / 2, y: box.y + box.height / 2 })
        })
        expect(atSea.length).toBeLessThan(BALKAN_MAP.hexes.length / 20)
    })
})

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
})
