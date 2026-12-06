import { describe, expect, it } from 'vitest'
import { IBERIAN_MAP } from '@tabletop/iberian-railways'
import { LAND_OUTLINES } from '$lib/data/coast.js'
import { BOARD, HEX_RADIUS, fromGrid, hexBox, overlaps } from './boardGeometry.js'
import { CONTROL_BAR, GEO_NAMES, onLand } from './seaNames.js'

const HEX_BOXES = IBERIAN_MAP.hexes.map((hex) => ({ hexId: hex.id, box: hexBox(hex.id) }))

describe('the atlas look’s geography names', () => {
    it('names the seas round the peninsula and the land beyond it', () => {
        expect(GEO_NAMES.map((name) => name.text).toSorted()).toEqual(
            [
                'Atlantic Ocean',
                'Bay of Biscay',
                'Mediterranean Sea',
                'France',
                'Balearic Islands'
            ].toSorted()
        )
    })

    it('keeps every name off every hex, the shore and the control bar, inside the board', () => {
        for (const { text, box } of GEO_NAMES) {
            expect(
                HEX_BOXES.filter((hex) => overlaps(hex.box, box)).map((hex) => hex.hexId),
                text
            ).toEqual([])
            expect(overlaps(CONTROL_BAR, box), text).toBe(false)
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
            expect(box.y).toBeGreaterThanOrEqual(0)
            expect(box.y + box.height).toBeLessThanOrEqual(BOARD.height)
        }
    })

    it('sets a sea’s name on the sea and a land’s name on its land', () => {
        for (const { text, on, box } of GEO_NAMES) {
            const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
            expect(onLand(middle), text).toBe(on === 'land')
        }
    })

    it('draws every hex on land or on the shore, so no hex sits out at sea in the atlas', () => {
        const shore = LAND_OUTLINES.flat().map(fromGrid)
        const outAtSea = IBERIAN_MAP.hexes.filter((hex) => {
            const box = hexBox(hex.id)
            const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
            const fromShore = Math.min(
                ...shore.map((point) => Math.hypot(point.x - centre.x, point.y - centre.y))
            )
            return !onLand(centre) && fromShore > HEX_RADIUS / 2
        })
        expect(outAtSea.map((hex) => hex.id)).toEqual([])
    })
})
