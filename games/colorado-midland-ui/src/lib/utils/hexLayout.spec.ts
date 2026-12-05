import { describe, expect, it } from 'vitest'
import { CITIES, DISTRICTS } from '@tabletop/colorado-midland'
import { mapTextWidth } from '$lib/fonts/mapMetrics.js'
import { HEX_WIDTH } from './boardGeometry.js'
import { BOARD_VIEW } from './pickFocus.js'
import {
    MOST_CUBES,
    badgeBox,
    costTagBox,
    cubeBoxes,
    cubeFootprint,
    insideHex,
    LEGIBLE_NAME_PX,
    NAME_SIZE,
    hexWidthAt,
    nameBox,
    nameLegible,
    nameLines,
    rectCorners,
    rectsOverlap,
    type HexFace
} from './hexLayout.js'

const NAMES = [...CITIES, ...DISTRICTS].map((place) => place.name)
const FACES: HexFace[] = ['named', 'plain', 'pass']

describe('cubes in a hex', () => {
    it.each(FACES)(
        'fit every count a %s hex holds inside the hex, a unit clear of its edge',
        (face) => {
            for (let count = 1; count <= MOST_CUBES[face]; count++) {
                for (const box of cubeBoxes(face, count)) {
                    for (const corner of rectCorners(cubeFootprint(box))) {
                        expect(insideHex(corner, 1), `${face} ${count}`).toBe(true)
                    }
                }
            }
        }
    )

    it.each(FACES)('never overlap one another in a %s hex', (face) => {
        for (let count = 2; count <= MOST_CUBES[face]; count++) {
            const boxes = cubeBoxes(face, count).map(cubeFootprint)
            for (const [index, a] of boxes.entries()) {
                for (const b of boxes.slice(index + 1)) {
                    expect(rectsOverlap(a, b), `${face} ${count}`).toBe(false)
                }
            }
        }
    })

    it('fit three in a city or district hex clear of its name, its value badge and a ring’s cost tag', () => {
        for (const name of NAMES) {
            const cubes = cubeBoxes('named', 3).map(cubeFootprint)
            const marks = [...nameLines(name).map(nameBox), badgeBox(), costTagBox()]
            for (const cube of cubes) {
                for (const mark of marks) {
                    expect(rectsOverlap(cube, mark), name).toBe(false)
                }
            }
        }
    })

    it('draw three cubes in a city or district hex at least a fifth of the hex wide each, legible at desktop scale', () => {
        for (const box of cubeBoxes('named', 3)) {
            expect(box.size).toBeGreaterThanOrEqual(HEX_WIDTH / 5)
        }
    })

    it('draw fewer cubes no smaller than more', () => {
        for (const face of FACES) {
            for (let count = 2; count <= MOST_CUBES[face]; count++) {
                expect(cubeBoxes(face, count)[0].size).toBeLessThanOrEqual(
                    cubeBoxes(face, count - 1)[0].size
                )
            }
        }
    })
})

describe('names in a hex', () => {
    it('fit every city and district name inside its hex, in one or two lines', () => {
        for (const name of NAMES) {
            const lines = nameLines(name)
            expect(lines.length).toBeLessThanOrEqual(2)
            expect(lines.map((line) => line.text).join(' ')).toBe(name)
            for (const line of lines) {
                for (const corner of rectCorners(nameBox(line))) {
                    expect(insideHex(corner, 1), name).toBe(true)
                }
            }
        }
    })

    it('measure each line in the map face’s own advances, so a name is shrunk only when it runs past its room', () => {
        for (const name of NAMES) {
            for (const line of nameLines(name)) {
                expect(line.width, line.text).toBeCloseTo(mapTextWidth(line.text, line.fontSize), 6)
                // A line at the full size needs no shrinking; a shrunk one fills its room.
                const room = hexWidthAt(line.y) - 6
                if (line.fontSize < NAME_SIZE) expect(line.width, line.text).toBeCloseTo(room, 6)
                else expect(line.width, line.text).toBeLessThanOrEqual(room)
            }
        }
    })

    it('keep the name, the badge and the cost tag apart', () => {
        for (const name of NAMES) {
            for (const line of nameLines(name)) {
                expect(rectsOverlap(nameBox(line), badgeBox()), name).toBe(false)
                expect(rectsOverlap(nameBox(line), costTagBox()), name).toBe(false)
            }
        }
        expect(rectsOverlap(badgeBox(), costTagBox())).toBe(false)
        for (const corner of [...rectCorners(badgeBox()), ...rectCorners(costTagBox())]) {
            expect(insideHex(corner, 1)).toBe(true)
        }
    })
})

describe('names at the size they are drawn', () => {
    // The smallest line of a name, on screen, at a view scale.
    function drawnPx(name: string, scale: number): number {
        return Math.min(...nameLines(name).map((line) => line.fontSize)) * scale
    }

    it('leaves every city and district name out at the phone’s rest, where none would reach a legible size', () => {
        const rest = BOARD_VIEW.minRestHexPx / HEX_WIDTH
        for (const name of NAMES) {
            expect(drawnPx(name, rest), name).toBeLessThan(LEGIBLE_NAME_PX)
            expect(nameLegible(name, rest), name).toBe(false)
        }
    })

    it('draws every name at the largest zoom, each line at least the legible size', () => {
        for (const name of NAMES) {
            expect(nameLegible(name, BOARD_VIEW.maxScale), name).toBe(true)
            expect(drawnPx(name, BOARD_VIEW.maxScale), name).toBeGreaterThanOrEqual(LEGIBLE_NAME_PX)
        }
    })

    it('draws a name from the scale its smallest line reaches the legible size, and not below it', () => {
        for (const name of NAMES) {
            const smallest = Math.min(...nameLines(name).map((line) => line.fontSize))
            const from = LEGIBLE_NAME_PX / smallest
            expect(nameLegible(name, from * 1.001), name).toBe(true)
            expect(nameLegible(name, from * 0.98), name).toBe(false)
        }
    })
})
