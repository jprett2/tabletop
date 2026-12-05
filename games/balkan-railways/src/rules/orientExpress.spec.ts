import { assertExists } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { BoardMap } from '../data/boardMap.js'
import { hexIdAt, type HexId } from '../data/hexes.js'
import type { Railway, TrackCube } from '../model/gameState.js'
import { FIXTURE_MAP, FX, trackOf } from '../testing/fixtureMap.js'
import {
    railwayAt,
    routeContinuations,
    routeExists,
    routePayout,
    routeRefusal
} from './orientExpress.js'

// Trieste, eight plain hexes and an Istanbul Approach in one row, each touching only its
// neighbours along the row.
const LINE: HexId[] = Array.from({ length: 10 }, (_, index) => hexIdAt({ row: 0, dcol: 2 * index }))
const LINE_MAP = new BoardMap({
    hexes: LINE.map((id, index) => {
        if (index === 0) {
            return { id, kind: 'trieste', name: 'Trieste' }
        }
        return { id, kind: index === LINE.length - 1 ? 'istanbul-approach' : 'plain' }
    })
})

// Nine railways in a chain, each sharing a hex with the next: Tovah owns three, Dana and Rhys
// two each, Ann and Imre one each. A railway of one owner is never next to another of theirs.
const CHAIN_OWNERS = ['tovah', 'dana', 'rhys', 'tovah', 'dana', 'rhys', 'tovah', 'ann', 'imre']
const CHAIN_TRACK: TrackCube[] = CHAIN_OWNERS.flatMap((playerId, index) => [
    { hexId: LINE[index], playerId, order: 2 * index + 1 },
    { hexId: LINE[index + 1], playerId, order: 2 * index + 2 }
])
const CHAIN: Railway[] = CHAIN_OWNERS.map((playerId, index) => ({
    playerId,
    hexIds: [LINE[index], LINE[index + 1]]
}))

// Dana's railway runs from Trieste to the hills beside Corvo; Rhys's holds Corvo and the
// northern Approach.
const DANA_FROM_TRIESTE = trackOf(
    [FX.trieste, 'dana'],
    [FX.plainNorthWest, 'dana'],
    [FX.alba, 'dana'],
    [FX.plainAlbaBrena, 'dana'],
    [FX.brena, 'dana'],
    [FX.hillsBrenaCorvo, 'dana'],
    [FX.corvo, 'rhys'],
    [FX.approachNorth, 'rhys']
)
const DANA_IN_CORVO = [
    ...DANA_FROM_TRIESTE,
    { hexId: FX.corvo, playerId: 'dana', order: DANA_FROM_TRIESTE.length + 1 }
]

function railway(track: TrackCube[], playerId: string, hexId: HexId): Railway {
    const found = railwayAt(FIXTURE_MAP, track, { playerId, hexId })
    assertExists(found, `No railway of ${playerId} at ${hexId}`)
    return found
}

describe('an Orient Express route (rules-interpretations.md, Orient Express)', () => {
    it('pays $5 per railway to its owner: a nine-railway chain pays 5, 5, 10, 10 and 15', () => {
        expect(routeRefusal(LINE_MAP, CHAIN)).toBeUndefined()
        expect(routeExists(LINE_MAP, CHAIN_TRACK)).toBe(true)
        expect(routePayout(CHAIN)).toEqual([
            { playerId: 'tovah', railways: 3, amount: 15 },
            { playerId: 'dana', railways: 2, amount: 10 },
            { playerId: 'rhys', railways: 2, amount: 10 },
            { playerId: 'ann', railways: 1, amount: 5 },
            { playerId: 'imre', railways: 1, amount: 5 }
        ])
    })

    it('does not join railways of different colours in adjacent hexes', () => {
        expect(routeExists(FIXTURE_MAP, DANA_FROM_TRIESTE)).toBe(false)
    })

    it('joins Trieste to an Approach once a build puts two railways in one hex', () => {
        expect(routeExists(FIXTURE_MAP, DANA_FROM_TRIESTE)).toBe(false)
        expect(routeExists(FIXTURE_MAP, DANA_IN_CORVO)).toBe(true)
        const route = [
            railway(DANA_IN_CORVO, 'dana', FX.trieste),
            railway(DANA_IN_CORVO, 'rhys', FX.corvo)
        ]
        expect(routeRefusal(FIXTURE_MAP, route)).toBeUndefined()
    })

    it('takes one railway running from Trieste to an Approach as a route', () => {
        const track = trackOf(
            [FX.trieste, 'dana'],
            [FX.plainNorthWest, 'dana'],
            [FX.alba, 'dana'],
            [FX.plainAlbaBrena, 'dana'],
            [FX.brena, 'dana'],
            [FX.plainBrenaDravo, 'dana'],
            [FX.approachNorth, 'dana']
        )
        expect(routeExists(FIXTURE_MAP, track)).toBe(true)
        expect(routeRefusal(FIXTURE_MAP, [railway(track, 'dana', FX.alba)])).toBeUndefined()
    })

    it('counts a railway whatever its owner’s standing: a route reads only the track, which a removed player leaves on the board', () => {
        const route = [
            railway(DANA_IN_CORVO, 'dana', FX.trieste),
            railway(DANA_IN_CORVO, 'rhys', FX.approachNorth)
        ]
        expect(routeRefusal(FIXTURE_MAP, route)).toBeUndefined()
        expect(routePayout(route)).toContainEqual({ playerId: 'rhys', railways: 1, amount: 5 })
    })

    it('accepts any valid route, not only the shortest', () => {
        const annToo = [
            ...DANA_IN_CORVO,
            { hexId: FX.brena, playerId: 'ann', order: 20 },
            { hexId: FX.plainBrenaDravo, playerId: 'ann', order: 21 },
            { hexId: FX.approachNorth, playerId: 'ann', order: 22 }
        ]
        const dana = railway(annToo, 'dana', FX.trieste)
        const rhys = railway(annToo, 'rhys', FX.corvo)
        const ann = railway(annToo, 'ann', FX.brena)
        expect(routeRefusal(FIXTURE_MAP, [dana, rhys])).toBeUndefined()
        expect(routeRefusal(FIXTURE_MAP, [dana, ann, rhys])).toBeUndefined()
        expect(routeRefusal(FIXTURE_MAP, [dana, rhys, ann])).toBeUndefined()
    })
})

describe('refused routes', () => {
    const danaRailway = railway(DANA_IN_CORVO, 'dana', FX.trieste)
    const rhysRailway = railway(DANA_IN_CORVO, 'rhys', FX.corvo)

    it('refuses an empty route: no-railways', () => {
        expect(routeRefusal(FIXTURE_MAP, [])).toBe('no-railways')
    })

    it('refuses a chain repeating a railway: repeats-railway', () => {
        expect(routeRefusal(LINE_MAP, [...CHAIN.slice(0, 2), CHAIN[0], ...CHAIN.slice(2)])).toBe(
            'repeats-railway'
        )
        expect(routeRefusal(FIXTURE_MAP, [danaRailway, rhysRailway, rhysRailway])).toBe(
            'repeats-railway'
        )
    })

    it('refuses a route not starting in Trieste: not-from-trieste', () => {
        expect(routeRefusal(FIXTURE_MAP, [rhysRailway, danaRailway])).toBe('not-from-trieste')
    })

    it('refuses a route not ending in an Approach: not-to-istanbul', () => {
        expect(routeRefusal(FIXTURE_MAP, [danaRailway])).toBe('not-to-istanbul')
    })

    it('refuses two railways in a row that share no hex: railways-do-not-meet', () => {
        expect(routeRefusal(LINE_MAP, [CHAIN[0], CHAIN[2], ...CHAIN.slice(3)])).toBe(
            'railways-do-not-meet'
        )
    })

    it('finds no railway for a player with no cube in the hex', () => {
        expect(
            railwayAt(FIXTURE_MAP, DANA_IN_CORVO, { playerId: 'ann', hexId: FX.trieste })
        ).toBeUndefined()
    })
})

describe('the railways that may continue a route being picked', () => {
    const annToo = [
        ...DANA_IN_CORVO,
        { hexId: FX.brena, playerId: 'ann', order: 20 },
        { hexId: FX.plainBrenaDravo, playerId: 'ann', order: 21 },
        { hexId: FX.approachNorth, playerId: 'ann', order: 22 }
    ]
    const dana = railway(annToo, 'dana', FX.trieste)
    const rhys = railway(annToo, 'rhys', FX.corvo)
    const ann = railway(annToo, 'ann', FX.brena)

    it('starts from the railways in Trieste that can reach an Approach', () => {
        expect(routeContinuations(FIXTURE_MAP, annToo, [])).toEqual([dana])
    })

    it('offers each railway meeting the last pick that can still reach an Approach without reuse', () => {
        const next = routeContinuations(FIXTURE_MAP, annToo, [dana])
        expect(next).toHaveLength(2)
        expect(next).toEqual(expect.arrayContaining([rhys, ann]))
    })

    it('offers nothing once the last pick reaches an Approach', () => {
        expect(routeContinuations(FIXTURE_MAP, annToo, [dana, rhys])).toEqual([])
        expect(routeContinuations(FIXTURE_MAP, annToo, [dana, ann])).toEqual([])
    })

    it('leaves out a railway that meets the last pick but reaches an Approach only through a railway already picked', () => {
        const spur = { hexId: LINE[1], playerId: 'ann', order: 40 }
        const track = [...CHAIN_TRACK, spur]
        expect(routeContinuations(LINE_MAP, track, CHAIN.slice(0, 2))).toEqual([CHAIN[2]])
        const fromFirst = routeContinuations(LINE_MAP, track, CHAIN.slice(0, 1))
        expect(fromFirst).toHaveLength(2)
        expect(fromFirst).toEqual(
            expect.arrayContaining([CHAIN[1], { playerId: 'ann', hexIds: [LINE[1]] }])
        )
    })

    it('offers nothing to start from when no railway joins Trieste to an Approach', () => {
        expect(routeContinuations(FIXTURE_MAP, DANA_FROM_TRIESTE, [])).toEqual([])
    })
})
