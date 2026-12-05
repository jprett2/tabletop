import { GameResult, reportGameProgress } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { BK, cubesInFirstHexes } from '../testing/balkanHexes.js'
import { freshState, stateWithPlayers } from '../testing/fixtures.js'
import { BalkanRailwaysRuntime } from './runtime.js'

const progress = BalkanRailwaysRuntime.progression

describe('game progress', () => {
    it('starts at none of the 29 free cubes placed', () => {
        expect(progress.progress(freshState().dehydrate())).toEqual({
            fraction: 0,
            label: '0 of 29 cubes placed'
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
            label: '11 of 29 cubes placed'
        })
    })

    it('adds the Orient Express to the label once it is claimed', () => {
        const state = stateWithPlayers(
            {},
            {
                track: cubesInFirstHexes('dana', 3),
                orientExpress: {
                    playerId: 'dana',
                    route: [{ playerId: 'dana', hexIds: [BK.zagreb] }]
                }
            }
        )
        expect(progress.progress(state.dehydrate()).label).toBe(
            '3 of 29 cubes placed · Orient Express claimed'
        )
    })

    it('is final once a supply is empty, as the game ends with that turn', () => {
        const state = stateWithPlayers({}, { track: cubesInFirstHexes('ann', 29) })
        expect(progress.progress(state.dehydrate())).toEqual({
            fraction: 1,
            label: '29 of 29 cubes placed',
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
            label: '5 of 29 cubes placed',
            final: true
        })
    })

    it('reports a progress the platform accepts', () => {
        const state = stateWithPlayers({}, { track: cubesInFirstHexes('dana', 7) })
        expect(reportGameProgress(BalkanRailwaysRuntime, state.dehydrate())).toEqual({
            fraction: 0.241,
            label: '7 of 29 cubes placed'
        })
    })
})
