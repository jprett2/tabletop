import { describe, expect, it } from 'vitest'
import { ActionSpace } from '../data/actionSpaces.js'
import type { HexId } from '../data/hexes.js'
import type { TrackCube } from '../model/gameState.js'
import { FIXTURE_MAP, FX, trackOf } from '../testing/fixtureMap.js'
import { judgeBuild, type BuildSituation } from './build.js'
import { buildIncome } from './income.js'

const { Start, Expand } = ActionSpace

function situation(playerId: string, track: TrackCube[]): BuildSituation {
    return { map: FIXTURE_MAP, track, buildLimit: 3, playerId, supply: 29, cash: 0, loans: 0 }
}

function urbanIncome(track: TrackCube[], hexId: HexId) {
    return buildIncome(FIXTURE_MAP, track, {}, 'dana', Expand, [hexId]).hexes
}

describe('mountains (rules-interpretations.md, Mountains)', () => {
    const danaAtAlba = trackOf([FX.alba, 'dana'])

    it('adds $2 for a mountain cube: three cubes through a mountain and a hills hex cost $12 + $2 + $1', () => {
        expect(
            judgeBuild(situation('dana', danaAtAlba), Expand, [FX.mountain, FX.hillsElm, FX.elm])
        ).toMatchObject({ legal: true, price: 15 })
    })

    it('refuses a second railway in a mountain hex: hex-at-capacity', () => {
        const track = [...danaAtAlba, { hexId: FX.mountain, playerId: 'rhys', order: 2 }]
        expect(
            judgeBuild(situation('dana', track), Expand, [FX.mountain, FX.hillsElm, FX.elm])
        ).toEqual({ legal: false, reason: 'hex-at-capacity' })
    })
})

describe('Trieste (rules-interpretations.md, Trieste)', () => {
    const twoInTrieste = trackOf([FX.trieste, 'rhys'], [FX.trieste, 'ann'])

    it('takes a third railway, charging the occupied $1 once', () => {
        expect(
            judgeBuild(situation('dana', twoInTrieste), Start, [
                FX.trieste,
                FX.plainNorthWest,
                FX.alba
            ])
        ).toMatchObject({ legal: true, price: 13 })
    })

    it('takes a fourth railway, charging the occupied $1 once however many cubes it holds', () => {
        const threeInTrieste = [...twoInTrieste, { hexId: FX.trieste, playerId: 'dana', order: 3 }]
        expect(
            judgeBuild(situation('tovah', threeInTrieste), Start, [
                FX.trieste,
                FX.plainWest,
                FX.elm
            ])
        ).toMatchObject({ legal: true, price: 13 })
    })

    it('pays $1 to every railway reaching it, the third included', () => {
        expect(urbanIncome(trackOf(), FX.trieste)).toEqual([{ hexId: FX.trieste, amount: 1 }])
        expect(urbanIncome(twoInTrieste, FX.trieste)).toEqual([{ hexId: FX.trieste, amount: 1 }])
    })
})

describe('Major Capitals (rules-interpretations.md, Major Capitals)', () => {
    it('pays $5 to the first railway and $5 to the second', () => {
        expect(urbanIncome(trackOf(), FX.dravo)).toEqual([{ hexId: FX.dravo, amount: 5 }])
        expect(urbanIncome(trackOf([FX.dravo, 'rhys']), FX.dravo)).toEqual([
            { hexId: FX.dravo, amount: 5 }
        ])
    })

    it('holds two cubes, like any hex: a third is refused', () => {
        const track = trackOf([FX.dravo, 'rhys'], [FX.dravo, 'ann'], [FX.fara, 'dana'])
        expect(judgeBuild(situation('dana', track), Expand, [FX.plainFaraDravo, FX.dravo])).toEqual(
            { legal: false, reason: 'hex-at-capacity' }
        )
    })
})
