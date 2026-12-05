import { describe, expect, it } from 'vitest'
import { HexOrientation } from '@tabletop/common'
import {
    badgeBox,
    cubeBoxes,
    cubeFootprint,
    insideHex,
    MOST_CUBES,
    nameBox,
    nameLines,
    rectCorners,
    rectsOverlap,
    type HexFace
} from './hexLayout.js'

const ORIENTATIONS = [HexOrientation.Flat, HexOrientation.Pointy] as const
// Long city names from both boards, and short ones.
const NAMES = ['Clermont-Ferrand', 'La Rochelle', 'Strasbourg', 'Perpignan', 'Marseille', 'Pau']

describe('where things sit inside a hex', () => {
    for (const orientation of ORIENTATIONS) {
        for (const face of ['city', 'plain'] as const satisfies readonly HexFace[]) {
            it(`keeps every cube of a ${face} hex inside it and apart from the others (${orientation})`, () => {
                for (let count = 1; count <= MOST_CUBES[face]; count++) {
                    const boxes = cubeBoxes(face, count)
                    expect(boxes).toHaveLength(count)
                    for (const [index, box] of boxes.entries()) {
                        const footprint = cubeFootprint(box)
                        for (const corner of rectCorners(footprint)) {
                            expect(insideHex(orientation, corner, 1), `${face} ${count}`).toBe(true)
                        }
                        for (const other of boxes.slice(index + 1)) {
                            expect(rectsOverlap(footprint, cubeFootprint(other))).toBe(false)
                        }
                    }
                }
            })
        }

        it(`keeps a city's cube clear of its badge and name, and the name inside the hex (${orientation})`, () => {
            const [cube] = cubeBoxes('city', 1)
            const footprint = cubeFootprint(cube)
            expect(rectsOverlap(footprint, badgeBox())).toBe(false)
            for (const name of NAMES) {
                for (const line of nameLines(orientation, name)) {
                    const box = nameBox(line)
                    expect(rectsOverlap(footprint, box), name).toBe(false)
                    expect(rectsOverlap(badgeBox(), box), name).toBe(false)
                    for (const corner of rectCorners(box)) {
                        expect(insideHex(orientation, corner), `${name} ${line.text}`).toBe(true)
                    }
                }
            }
        })
    }

    it('splits a long name over two lines, at its space or hyphen, and keeps a short one whole', () => {
        expect(nameLines(HexOrientation.Flat, 'Clermont-Ferrand').map((line) => line.text)).toEqual(
            ['Clermont-', 'Ferrand']
        )
        expect(nameLines(HexOrientation.Flat, 'La Rochelle').map((line) => line.text)).toEqual([
            'La',
            'Rochelle'
        ])
        expect(nameLines(HexOrientation.Pointy, 'Lyon').map((line) => line.text)).toEqual(['Lyon'])
    })

    it('holds no cube in Paris, one in a city and two in a rural hex or suburb', () => {
        expect(MOST_CUBES).toEqual({ paris: 0, city: 1, plain: 2 })
        expect(cubeBoxes('paris', 1)).toEqual([])
    })
})
