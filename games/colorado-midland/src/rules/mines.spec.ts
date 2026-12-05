import { describe, expect, it } from 'vitest'
import { BoardMap } from '../data/boardMap.js'
import type { ClaimCounts } from '../data/claims.js'
import type { MineTrackPosition, StartedRailroad } from '../model/gameState.js'
import { FIXTURE_MAP } from '../testing/fixtureMap.js'
import { mine } from '../testing/fixtures.js'
import {
    bigBonusPayees,
    closingPositions,
    emptyPositions,
    mineScore,
    mineTrackAfterClosing,
    nextClaimNumber,
    nextRefill,
    replacementBoxes,
    withScoringMarks
} from './mines.js'
import { trackWith } from './track.js'

const board = new BoardMap(FIXTURE_MAP)

const SEAT_IDS = ['dana', 'rhys', 'ann', 'tovah', 'imre']

// A full track of Leadville mines, owners in seat order round the table, the listed positions
// (counted from 1, as the board numbers them) marked as scoring.
function trackScoring(length: number, playerCount: number, scoredPositions: number[]) {
    return Array.from({ length }, (_, index) =>
        mine('leadville', SEAT_IDS[index % playerCount], scoredPositions.includes(index + 1))
    )
}

function positionsFromOne(indices: number[]): number[] {
    return indices.map((index) => index + 1)
}

describe('a mine’s score (score mining VP)', () => {
    it('is nothing with no railroad in its district', () => {
        expect(mineScore(board, {}, 'leadville')).toBe(0)
    })

    it('is the claim’s value with one railroad in its district', () => {
        expect(mineScore(board, { 'hex.4.0': ['railroad.red'] }, 'leadville')).toBe(2)
        expect(mineScore(board, { 'hex.4.1': ['railroad.red'] }, 'aspen')).toBe(3)
    })

    it('is double the value with two or three railroads in its district', () => {
        expect(
            mineScore(board, { 'hex.4.0': ['railroad.red', 'railroad.blue'] }, 'leadville')
        ).toBe(4)
        expect(
            mineScore(
                board,
                { 'hex.4.0': ['railroad.red', 'railroad.blue', 'railroad.green'] },
                'leadville'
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
        expect(mineScore(board, alone, 'leadville')).toBe(2)
        const withRed = trackWith(alone, { hexId: leadville, railroadId: 'railroad.red' })
        expect(mineScore(board, withRed, 'leadville')).toBe(4)
    })

    it('counts only its own district’s hex', () => {
        expect(mineScore(board, { 'hex.4.1': ['railroad.red'] }, 'leadville')).toBe(0)
    })
})

describe('scoring marks', () => {
    it('mark each mine that scores this round and clear the rest, empty positions kept', () => {
        const top = mine('leadville', 'dana', false)
        const second = mine('aspen', 'rhys', true)
        const fourth = mine('leadville', 'ann', false)
        const before: MineTrackPosition[] = [top, second, null, fourth]
        expect(withScoringMarks(board, { 'hex.4.0': ['railroad.red'] }, before)).toEqual([
            { ...top, scored: true },
            { ...second, scored: false },
            null,
            { ...fourth, scored: true }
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
            mine('leadville', 'dana', false),
            null,
            mine('aspen', 'rhys', true),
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
        const boxes = replacementBoxes(mineTrack, closingPositions(mineTrack, 4))
        expect(boxes.map((box) => box.playerId)).toEqual(['tovah', 'rhys', 'ann', 'dana'])
        const twice = trackScoring(9, 3, [1, 4])
        expect(
            replacementBoxes(twice, closingPositions(twice, 3)).map((box) => box.playerId)
        ).toEqual(['dana', 'dana', 'rhys'])
    })

    it('fills the gap from its top: box by box, the positions below the remaining mines', () => {
        const mineTrack = trackScoring(12, 4, [4, 6, 7])
        expect(
            replacementBoxes(mineTrack, closingPositions(mineTrack, 4)).map((box) => box.position)
        ).toEqual([8, 9, 10, 11])
        const gapped = [...trackScoring(8, 3, [2, 3]), null]
        expect(
            replacementBoxes(gapped, closingPositions(gapped, 3)).map((box) => box.position)
        ).toEqual([5, 6, 7])
    })
})

describe('the next refill (Close Mines: refilling in Replacement Order)', () => {
    const remaining = trackScoring(6, 3, [])
    const replacementOrder = [
        { playerId: 'rhys', position: 6 },
        { playerId: 'ann', position: 7 },
        { playerId: 'rhys', position: 8 }
    ]
    const holding = (counts: Record<string, ClaimCounts>) =>
        SEAT_IDS.slice(0, 3).map((playerId) => ({ playerId, holdings: counts[playerId] ?? {} }))

    it('is the first box whose position is still empty', () => {
        const players = holding({ rhys: { aspen: 2 }, ann: { aspen: 1 } })
        const mineTrack = [...remaining, null, null, null]
        expect(nextRefill({ mineTrack, replacementOrder, players })).toEqual(replacementOrder[0])
        mineTrack[6] = mine('aspen', 'rhys')
        expect(nextRefill({ mineTrack, replacementOrder, players })).toEqual(replacementOrder[1])
        mineTrack[7] = mine('aspen', 'ann')
        expect(nextRefill({ mineTrack, replacementOrder, players })).toEqual(replacementOrder[2])
        mineTrack[8] = mine('aspen', 'rhys')
        expect(nextRefill({ mineTrack, replacementOrder, players })).toBeUndefined()
    })

    it('skips a player with empty Holdings, whose position stays empty', () => {
        const mineTrack = [...remaining, mine('aspen', 'rhys'), null, null]
        const players = holding({ rhys: { aspen: 1 }, ann: {} })
        expect(nextRefill({ mineTrack, replacementOrder, players })).toEqual(replacementOrder[2])
        expect(
            nextRefill({ mineTrack, replacementOrder, players: holding({ ann: {} }) })
        ).toBeUndefined()
    })

    it('is nothing outside the refills', () => {
        expect(
            nextRefill({
                mineTrack: [...remaining, null, null, null],
                replacementOrder: [],
                players: holding({ rhys: { aspen: 2 } })
            })
        ).toBeUndefined()
    })
})

describe('after closing', () => {
    it('slides the remaining mines up under their own ids, scoring marks cleared, with the empty positions at the bottom', () => {
        const mineTrack = trackScoring(9, 3, [2, 3, 5, 6, 7, 8])
        const after = mineTrackAfterClosing(mineTrack, closingPositions(mineTrack, 3))
        expect(after).toEqual([
            ...[0, 3, 5, 6, 7, 8].map((index) => ({ ...mineTrack[index], scored: false })),
            null,
            null,
            null
        ])
        expect(after.map((position) => position?.playerId)).toEqual([
            'dana',
            'dana',
            'ann',
            'dana',
            'rhys',
            'ann',
            undefined,
            undefined,
            undefined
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
            mine('aspen', 'rhys'),
            mine('leadville', 'dana'),
            null,
            mine('aspen', 'ann'),
            mine('aspen', 'rhys')
        ]
        expect(bigBonusPayees(mineTrack, 'aspen')).toEqual(['rhys', 'ann'])
        expect(bigBonusPayees(mineTrack, 'leadville')).toEqual(['dana'])
        expect(bigBonusPayees(mineTrack, 'ouray')).toEqual([])
    })
})

describe('claim numbers (claim names)', () => {
    it('numbers a new mine after its district’s mines on the track and those closed or shut down', () => {
        const mineTrack: MineTrackPosition[] = [
            mine('leadville', 'dana'),
            mine('aspen', 'rhys'),
            mine('leadville', 'ann'),
            null
        ]
        const discards: ClaimCounts = { leadville: 2, creede: 1 }
        expect(nextClaimNumber(mineTrack, discards, 'leadville')).toBe(5)
        expect(nextClaimNumber(mineTrack, discards, 'aspen')).toBe(2)
        expect(nextClaimNumber(mineTrack, discards, 'creede')).toBe(2)
        expect(nextClaimNumber(mineTrack, discards, 'telluride')).toBe(1)
    })
})
