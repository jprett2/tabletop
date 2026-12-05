import { describe, expect, it } from 'vitest'
import type { HexId } from '../data/hexes.js'
import type { TrackCube } from '../model/gameState.js'
import { FIXTURE_MAP, FX } from '../testing/fixtureMap.js'
import {
    arrivalRank,
    cubesIn,
    hasCubeIn,
    hasRoomIn,
    railwaysOf,
    roomRefusal,
    urbanHexesReached
} from './railways.js'

// Cubes placed in the order listed.
function trackOf(...placements: [HexId, string][]): TrackCube[] {
    return placements.map(([hexId, playerId], index) => ({ hexId, playerId, order: index + 1 }))
}

describe('railways (rules-interpretations.md, Railways)', () => {
    it('joins a player’s cubes in adjacent hexes into one railway', () => {
        const track = trackOf([FX.alba, 'dana'], [FX.plainAlbaBrena, 'dana'], [FX.brena, 'dana'])
        expect(railwaysOf(FIXTURE_MAP, track, 'dana')).toEqual([
            { playerId: 'dana', hexIds: [FX.alba, FX.plainAlbaBrena, FX.brena] }
        ])
    })

    it('keeps cubes in hexes that do not touch as separate railways, in reading order', () => {
        const track = trackOf([FX.fara, 'dana'], [FX.alba, 'dana'], [FX.corvo, 'dana'])
        expect(railwaysOf(FIXTURE_MAP, track, 'dana')).toEqual([
            { playerId: 'dana', hexIds: [FX.alba] },
            { playerId: 'dana', hexIds: [FX.corvo] },
            { playerId: 'dana', hexIds: [FX.fara] }
        ])
    })

    it('joins through the player’s own cubes only: another colour between them neither joins nor blocks', () => {
        const track = trackOf([FX.alba, 'dana'], [FX.plainAlbaBrena, 'rhys'], [FX.brena, 'dana'])
        expect(railwaysOf(FIXTURE_MAP, track, 'dana')).toEqual([
            { playerId: 'dana', hexIds: [FX.alba] },
            { playerId: 'dana', hexIds: [FX.brena] }
        ])
        expect(railwaysOf(FIXTURE_MAP, track, 'rhys')).toEqual([
            { playerId: 'rhys', hexIds: [FX.plainAlbaBrena] }
        ])
    })

    it('lets two colours share a hex, each railway running through it', () => {
        const track = trackOf(
            [FX.alba, 'dana'],
            [FX.plainAlbaBrena, 'dana'],
            [FX.plainAlbaBrena, 'rhys'],
            [FX.brena, 'rhys']
        )
        expect(railwaysOf(FIXTURE_MAP, track, 'dana')).toEqual([
            { playerId: 'dana', hexIds: [FX.alba, FX.plainAlbaBrena] }
        ])
        expect(railwaysOf(FIXTURE_MAP, track, 'rhys')).toEqual([
            { playerId: 'rhys', hexIds: [FX.plainAlbaBrena, FX.brena] }
        ])
    })

    it('gives a player with no track no railway', () => {
        expect(railwaysOf(FIXTURE_MAP, trackOf([FX.alba, 'dana']), 'rhys')).toEqual([])
    })
})

describe('hex room (rules-interpretations.md, One cube per player per hex)', () => {
    it('refuses a third cube in a two-cube hex', () => {
        const track = trackOf([FX.brena, 'dana'], [FX.brena, 'rhys'])
        expect(hasRoomIn(FIXTURE_MAP, track, FX.brena)).toBe(false)
        expect(roomRefusal(FIXTURE_MAP, track, 'ann', FX.brena)).toBe('hex-at-capacity')
    })

    it('refuses a second cube of one player in a hex', () => {
        const track = trackOf([FX.brena, 'dana'])
        expect(hasRoomIn(FIXTURE_MAP, track, FX.brena)).toBe(true)
        expect(roomRefusal(FIXTURE_MAP, track, 'dana', FX.brena)).toBe('player-in-hex')
        expect(roomRefusal(FIXTURE_MAP, track, 'rhys', FX.brena)).toBeUndefined()
    })

    it('takes one cube in a mountain hex, any number in Trieste and none in inner Istanbul', () => {
        expect(roomRefusal(FIXTURE_MAP, trackOf([FX.mountain, 'dana']), 'rhys', FX.mountain)).toBe(
            'hex-at-capacity'
        )
        const crowded = trackOf(
            [FX.trieste, 'dana'],
            [FX.trieste, 'rhys'],
            [FX.trieste, 'ann'],
            [FX.trieste, 'tovah']
        )
        expect(roomRefusal(FIXTURE_MAP, crowded, 'imre', FX.trieste)).toBeUndefined()
        expect(roomRefusal(FIXTURE_MAP, [], 'dana', FX.istanbul)).toBe('hex-at-capacity')
    })
})

describe('cubes in a hex', () => {
    it('ranks the railways in a hex by arrival, first and second', () => {
        const track = trackOf([FX.plainSouth, 'ann'], [FX.fara, 'rhys'], [FX.fara, 'dana'])
        expect(cubesIn(track, FX.fara).map((cube) => cube.playerId)).toEqual(['rhys', 'dana'])
        expect(arrivalRank(track, FX.fara, 'rhys')).toBe(1)
        expect(arrivalRank(track, FX.fara, 'dana')).toBe(2)
        expect(arrivalRank(track, FX.fara, 'ann')).toBeUndefined()
        expect(hasCubeIn(track, FX.fara, 'dana')).toBe(true)
        expect(hasCubeIn(track, FX.fara, 'ann')).toBe(false)
    })

    it('lists the urban hexes a player has reached, in reading order', () => {
        const track = trackOf(
            [FX.fara, 'dana'],
            [FX.plainAlbaFara, 'dana'],
            [FX.alba, 'dana'],
            [FX.brena, 'rhys']
        )
        expect(urbanHexesReached(FIXTURE_MAP, track, 'dana')).toEqual([FX.alba, FX.fara])
    })
})
