import { GameResult, reportGameProgress } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { cubesInFirstHexes } from '../testing/iberianHexes.js'
import { freshState, stateWithPlayers } from '../testing/fixtures.js'
import { IberianRailwaysRuntime } from './runtime.js'

const progress = IberianRailwaysRuntime.progression

describe('game progress', () => {
    it('starts at none of the 29 free cubes placed', () => {
        expect(progress.progress(freshState().dehydrate())).toEqual({
            fraction: 0,
            label: '0 of 29 cubes placed · build limit 3'
        })
    })

    it('follows the player with the fewest supply cubes, counting income markers as placed', () => {
        const state = stateWithPlayers(
            { rhys: { income: 22, incomeMarkers: 2 } },
            {
                track: [...cubesInFirstHexes('dana', 9), ...cubesInFirstHexes('rhys', 10, 10)]
            }
        )
        expect(state.supplyOf('rhys')).toBe(18)
        expect(progress.progress(state.dehydrate())).toEqual({
            fraction: 11 / 29,
            label: '11 of 29 cubes placed · build limit 3'
        })
    })

    it('adds the build limit to the label', () => {
        const state = stateWithPlayers({}, { track: cubesInFirstHexes('dana', 3), buildLimit: 6 })
        expect(progress.progress(state.dehydrate()).label).toBe(
            '3 of 29 cubes placed · build limit 6'
        )
    })

    it('is final once a supply is empty, as the game ends with that turn', () => {
        const state = stateWithPlayers({}, { track: cubesInFirstHexes('ann', 29) })
        expect(progress.progress(state.dehydrate())).toEqual({
            fraction: 1,
            label: '29 of 29 cubes placed · build limit 3',
            final: true
        })
    })

    it('is complete and final once the game has ended with fewer than two players left', () => {
        const state = stateWithPlayers(
            {},
            {
                track: cubesInFirstHexes('dana', 5),
                out: ['rhys', 'ann', 'tovah'],
                result: GameResult.Win,
                winningPlayerIds: ['dana']
            }
        )
        expect(progress.progress(state.dehydrate())).toEqual({
            fraction: 1,
            label: '5 of 29 cubes placed · build limit 3',
            final: true
        })
    })

    it('reports a progress the platform accepts', () => {
        const state = stateWithPlayers({}, { track: cubesInFirstHexes('dana', 7) })
        expect(reportGameProgress(IberianRailwaysRuntime, state.dehydrate())).toEqual({
            fraction: 0.241,
            label: '7 of 29 cubes placed · build limit 3'
        })
    })
})
