import { describe, expect, it, vi } from 'vitest'
import { SncfScoring } from '../definition/scoring.js'
import { buildState } from '../testing/fixtures.js'
import {
    overLimitCount,
    rankBySeatFromLocomotive,
    scoreOf,
    seatsFromLocomotive
} from './scoring.js'

vi.mock('../data/boardMaps.js', () => import('../testing/fixtureBoardMaps.js'))

// End of the Game: the rulebook's example, six railroads at 25, 19, 17, 10, 10 and 9 points.
const EXAMPLE_POINTS = {
    'railroad.red': 25,
    'railroad.blue': 19,
    'railroad.green': 17,
    'railroad.yellow': 10,
    'railroad.purple': 10,
    'railroad.black': 9
}

const EXAMPLE_SHARES = {
    'railroad.red': 3,
    'railroad.green': 4,
    'railroad.yellow': 1,
    'railroad.purple': 1,
    'railroad.black': 1
}

describe('a player’s score (End of the Game, Stock Limit)', () => {
    it('scores the rulebook’s example: 3, 0, 4, 1, 1, 1 shares at 25, 19, 17, 10, 10, 9 make 172', () => {
        const state = buildState({ shares: { dana: EXAMPLE_SHARES }, points: EXAMPLE_POINTS })
        expect(scoreOf(state, 'dana')).toBe(172)
    })

    it('scores 0 for every share of a railroad at 0 points (rules-interpretations: Scoring)', () => {
        const state = buildState({
            shares: { dana: { 'railroad.red': 5, 'railroad.blue': 2 } },
            points: { 'railroad.red': 0, 'railroad.blue': 6 }
        })
        expect(scoreOf(state, 'dana')).toBe(12)
    })

    it('scores a seat with no shares 0', () => {
        expect(scoreOf(buildState({ points: EXAMPLE_POINTS }), 'rhys')).toBe(0)
    })

    it.each([
        [3, 20],
        [4, 15],
        [5, 12],
        [6, 10]
    ])(
        'takes 20 for each share over the limit with %i players (limit %i), below zero if need be',
        (playerCount, limit) => {
            const atLimit = buildState({
                playerCount,
                shares: { dana: { 'railroad.red': limit } },
                points: { 'railroad.red': 1 }
            })
            expect(overLimitCount(atLimit, 'dana')).toBe(0)
            expect(scoreOf(atLimit, 'dana')).toBe(limit)

            const twoOver = buildState({
                playerCount,
                shares: { dana: { 'railroad.red': limit + 2 } },
                points: { 'railroad.red': 1 }
            })
            expect(overLimitCount(twoOver, 'dana')).toBe(2)
            expect(scoreOf(twoOver, 'dana')).toBe(limit + 2 - 40)
        }
    )

    it('scores a seat from its own holdings: another seat’s holdings never change it', () => {
        const state = buildState({
            playerCount: 6,
            shares: {
                dana: { 'railroad.red': 11 },
                rhys: { 'railroad.red': 3 }
            },
            points: { 'railroad.red': 2 }
        })
        expect(scoreOf(state, 'dana')).toBe(22 - 20)
        state.getPlayerState('rhys').shares = { 'railroad.red': 9 }
        state.getPlayerState('rhys').shareCount = 9
        expect(scoreOf(state, 'dana')).toBe(22 - 20)
    })

    it('reports each seat’s score as its final score', () => {
        const state = buildState({
            shares: { dana: EXAMPLE_SHARES, rhys: { 'railroad.blue': 2 } },
            points: EXAMPLE_POINTS
        })
        expect(new SncfScoring().finalScores(state.dehydrate())).toEqual({
            dana: 172,
            rhys: 38,
            ann: 0,
            tovah: 0
        })
    })
})

describe('ties (End of the Game, rules-interpretations: Ties)', () => {
    it('reads the seats from the Locomotive’s, clockwise', () => {
        expect(seatsFromLocomotive(buildState({ playerCount: 5 }))).toEqual([
            'dana',
            'rhys',
            'ann',
            'tovah',
            'imre'
        ])
    })

    it('ranks by score, a three-way tie going to the seat latest after the Locomotive', () => {
        const state = buildState({ playerCount: 5 })
        const scores = { dana: 90, rhys: 120, ann: 90, tovah: 60, imre: 90 }
        expect(rankBySeatFromLocomotive(state, scores)).toEqual([
            'rhys',
            'imre',
            'ann',
            'dana',
            'tovah'
        ])
    })

    it('breaks a tie for the most points the same way, so the latest seat wins', () => {
        const state = buildState({ playerCount: 4 })
        const scores = { dana: 50, rhys: 50, ann: 50, tovah: 49 }
        expect(rankBySeatFromLocomotive(state, scores)[0]).toBe('ann')
    })
})
