import { describe, expect, it } from 'vitest'
import { BoardMap } from '../data/boardMap.js'
import type { ClaimId } from '../data/claims.js'
import type { MineOnTrack, MineTrackPosition, StartedRailroad } from '../model/gameState.js'
import { FIXTURE_MAP } from '../testing/fixtureMap.js'
import {
    bigBonusPayees,
    closingPositions,
    emptyPositions,
    mineScore,
    mineTrackAfterClosing,
    replacementOrderOf,
    withScoringMarks
} from './mines.js'
import { trackWith } from './track.js'

const board = new BoardMap(FIXTURE_MAP)

const SEAT_IDS = ['dana', 'rhys', 'ann', 'tovah', 'imre']

function mine(claimId: ClaimId, playerId: string, scored = false): MineOnTrack {
    return { claimId, playerId, scored }
}

// A full track of Leadville claims, owners in seat order round the table, the listed positions
// (counted from 1, as the board numbers them) marked as scoring.
function trackScoring(length: number, playerCount: number, scoredPositions: number[]) {
    return Array.from({ length }, (_, index) =>
        mine(
            `claim.leadville.${index + 1}`,
            SEAT_IDS[index % playerCount],
            scoredPositions.includes(index + 1)
        )
    )
}

function positionsFromOne(indices: number[]): number[] {
    return indices.map((index) => index + 1)
}

describe('a mine’s score (score mining VP)', () => {
    it('is nothing with no railroad in its district', () => {
        expect(mineScore(board, {}, 'claim.leadville.1')).toBe(0)
    })

    it('is the claim’s value with one railroad in its district', () => {
        expect(mineScore(board, { 'hex.4.0': ['railroad.red'] }, 'claim.leadville.1')).toBe(2)
        expect(mineScore(board, { 'hex.4.1': ['railroad.red'] }, 'claim.aspen.3')).toBe(3)
    })

    it('is double the value with two or three railroads in its district', () => {
        expect(
            mineScore(board, { 'hex.4.0': ['railroad.red', 'railroad.blue'] }, 'claim.leadville.1')
        ).toBe(4)
        expect(
            mineScore(
                board,
                { 'hex.4.0': ['railroad.red', 'railroad.blue', 'railroad.green'] },
                'claim.leadville.1'
            )
        ).toBe(4)
    })

    it('counts railroads, not colour groups: a large railroad alone in the district scores single (rules-interpretations: Scoring counts railroads)', () => {
        const large: StartedRailroad = {
            id: 'railroad.purple',
            groups: ['railroad.purple', 'railroad.green', 'railroad.yellow']
        }
        const leadville = board.districtHexId('leadville')
        const alone = trackWith({}, { hexId: leadville, railroadId: large.id })
        expect(mineScore(board, alone, 'claim.leadville.2')).toBe(2)
        const withRed = trackWith(alone, { hexId: leadville, railroadId: 'railroad.red' })
        expect(mineScore(board, withRed, 'claim.leadville.2')).toBe(4)
    })

    it('counts only its own district’s hex', () => {
        expect(mineScore(board, { 'hex.4.1': ['railroad.red'] }, 'claim.leadville.1')).toBe(0)
    })
})

describe('scoring marks', () => {
    it('mark each mine that scores this round and clear the rest, empty positions kept', () => {
        const before: MineTrackPosition[] = [
            mine('claim.leadville.1', 'dana', false),
            mine('claim.aspen.1', 'rhys', true),
            null,
            mine('claim.leadville.2', 'ann', false)
        ]
        expect(withScoringMarks(board, { 'hex.4.0': ['railroad.red'] }, before)).toEqual([
            mine('claim.leadville.1', 'dana', true),
            mine('claim.aspen.1', 'rhys', false),
            null,
            mine('claim.leadville.2', 'ann', true)
        ])
    })
})

describe('closing (close mines: the rulebook’s three examples)', () => {
    it('5 players, nothing scored: positions 1 to 5 close', () => {
        const mineTrack = trackScoring(15, 5, [])
        expect(positionsFromOne(closingPositions(mineTrack, 5))).toEqual([1, 2, 3, 4, 5])
    })

    it('4 players, positions 4, 6 and 7 scored: 4, 6 and 7 close, then unscoring 1', () => {
        const mineTrack = trackScoring(12, 4, [4, 6, 7])
        expect(positionsFromOne(closingPositions(mineTrack, 4))).toEqual([4, 6, 7, 1])
    })

    it('3 players, positions 2, 3, 5, 6, 7 and 8 scored: 2, 3 and 5 close', () => {
        const mineTrack = trackScoring(9, 3, [2, 3, 5, 6, 7, 8])
        expect(positionsFromOne(closingPositions(mineTrack, 3))).toEqual([2, 3, 5])
    })

    it('closes every mine when the track holds fewer than must close, skipping empty positions', () => {
        const mineTrack: MineTrackPosition[] = [
            mine('claim.leadville.1', 'dana', false),
            null,
            mine('claim.aspen.1', 'rhys', true),
            null,
            null,
            null,
            null,
            null,
            null
        ]
        expect(positionsFromOne(closingPositions(mineTrack, 3))).toEqual([3, 1])
    })
})

describe('the Replacement Order', () => {
    it('gives each closure’s owner the next box, in closing order, twice for two closures', () => {
        const mineTrack = trackScoring(12, 4, [4, 6, 7])
        expect(replacementOrderOf(mineTrack, closingPositions(mineTrack, 4))).toEqual([
            'tovah',
            'rhys',
            'ann',
            'dana'
        ])
        const twice = trackScoring(9, 3, [1, 4])
        expect(replacementOrderOf(twice, closingPositions(twice, 3))).toEqual([
            'dana',
            'dana',
            'rhys'
        ])
    })
})

describe('after closing', () => {
    it('slides the remaining mines up, scoring marks cleared, with the empty positions at the bottom', () => {
        const mineTrack = trackScoring(9, 3, [2, 3, 5, 6, 7, 8])
        const after = mineTrackAfterClosing(mineTrack, closingPositions(mineTrack, 3))
        expect(after).toEqual([
            mine('claim.leadville.1', 'dana'),
            mine('claim.leadville.4', 'dana'),
            mine('claim.leadville.6', 'ann'),
            mine('claim.leadville.7', 'dana'),
            mine('claim.leadville.8', 'rhys'),
            mine('claim.leadville.9', 'ann'),
            null,
            null,
            null
        ])
    })

    it('leaves the refills the empty positions from the top of the gap down', () => {
        const mineTrack = trackScoring(12, 4, [4, 6, 7])
        const after = mineTrackAfterClosing(mineTrack, closingPositions(mineTrack, 4))
        expect(positionsFromOne(emptyPositions(after))).toEqual([9, 10, 11, 12])
        expect(emptyPositions(trackScoring(12, 4, []))).toEqual([])
    })
})

describe('Big Bonus payees (build railroad track: building to a mine district)', () => {
    it('are the players with a mine of the district on the track, each once however many they have', () => {
        const mineTrack: MineTrackPosition[] = [
            mine('claim.aspen.2', 'rhys'),
            mine('claim.leadville.1', 'dana'),
            null,
            mine('claim.aspen.5', 'ann'),
            mine('claim.aspen.6', 'rhys')
        ]
        expect(bigBonusPayees(mineTrack, 'aspen')).toEqual(['rhys', 'ann'])
        expect(bigBonusPayees(mineTrack, 'leadville')).toEqual(['dana'])
        expect(bigBonusPayees(mineTrack, 'ouray')).toEqual([])
    })
})
