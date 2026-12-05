import { describe, expect, it } from 'vitest'
import type { HexId } from '@tabletop/balkan-railways'
import { HEX } from '$lib/testing/sessionHarness.js'
import { placeCubes } from './trackDrawing.js'
import { badgeAt, railwayShape } from './routeMarks.js'

const cubes = new Map<HexId, { playerId: string; staged: boolean }[]>([
    [
        HEX.trieste,
        [
            { playerId: 'dana', staged: false },
            { playerId: 'rhys', staged: false }
        ]
    ],
    [HEX.ljubljana, [{ playerId: 'dana', staged: false }]],
    [HEX.plainLjubljanaZagreb, [{ playerId: 'dana', staged: false }]],
    [HEX.zagreb, [{ playerId: 'rhys', staged: false }]]
])

describe('the route picker’s marks', () => {
    it('draws a railway’s shape from its own cubes and links only', () => {
        const placed = placeCubes(cubes)
        const shape = railwayShape(placed, {
            playerId: 'dana',
            hexIds: [HEX.trieste, HEX.ljubljana, HEX.plainLjubljanaZagreb]
        })
        expect(shape.cubes).toHaveLength(3)
        expect(shape.links).toHaveLength(2)
        expect(shape.links.every((link) => link.playerId === 'dana')).toBe(true)
        const rhys = railwayShape(placed, { playerId: 'rhys', hexIds: [HEX.trieste] })
        expect(rhys.cubes).toHaveLength(1)
        expect(rhys.links).toEqual([])
    })

    it('puts a picked railway’s number on its middle cube from west to east', () => {
        const placed = placeCubes(cubes)
        const shape = railwayShape(placed, {
            playerId: 'dana',
            hexIds: [HEX.plainLjubljanaZagreb, HEX.trieste, HEX.ljubljana]
        })
        const middle = placed.find(
            (cube) => cube.playerId === 'dana' && cube.hexId === HEX.ljubljana
        )
        expect(badgeAt(shape)).toEqual(middle?.center)
        expect(badgeAt({ cubes: [], links: [] })).toBeUndefined()
    })
})
