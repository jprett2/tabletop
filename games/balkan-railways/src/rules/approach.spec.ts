import { describe, expect, it } from 'vitest'
import { ActionSpace } from '../data/actionSpaces.js'
import type { TrackCube } from '../model/gameState.js'
import { FIXTURE_MAP, FX, trackOf } from '../testing/fixtureMap.js'
import { judgeBuild, type BuildSituation } from './build.js'
import { buildIncome, incomeGained } from './income.js'
import { railwaysOf } from './railways.js'

const { Start } = ActionSpace

function dana(track: TrackCube[]): BuildSituation {
    return {
        map: FIXTURE_MAP,
        track,
        buildLimit: 3,
        playerId: 'dana',
        supply: 29,
        cash: 0,
        loans: 0
    }
}

function placed(track: TrackCube[], hexId: TrackCube['hexId']): TrackCube[] {
    return [...track, { hexId, playerId: 'dana', order: track.length + 1 }]
}

describe('starting in an Istanbul Approach (rules-interpretations.md, Starting in an Istanbul Approach)', () => {
    it('places one cube for $0, reported as one cube built so the build limit moves', () => {
        expect(judgeBuild(dana(trackOf()), Start, [FX.approachNorth])).toEqual({
            legal: true,
            price: 0,
            loansNeeded: 0,
            cubesBuilt: 1
        })
    })

    it('pays $7 to the first railway in the Approach and $7 to the second', () => {
        const first = buildIncome(FIXTURE_MAP, trackOf(), {}, 'dana', Start, [FX.approachNorth])
        expect(first.hexes).toEqual([{ hexId: FX.approachNorth, amount: 7 }])
        const second = buildIncome(
            FIXTURE_MAP,
            trackOf([FX.approachNorth, 'rhys']),
            {},
            'dana',
            Start,
            [FX.approachNorth]
        )
        expect(second.hexes).toEqual([{ hexId: FX.approachNorth, amount: 7 }])
    })

    it('joins the player’s railway it sits beside into one railway', () => {
        const track = trackOf([FX.plainBrenaDravo, 'dana'])
        expect(judgeBuild(dana(track), Start, [FX.approachNorth])).toMatchObject({ legal: true })
        expect(railwaysOf(FIXTURE_MAP, placed(track, FX.approachNorth), 'dana')).toEqual([
            { playerId: 'dana', hexIds: [FX.plainBrenaDravo, FX.approachNorth] }
        ])
    })

    it('joins every railway of the player it touches, and is still a Start: no merge bonus', () => {
        const track = trackOf([FX.corvo, 'dana'], [FX.plainBrenaDravo, 'dana'])
        expect(railwaysOf(FIXTURE_MAP, track, 'dana')).toHaveLength(2)
        expect(judgeBuild(dana(track), Start, [FX.approachNorth])).toMatchObject({ legal: true })
        expect(railwaysOf(FIXTURE_MAP, placed(track, FX.approachNorth), 'dana')).toEqual([
            { playerId: 'dana', hexIds: [FX.corvo, FX.plainBrenaDravo, FX.approachNorth] }
        ])
        const income = buildIncome(FIXTURE_MAP, track, {}, 'dana', Start, [FX.approachNorth])
        expect(income.mergeBonus).toBe(0)
        expect(incomeGained(income)).toBe(7)
    })
})

describe('cubes built', () => {
    it('reports every cube of a legal build', () => {
        expect(
            judgeBuild(dana(trackOf()), Start, [FX.alba, FX.plainAlbaBrena, FX.brena])
        ).toMatchObject({ legal: true, cubesBuilt: 3 })
    })
})
