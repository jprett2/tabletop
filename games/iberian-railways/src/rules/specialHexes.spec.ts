import { describe, expect, it } from 'vitest'
import { ActionSpace } from '../data/actionSpaces.js'
import type { HexId } from '../data/hexes.js'
import type { TrackCube } from '../model/gameState.js'
import { FIXTURE_MAP, FX, trackOf } from '../testing/fixtureMap.js'
import { judgeBuild, type BuildSituation } from './build.js'
import { buildIncome } from './income.js'
import { railwaysOf } from './railways.js'

const { Start, Expand, Merge } = ActionSpace

function situation(playerId: string, track: TrackCube[]): BuildSituation {
    return { map: FIXTURE_MAP, track, buildLimit: 3, playerId, supply: 29, cash: 0, loans: 0 }
}

function urbanIncome(track: TrackCube[], hexId: HexId) {
    return buildIncome(FIXTURE_MAP, track, {}, 'dana', Expand, [hexId]).hexes
}

describe('rivers (rules-interpretations.md, Hex kinds)', () => {
    const danaAtAlba = trackOf([FX.alba, 'dana'])

    it('adds $1 for a river cube: three cubes through a river and a hills hex cost $12 + $1 + $1', () => {
        expect(
            judgeBuild(situation('dana', danaAtAlba), Expand, [FX.river, FX.hillsElm, FX.elm])
        ).toMatchObject({ legal: true, price: 14 })
    })

    it('adds the occupied $1 on top of the river’s: a second cube there costs $2 over the table', () => {
        const track = [...danaAtAlba, { hexId: FX.river, playerId: 'rhys', order: 2 }]
        expect(
            judgeBuild(situation('dana', track), Expand, [FX.river, FX.hillsElm, FX.elm])
        ).toMatchObject({ legal: true, price: 15 })
    })

    it('holds two railways, like any rural hex: a third is refused, hex-at-capacity', () => {
        const track = [
            ...danaAtAlba,
            { hexId: FX.river, playerId: 'rhys', order: 2 },
            { hexId: FX.river, playerId: 'ann', order: 3 }
        ]
        expect(
            judgeBuild(situation('dana', track), Expand, [FX.river, FX.hillsElm, FX.elm])
        ).toEqual({ legal: false, reason: 'hex-at-capacity' })
    })
})

describe('Lisbon (rules-interpretations.md, Hex kinds)', () => {
    it('pays $5 to the first railway and $4 to the second', () => {
        expect(urbanIncome(trackOf(), FX.lisbon)).toEqual([{ hexId: FX.lisbon, amount: 5 }])
        expect(urbanIncome(trackOf([FX.lisbon, 'rhys']), FX.lisbon)).toEqual([
            { hexId: FX.lisbon, amount: 4 }
        ])
    })

    it('counts as one of a Start’s two urban hexes', () => {
        expect(
            judgeBuild(situation('dana', []), Start, [FX.lisbon, FX.plainNorthWest, FX.alba])
        ).toMatchObject({ legal: true, price: 12 })
    })

    it('holds two cubes, like any hex: a third is refused', () => {
        const track = trackOf([FX.lisbon, 'rhys'], [FX.lisbon, 'ann'])
        expect(
            judgeBuild(situation('dana', track), Start, [FX.lisbon, FX.plainNorthWest, FX.alba])
        ).toEqual({ legal: false, reason: 'hex-at-capacity' })
    })
})

describe('Madrid (rules-interpretations.md, Madrid)', () => {
    it('pays $6 to every player reaching an outer hex, whoever reached Madrid first', () => {
        expect(urbanIncome(trackOf(), FX.outerNorthWest)).toEqual([
            { hexId: FX.outerNorthWest, amount: 6 }
        ])
        expect(urbanIncome(trackOf([FX.outerWest, 'rhys']), FX.outerNorthWest)).toEqual([
            { hexId: FX.outerNorthWest, amount: 6 }
        ])
    })

    it('counts an outer hex as one of a Start’s two urban hexes, at the table price', () => {
        expect(
            judgeBuild(situation('dana', []), Start, [FX.corvo, FX.outerNorthWest])
        ).toMatchObject({ legal: true, price: 7 })
    })

    it('still needs a second urban hex for a Start from an outer hex: no-new-urban', () => {
        expect(judgeBuild(situation('dana', []), Start, [FX.outerWest, FX.plainFaraDravo])).toEqual(
            { legal: false, reason: 'no-new-urban' }
        )
    })

    it('holds one cube in each outer hex: a second is refused, hex-at-capacity', () => {
        const track = trackOf([FX.outerNorthWest, 'rhys'])
        expect(judgeBuild(situation('dana', track), Start, [FX.corvo, FX.outerNorthWest])).toEqual({
            legal: false,
            reason: 'hex-at-capacity'
        })
    })

    it('refuses a player a second outer hex anywhere in the ring: madrid-taken', () => {
        const track = trackOf([FX.corvo, 'dana'], [FX.outerNorthWest, 'dana'])
        expect(judgeBuild(situation('dana', track), Expand, [FX.outerNorthEast])).toEqual({
            legal: false,
            reason: 'madrid-taken'
        })
    })

    it('refuses a player a second outer hex from another of their railways: madrid-taken', () => {
        const track = trackOf([FX.outerNorthEast, 'dana'], [FX.fara, 'dana'])
        expect(
            judgeBuild(situation('dana', track), Expand, [FX.plainFaraDravo, FX.outerWest])
        ).toEqual({ legal: false, reason: 'madrid-taken' })
    })

    it('refuses two outer hexes in one build: madrid-taken', () => {
        expect(
            judgeBuild(situation('dana', []), Start, [FX.outerNorthWest, FX.outerNorthEast])
        ).toEqual({ legal: false, reason: 'madrid-taken' })
    })

    it('never takes a cube in inner Madrid: madrid-inner', () => {
        const track = trackOf([FX.corvo, 'dana'], [FX.outerNorthWest, 'dana'])
        expect(judgeBuild(situation('dana', track), Expand, [FX.madrid])).toEqual({
            legal: false,
            reason: 'madrid-inner'
        })
    })

    it('joins an outer hex to its neighbours like any hex: a Merge through one', () => {
        const track = trackOf([FX.corvo, 'dana'], [FX.plainBrenaDravo, 'dana'])
        expect(judgeBuild(situation('dana', track), Merge, [FX.outerNorthWest])).toMatchObject({
            legal: true,
            price: 3
        })
        const merged = [...track, { hexId: FX.outerNorthWest, playerId: 'dana', order: 3 }]
        expect(railwaysOf(FIXTURE_MAP, merged, 'dana')).toHaveLength(1)
    })
})
