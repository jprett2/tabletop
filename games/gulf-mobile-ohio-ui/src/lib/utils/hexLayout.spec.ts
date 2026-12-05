import { describe, expect, it } from 'vitest'
import { BOARD_MAPS, MAP_IDS } from '@tabletop/gulf-mobile-ohio'
import { largeFixtureBoardFor } from '@tabletop/gulf-mobile-ohio/testing'
import { mapTextWidth } from '$lib/fonts/mapMetrics.js'
import { HEX_HALF_HEIGHT, HEX_RADIUS, insideHex } from './boardGeometry.js'
import {
    CUBE_ZONE,
    DISC,
    NAME,
    PILL,
    cityCubeBoxes,
    nameFit,
    pillBoxes,
    ruralCubeBox,
    type CubeBox
} from './hexLayout.js'

const COUNTS = Array.from({ length: 12 }, (_, index) => index + 1)

function corners(box: CubeBox) {
    return [
        { x: box.x, y: box.y },
        { x: box.x + box.size, y: box.y },
        { x: box.x, y: box.y + box.size },
        { x: box.x + box.size, y: box.y + box.size }
    ]
}

function overlap(a: CubeBox, b: CubeBox): boolean {
    return a.x < b.x + b.size && b.x < a.x + a.size && a.y < b.y + b.size && b.y < a.y + a.size
}

describe('cubes in a hex', () => {
    it('puts one cube in the middle of a rural hex', () => {
        const box = ruralCubeBox()
        expect(box.x + box.size / 2).toBeCloseTo(0)
        expect(box.y + box.size / 2).toBeCloseTo(0)
        expect(corners(box).every((corner) => insideHex(corner))).toBe(true)
    })

    it.each([false, true])(
        'lays every count of a city’s cubes inside the hex without overlap (the "2" disc: %s)',
        (twoVp) => {
            for (const count of COUNTS) {
                const boxes = cityCubeBoxes(count, { twoVp })
                expect(boxes).toHaveLength(count)
                for (const box of boxes) {
                    expect(corners(box).every((corner) => insideHex(corner))).toBe(true)
                }
                for (const [index, box] of boxes.entries()) {
                    for (const other of boxes.slice(index + 1)) {
                        expect(overlap(box, other)).toBe(false)
                    }
                }
            }
        }
    )

    it.each([false, true])(
        'keeps a city’s cubes clear of its name, its pills and its "2" disc (the disc: %s)',
        (twoVp) => {
            const nameTop = NAME.y - NAME.capHeight * NAME.fontSize
            const pillBottom = PILL.top + PILL.height
            const disc = {
                x: DISC.x - DISC.r,
                y: DISC.y - DISC.r,
                size: 2 * DISC.r
            }
            for (const count of COUNTS) {
                for (const box of cityCubeBoxes(count, { twoVp })) {
                    expect(box.y + box.size).toBeLessThanOrEqual(nameTop)
                    expect(box.y).toBeGreaterThanOrEqual(pillBottom)
                    if (twoVp) {
                        expect(overlap(box, disc)).toBe(false)
                    }
                }
            }
        }
    )

    it('draws a city’s cubes smaller only as more railroads arrive', () => {
        const sizes = COUNTS.map((count) => cityCubeBoxes(count, { twoVp: false })[0].size)
        for (const [index, size] of sizes.entries()) {
            expect(size).toBeLessThanOrEqual(sizes[index - 1] ?? size)
        }
        expect(sizes[0]).toBe(15)
        expect(sizes[1]).toBe(15)
    })

    it('keeps the zone the cubes sit in between the pills and the name', () => {
        expect(CUBE_ZONE.top).toBeGreaterThanOrEqual(PILL.top + PILL.height)
        expect(CUBE_ZONE.bottom).toBeLessThanOrEqual(NAME.y - NAME.capHeight * NAME.fontSize)
        expect(PILL.top).toBeLessThan(-HEX_HALF_HEIGHT)
        expect(PILL.top + PILL.height).toBeGreaterThan(-HEX_HALF_HEIGHT)
    })
})

describe('a city’s labels', () => {
    it('squeezes a long name to the hex’s width and leaves a short one as it is', () => {
        expect(nameFit('City 01').textLength).toBeUndefined()
        const long = nameFit('Chattanooga Junction')
        expect(long.textLength).toBe(NAME.maxWidth)
        expect(NAME.maxWidth).toBeLessThan(2 * HEX_RADIUS)
    })

    // Measured in the map's own face (Roboto Condensed bold), not an average letter: a name is
    // squeezed exactly when its real width runs past the room.
    it('squeezes a name only when its width in the map’s face runs past the room, on every board', () => {
        const names = MAP_IDS.flatMap((mapId) => [
            ...BOARD_MAPS[mapId].cities.map((city) => city.name),
            ...largeFixtureBoardFor(mapId).cities.map((city) => city.name)
        ])
        expect(names.length).toBeGreaterThan(0)
        for (const name of names) {
            const width = mapTextWidth(name, NAME.fontSize)
            expect(nameFit(name).textLength, name).toBe(
                width > NAME.maxWidth ? NAME.maxWidth : undefined
            )
        }
        // "Knoxville" fits in the face's own advances, though nine average letters would not.
        expect(mapTextWidth('Knoxville', NAME.fontSize)).toBeLessThan(NAME.maxWidth)
        expect(9 * 0.5 * NAME.fontSize).toBeGreaterThan(NAME.maxWidth)
        expect(nameFit('Knoxville').textLength).toBeUndefined()
        expect(nameFit('Chattanooga').textLength).toBe(NAME.maxWidth)
    })

    it('lays the pills side by side, centred on the top edge, in the order given', () => {
        const pills = pillBoxes(['V&T', 'SS', 'A&NC'])
        expect(pills.map((pill) => pill.text)).toEqual(['V&T', 'SS', 'A&NC'])
        const left = pills[0].x
        const last = pills[pills.length - 1]
        expect(left + (last.x + last.width - left) / 2).toBeCloseTo(0)
        for (const [index, pill] of pills.entries()) {
            const next = pills[index + 1]
            if (next) expect(next.x).toBeCloseTo(pill.x + pill.width + PILL.gap)
            // Each pill holds its tag as the map's face sets it, with its padding either side.
            expect(pill.width).toBeCloseTo(
                mapTextWidth(pill.text, PILL.fontSize) + 2 * PILL.padding
            )
        }
        expect(pillBoxes([])).toEqual([])
    })
})
