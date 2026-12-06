import { describe, expect, it } from 'vitest'
import { IBERIAN_MAP } from '../data/iberianMap.js'
import { BoardMap } from '../data/boardMap.js'
import { doubledToAxial, hexCoordinates, type HexId } from '../data/hexes.js'
import type { Railway } from '../model/gameState.js'
import { BK } from '../testing/iberianHexes.js'
import { FIXTURE_MAP, FX, trackOf } from '../testing/fixtureMap.js'
import { railwaysOf } from './railways.js'
import { cityCounts, longestRun } from './railwayCounts.js'

function railway(...hexIds: Railway['hexIds']): Railway {
    return { playerId: 'dana', hexIds }
}

// A railway of a whole supply, 29 cubes, on the Iberian board: `centre` and the hexes nearest it
// that a build may enter and `keep` allows, grown outward from it. Madrid is left out, as one
// railway holds at most one of its hexes.
function blobOnIberianBoard(centre: HexId, keep: (hexId: HexId) => boolean): Railway {
    const hexIds = [centre]
    const reached = new Set(hexIds)
    for (const hexId of hexIds) {
        for (const adjacent of IBERIAN_MAP.adjacentHexIds(hexId)) {
            if (
                hexIds.length < 29 &&
                !reached.has(adjacent) &&
                IBERIAN_MAP.rule(adjacent).capacity > 0 &&
                !IBERIAN_MAP.rule(adjacent).onePerPlayer &&
                keep(adjacent)
            ) {
                reached.add(adjacent)
                hexIds.push(adjacent)
            }
        }
    }
    expect(hexIds).toHaveLength(29)
    return railway(...hexIds)
}

function timedLongestRun(map: BoardMap, each: Railway): { run: number; milliseconds: number } {
    const start = performance.now()
    const run = longestRun(map, each)
    return { run, milliseconds: performance.now() - start }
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
        expect(longestRun(FIXTURE_MAP, railway(FX.outerWest))).toBe(1)
    })

    it('finds the longest way through a railway packed into a block of hexes', () => {
        // Every hex of the fixture's first two rows west of Madrid: twelve cubes.
        const block = railway(
            FX.lisbon,
            FX.plainNorthWest,
            FX.alba,
            FX.plainAlbaBrena,
            FX.brena,
            FX.hillsBrenaCorvo,
            FX.corvo,
            FX.plainWest,
            FX.river,
            FX.plainAlbaFara,
            FX.dravo,
            FX.plainBrenaDravo
        )
        expect(longestRun(FIXTURE_MAP, block)).toBe(12)
    })

    it('measures a whole supply packed around Valladolid on the Iberian board in well under a second', () => {
        const block = blobOnIberianBoard(BK.valladolid, () => true)
        const { run, milliseconds } = timedLongestRun(IBERIAN_MAP, block)
        expect(run).toBe(29)
        expect(milliseconds, `took ${milliseconds.toFixed(1)} ms`).toBeLessThan(100)
    })

    it('measures a whole supply spread with holes on the Iberian board in well under a second', () => {
        // Around the first cube, one hex in five along each row left empty; no path takes in
        // every cube.
        const holed = blobOnIberianBoard(BK.ciudadReal, (hexId) => {
            const { q, r } = doubledToAxial(hexCoordinates(hexId))
            return (q + 2 * r) % 5 !== 0
        })
        const { run, milliseconds } = timedLongestRun(IBERIAN_MAP, holed)
        expect(run).toBe(28)
        expect(milliseconds, `took ${milliseconds.toFixed(1)} ms`).toBeLessThan(100)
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

    it('counts neither Lisbon nor an outer Madrid hex for any city award', () => {
        const route = railway(FX.lisbon, FX.plainNorthWest, FX.alba)
        expect(cityCounts(FIXTURE_MAP, route)).toEqual({
            towns: 1,
            'minor-cities': 0,
            'major-cities': 0
        })
        const toMadrid = railway(FX.corvo, FX.outerNorthWest, FX.plainBrenaDravo, FX.dravo)
        expect(cityCounts(FIXTURE_MAP, toMadrid)).toEqual({
            towns: 0,
            'minor-cities': 1,
            'major-cities': 1
        })
    })

    it('counts no Major City on a railway through Lisbon alone', () => {
        const coast = new BoardMap({
            hexes: [
                { id: 'hex.0-0', kind: 'lisbon', name: 'Ardo' },
                { id: 'hex.0-2', kind: 'plain' },
                { id: 'hex.0-4', kind: 'town', name: 'Belo' }
            ]
        })
        const line = railway('hex.0-0', 'hex.0-2', 'hex.0-4')
        expect(cityCounts(coast, line)).toEqual({
            towns: 1,
            'minor-cities': 0,
            'major-cities': 0
        })
        expect(longestRun(coast, line)).toBe(3)
    })
})
