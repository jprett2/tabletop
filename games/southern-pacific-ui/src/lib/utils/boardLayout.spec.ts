import { describe, expect, it } from 'vitest'
import { SP_MAP } from '@tabletop/southern-pacific'
import { BOARD, linkMidpoint, linkPickBox, PICK_RING } from './boardLayout.js'

describe('the board', () => {
    it('spans every city with room for names on either side', () => {
        for (const city of SP_MAP.cities) {
            expect(city.x - BOARD.x).toBeGreaterThanOrEqual(70)
            expect(BOARD.x + BOARD.width - city.x).toBeGreaterThanOrEqual(90)
            expect(city.y - BOARD.y).toBeGreaterThanOrEqual(40)
            expect(BOARD.y + BOARD.height - city.y).toBeGreaterThanOrEqual(40)
        }
    })

    it('puts a link’s box halfway between its two cities', () => {
        const houston = SP_MAP.city('houston')
        const beaumont = SP_MAP.city('beaumont')
        expect(linkMidpoint('beaumont~houston')).toEqual({
            x: (houston.x + beaumont.x) / 2,
            y: (houston.y + beaumont.y) / 2
        })
    })

    it('gives a pick the box of its ring and the tag above it', () => {
        const middle = linkMidpoint('beaumont~houston')
        const box = linkPickBox('beaumont~houston')
        expect(box.x).toBeLessThanOrEqual(middle.x - PICK_RING / 2)
        expect(box.x + box.width).toBeGreaterThanOrEqual(middle.x + PICK_RING / 2)
        expect(box.y).toBeLessThan(middle.y - PICK_RING / 2)
        expect(box.y + box.height).toBeGreaterThanOrEqual(middle.y + PICK_RING / 2)
    })
})
