import { describe, expect, it } from 'vitest'
import { HexKind, MAP_HEXES, mapHex, neighboringHexes } from '@tabletop/texas-pacific'
import { COAST, GULF_NAME } from '$lib/data/geography.js'
import { BOARD_HEIGHT, BOARD_WIDTH, HEX_RADIUS, centerOf, hexCenter } from './boardGeometry.js'
import {
    COIN_RADIUS,
    COST_TAG,
    TAG_SHIFT,
    coinCentres,
    hexMarks,
    ranchMarkerPlace
} from './hexLayout.js'
import { figureWidth } from '$lib/fonts/figureMetrics.js'
import {
    NAME_TAG_SIZE,
    buildTag,
    nameBaseline,
    nameFontSize,
    nameLines,
    namePrinted,
    nameRoom,
    nameTagWidth,
    nameTagged,
    pickLabel
} from './mapLabels.js'

const INNER_RADIUS = (Math.sqrt(3) / 2) * HEX_RADIUS

// Whether a point lies inside a flat-top hexagon of the radius, centred on the origin.
function insideHex(x: number, y: number, radius: number): boolean {
    return (
        Math.abs(y) <= INNER_RADIUS * (radius / HEX_RADIUS) &&
        Math.sqrt(3) * Math.abs(x) + Math.abs(y) <= Math.sqrt(3) * radius
    )
}

describe('the board', () => {
    it('places all 139 hexes in 17 flat-top columns, every neighbour one row apart', () => {
        expect(MAP_HEXES).toHaveLength(139)
        for (const hex of MAP_HEXES) {
            for (const neighbour of neighboringHexes(hex.id)) {
                const a = hexCenter(hex)
                const b = centerOf(neighbour)
                expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(2 * INNER_RADIUS, 6)
            }
        }
        expect(BOARD_WIDTH).toBeCloseTo(1080)
        expect(BOARD_HEIGHT).toBeCloseTo(802.1, 1)
    })
})

describe('the Gulf coast', () => {
    it('touches no hex: every point of the shore lies outside every hex', () => {
        for (const [x, y] of COAST) {
            for (const hex of MAP_HEXES) {
                const centre = hexCenter(hex)
                expect(Math.hypot(x - centre.x, y - centre.y)).toBeGreaterThan(0.98 * HEX_RADIUS)
            }
        }
    })

    it('runs below Corpus Christi, Galveston and New Orleans', () => {
        for (const id of ['corpus-christi', 'galveston', 'new-orleans']) {
            const centre = centerOf(id)
            const below = COAST.filter(([x]) => Math.abs(x - centre.x) < 20)
            expect(below.length).toBeGreaterThan(0)
            expect(below.every(([, y]) => y > centre.y)).toBe(true)
        }
    })

    it('letters the Gulf’s name in open water, on no hex', () => {
        const width = GULF_NAME.text.length * GULF_NAME.fontSize * 0.5
        const box = {
            left: GULF_NAME.x - width / 2,
            right: GULF_NAME.x + width / 2,
            top: GULF_NAME.y - GULF_NAME.fontSize,
            bottom: GULF_NAME.y + GULF_NAME.fontSize * 0.3
        }
        for (const hex of MAP_HEXES) {
            const centre = hexCenter(hex)
            const dx = Math.max(box.left - centre.x, 0, centre.x - box.right)
            const dy = Math.max(box.top - centre.y, 0, centre.y - box.bottom)
            expect(Math.hypot(dx, dy)).toBeGreaterThan(HEX_RADIUS)
        }
        const shoreAbove = COAST.filter(([x]) => x >= box.left && x <= box.right)
        expect(shoreAbove.every(([, y]) => y < box.top)).toBe(true)
    })
})

describe('the cubes in a hex', () => {
    const kinds = [
        mapHex('austin'),
        mapHex('dallas'),
        mapHex('galveston'),
        MAP_HEXES.find((hex) => hex.kind === HexKind.Ranch),
        MAP_HEXES.find((hex) => hex.kind === HexKind.Plain),
        MAP_HEXES.find((hex) => hex.kind === HexKind.West)
    ]

    it('never overlap, stay inside the hex and keep their size, for one to five', () => {
        for (const hex of kinds) {
            if (!hex) throw Error('A hex of each kind')
            for (let count = 1; count <= 5; count++) {
                for (const marker of [false, true]) {
                    for (const shift of [0, TAG_SHIFT]) {
                        const { cubes } = hexMarks(hex, count, marker, shift)
                        expect(cubes).toHaveLength(count)
                        for (const cube of cubes) {
                            expect(cube.size).toBeGreaterThanOrEqual(12)
                            for (const [cx, cy] of [
                                [cube.x, cube.y],
                                [cube.x + cube.size, cube.y],
                                [cube.x, cube.y + cube.size],
                                [cube.x + cube.size, cube.y + cube.size]
                            ]) {
                                expect(insideHex(cx, cy, HEX_RADIUS - 1)).toBe(true)
                            }
                        }
                        for (const [i, a] of cubes.entries()) {
                            for (const b of cubes.slice(i + 1)) {
                                const apart =
                                    a.x + a.size <= b.x ||
                                    b.x + b.size <= a.x ||
                                    a.y + a.size <= b.y ||
                                    b.y + b.size <= a.y
                                expect(apart).toBe(true)
                            }
                        }
                    }
                }
            }
        }
    })

    it('are drawn 15 across for up to three, 13 for four and 12 for five', () => {
        const hex = mapHex('austin')
        expect(hexMarks(hex, 3, false).cubes.map((cube) => cube.size)).toEqual([15, 15, 15])
        expect(hexMarks(hex, 4, false).cubes.map((cube) => cube.size)).toEqual([13, 13, 13, 13])
        expect(hexMarks(hex, 5, false).cubes.map((cube) => cube.size)).toEqual([12, 12, 12, 12, 12])
    })

    it('sit clear of a pick’s cost tag once moved aside for it, up to two cubes', () => {
        for (const hex of [mapHex('austin'), mapHex('galveston'), mapHex('dallas')]) {
            for (let count = 1; count <= 2; count++) {
                const { cubes } = hexMarks(hex, count, false, TAG_SHIFT)
                for (const cube of cubes) {
                    const clear =
                        cube.x + cube.size <= COST_TAG.x ||
                        cube.y + cube.size <= COST_TAG.y ||
                        cube.y >= COST_TAG.y + COST_TAG.height
                    expect(clear).toBe(true)
                }
            }
        }
    })
})

describe('the coins and the Ranch marker', () => {
    it('give a city one coin per printed dollar and a ranch one', () => {
        expect(coinCentres(mapHex('austin'))).toHaveLength(1)
        expect(coinCentres(mapHex('dallas'))).toHaveLength(2)
        const ranch = MAP_HEXES.find((hex) => hex.kind === HexKind.Ranch)
        if (!ranch) throw Error('A ranch')
        expect(coinCentres(ranch)).toHaveLength(1)
        expect(coinCentres(mapHex('galveston'))).toHaveLength(0)
        for (const coin of coinCentres(mapHex('dallas'))) {
            expect(Math.hypot(coin.x, coin.y) + COIN_RADIUS).toBeLessThan(INNER_RADIUS)
        }
    })

    it('draw the marker smaller and higher once a railroad stands on the ranch', () => {
        expect(ranchMarkerPlace(false)).toEqual({ y: 3, radius: 11 })
        expect(ranchMarkerPlace(true)).toEqual({ y: -5, radius: 9 })
    })
})

describe('the names on the map', () => {
    it('fit every city’s name inside its centre as the map’s face sets it', () => {
        const cities = MAP_HEXES.filter((hex) => hex.kind === HexKind.City && hex.name)
        expect(cities.length).toBeGreaterThan(20)
        const overflowing = cities.flatMap((hex) => {
            const lines = nameLines(hex.name ?? '')
            const size = nameFontSize(lines)
            return lines.flatMap((line, index) => {
                const width = figureWidth(line, size)
                const room = nameRoom(nameBaseline(lines, index))
                return width <= room ? [] : [`${line} ${width.toFixed(1)} > ${room.toFixed(1)}`]
            })
        })
        expect(overflowing).toEqual([])
    })

    it('fit each start city’s name and its railroad’s short name inside its centre', () => {
        const starts = MAP_HEXES.filter((hex) => hex.kind === HexKind.StartCity)
        expect(starts).toHaveLength(4)
        for (const hex of starts) {
            expect(figureWidth(hex.name ?? '', 9.5), hex.name).toBeLessThanOrEqual(nameRoom(-2))
            expect(figureWidth('KATY', 12.5)).toBeLessThanOrEqual(nameRoom(-13))
        }
    })

    it('set a name smaller only where it would run past its centre', () => {
        expect(nameFontSize(['Austin'])).toBe(12.5)
        expect(nameFontSize(['Corpus', 'Christi'])).toBe(11.5)
        expect(nameFontSize(['Albuquerque'])).toBeLessThan(11.5)
        expect(nameFontSize(['Albuquerque'])).toBeGreaterThanOrEqual(9.5)
    })

    it('size the name tag to its name as the map’s face sets it, with room either side', () => {
        for (const name of ['Austin', 'Oklahoma City', 'Corpus Christi']) {
            const width = figureWidth(name, NAME_TAG_SIZE)
            expect(nameTagWidth(name)).toBeGreaterThanOrEqual(width + 18)
            expect(nameTagWidth(name)).toBeLessThan(width + 19)
        }
    })

    it('split a long name at its first space', () => {
        expect(nameLines('Austin')).toEqual(['Austin'])
        expect(nameLines('Corpus Christi')).toEqual(['Corpus', 'Christi'])
        expect(nameLines('Oklahoma City')).toEqual(['Oklahoma', 'City'])
    })

    it('print a city’s name until its first cube, then tag it', () => {
        const austin = mapHex('austin')
        expect(namePrinted(austin, 0)).toBe(true)
        expect(nameTagged(austin, 0)).toBe(false)
        expect(namePrinted(austin, 1)).toBe(false)
        expect(nameTagged(austin, 1)).toBe(true)
        expect(namePrinted(mapHex('galveston'), 0)).toBe(false)
        expect(nameTagged(mapHex('galveston'), 2)).toBe(false)
    })

    it('tag a build with its cost only, and name a pick by its hex', () => {
        expect(buildTag(4)).toBe('$4')
        expect(pickLabel(mapHex('austin'), 2)).toBe('Austin $2')
        const ranch = MAP_HEXES.find((hex) => hex.kind === HexKind.Ranch)
        if (!ranch) throw Error('A ranch')
        expect(pickLabel(ranch)).toBe('Ranch')
    })
})
