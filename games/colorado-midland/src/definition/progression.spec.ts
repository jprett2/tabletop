import { reportGameProgress } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import { DISTRICT_IDS } from '../data/coloradoMap.js'
import { FIXTURE_BOARD } from '../testing/fixtureMap.js'
import { freshState, stateAt } from '../testing/fixtures.js'
import { ColoradoMidlandProgression } from './progression.js'
import { ColoradoMidlandRuntime } from './runtime.js'

vi.mock('../data/coloradoMap.js', async (importOriginal) =>
    (await import('../testing/fixtureMap.js')).withFixtureBoard(await importOriginal())
)

const progression = new ColoradoMidlandProgression()

// Four players are dealt 15 claims each.
function holdingsOf(counts: number[]) {
    const seats = ['dana', 'rhys', 'ann', 'tovah']
    return Object.fromEntries(seats.map((playerId, seat) => [playerId, { aspen: counts[seat] }]))
}

function reached(count: number) {
    return Object.fromEntries(
        DISTRICT_IDS.slice(0, count).map((districtId) => [
            FIXTURE_BOARD.districtHexId(districtId),
            ['railroad.purple' as const]
        ])
    )
}

describe('game progress (the nearest end condition, by round)', () => {
    it('starts at round 1 with nothing near an end', () => {
        expect(progression.progress(freshState(4))).toEqual({
            fraction: 0,
            label: 'Round 1 · 0 of 60 VP'
        })
    })

    it('shows the top victory points against 60 when that is the nearest end', () => {
        const state = stateAt({ vp: { rhys: 42, ann: 30 }, holdings: holdingsOf([15, 15, 15, 15]) })
        expect(progression.progress(state)).toEqual({
            fraction: 0.7,
            label: 'Round 1 · 42 of 60 VP'
        })
    })

    it('shows the fewest claims left in a Holding when that is the nearest end', () => {
        const state = stateAt({ vp: { rhys: 12 }, holdings: holdingsOf([9, 3, 15, 15]) })
        expect(progression.progress(state)).toEqual({
            fraction: 0.8,
            label: 'Round 1 · 3 claims left'
        })
        const one = stateAt({ holdings: holdingsOf([9, 1, 15, 15]) })
        expect(progression.progress(one).label).toBe('Round 1 · 1 claim left')
    })

    it('shows the districts reached of 10 when that is the nearest end', () => {
        const state = stateAt({ track: reached(9), holdings: holdingsOf([15, 15, 15, 15]) })
        expect(progression.progress(state)).toEqual({
            fraction: 0.9,
            label: 'Round 1 · 9 of 10 districts reached'
        })
    })

    it('counts the rounds from the round manager', () => {
        const state = stateAt({ vp: { dana: 6 }, holdings: holdingsOf([15, 15, 15, 15]) })
        state.roundManager.endRound(state.actionCount)
        state.roundManager.startRound(state.actionCount + 1)
        expect(progression.progress(state).label).toBe('Round 2 · 6 of 60 VP')
    })

    it('marks the last round once an end condition is met', () => {
        const state = stateAt({ vp: { ann: 61 }, holdings: holdingsOf([15, 15, 15, 15]) })
        expect(progression.progress(state)).toEqual({
            fraction: 1,
            label: 'Round 1 · last round',
            final: true
        })
        const stranded = stateAt({
            endTriggers: ['could-not-spend'],
            holdings: holdingsOf([15, 15, 15, 15])
        })
        expect(progression.progress(stranded)).toMatchObject({
            label: 'Round 1 · last round',
            final: true
        })
    })

    it('is reported by the runtime as a valid game progress', () => {
        expect(ColoradoMidlandRuntime.progression).toBeInstanceOf(ColoradoMidlandProgression)
        expect(reportGameProgress(ColoradoMidlandRuntime, stateAt({ vp: { dana: 30 } }))).toEqual(
            progression.progress(stateAt({ vp: { dana: 30 } }))
        )
    })
})
