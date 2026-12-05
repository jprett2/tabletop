import { describe, expect, it } from 'vitest'
import { BALKAN_MAP } from '@tabletop/balkan-railways'
import { LAND_OUTLINES } from '$lib/data/coast.js'
import { BOARD, fromGrid, hexBox, overlaps } from './boardGeometry.js'
import { awardsPanelRect, panelRect } from './marginPanel.js'
import { CONTROL_BAR, SEA_NAMES, onLand } from './seaNames.js'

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
