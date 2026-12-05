import { describe, expect, it } from 'vitest'
import { BoardMap } from '../data/boardMap.js'
import type { Railway } from '../model/gameState.js'
import { FIXTURE_MAP, FX, trackOf } from '../testing/fixtureMap.js'
import { railwaysOf } from './railways.js'
import { cityCounts, longestRun } from './railwayCounts.js'

function railway(...hexIds: Railway['hexIds']): Railway {
    return { playerId: 'dana', hexIds }
}

describe('the longest run (rules-interpretations.md, Longest run)', () => {
    it('counts every cube of a straight line', () => {
        const line = railway(FX.alba, FX.plainAlbaBrena, FX.brena, FX.hillsBrenaCorvo, FX.corvo)
        expect(longestRun(FIXTURE_MAP, line)).toBe(5)
    })

    it('leaves a branch out: a Y counts its longest way through', () => {
        // Arms from Dravo to the north-west (two cubes), south-west (two) and east (one).
        const y = railway(
            FX.alba,
            FX.plainAlbaBrena,
            FX.dravo,
            FX.fara,
            FX.plainSouth,
            FX.plainBrenaDravo
        )
        expect(longestRun(FIXTURE_MAP, y)).toBe(5)
    })

    it('goes once round a loop, each cube once', () => {
        // A line with a cube beside both Brena and the hills east of it, closing a triangle.
        const loop = railway(
            FX.alba,
            FX.plainAlbaBrena,
            FX.brena,
            FX.hillsBrenaCorvo,
            FX.corvo,
            FX.plainBrenaDravo
        )
        expect(longestRun(FIXTURE_MAP, loop)).toBe(6)
    })

    it('measures each of a player’s railways on its own, so two may tie', () => {
        const track = trackOf(
            [FX.alba, 'dana'],
            [FX.plainAlbaBrena, 'dana'],
            [FX.brena, 'dana'],
            [FX.elm, 'dana'],
            [FX.hillsElm, 'dana'],
            [FX.plainSouth, 'dana']
        )
        const railways = railwaysOf(FIXTURE_MAP, track, 'dana')
        expect(railways).toHaveLength(2)
        expect(railways.map((each) => longestRun(FIXTURE_MAP, each))).toEqual([3, 3])
    })

    it('counts a single cube as a run of one', () => {
        expect(longestRun(FIXTURE_MAP, railway(FX.approachWest))).toBe(1)
    })

    it('finds the longest way through a railway packed into a block of hexes', () => {
        // Every hex of the fixture's first two rows west of the Approaches: twelve cubes.
        const block = railway(
            FX.trieste,
            FX.plainNorthWest,
            FX.alba,
            FX.plainAlbaBrena,
            FX.brena,
            FX.hillsBrenaCorvo,
            FX.corvo,
            FX.plainWest,
            FX.mountain,
            FX.plainAlbaFara,
            FX.dravo,
            FX.plainBrenaDravo
        )
        expect(longestRun(FIXTURE_MAP, block)).toBe(12)
    })
})

describe('the city counts (rules-interpretations.md, City awards)', () => {
    it('counts the Towns, Minor Cities and Major Cities a railway holds a cube in', () => {
        const line = railway(FX.alba, FX.plainAlbaBrena, FX.brena, FX.hillsBrenaCorvo, FX.corvo)
        expect(cityCounts(FIXTURE_MAP, line)).toEqual({
            towns: 1,
            'minor-cities': 1,
            'major-cities': 1
        })
    })

    it('counts no Trieste, Approach or Major Capital', () => {
        const route = railway(FX.trieste, FX.dravo, FX.approachWest, FX.fara, FX.elm)
        expect(cityCounts(FIXTURE_MAP, route)).toEqual({
            towns: 2,
            'minor-cities': 0,
            'major-cities': 0
        })
    })

    it('counts one Major City on a railway through three Major Capitals and one Major City', () => {
        const capitals = new BoardMap({
            hexes: [
                { id: 'hex.0-0', kind: 'major-capital', name: 'Ardo' },
                { id: 'hex.0-2', kind: 'major-capital', name: 'Belo' },
                { id: 'hex.0-4', kind: 'major-capital', name: 'Cimo' },
                { id: 'hex.0-6', kind: 'major-city', name: 'Duro' }
            ]
        })
        const line = railway('hex.0-0', 'hex.0-2', 'hex.0-4', 'hex.0-6')
        expect(cityCounts(capitals, line)).toEqual({
            towns: 0,
            'minor-cities': 0,
            'major-cities': 1
        })
        expect(longestRun(capitals, line)).toBe(4)
    })
})
