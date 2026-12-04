import { assertExists } from '@tabletop/common'
import type { BoardMap } from '../data/boardMap.js'
import { claimDistrict, claimVp, type ClaimId } from '../data/claims.js'
import type { DistrictId } from '../data/coloradoMap.js'
import { closuresPerRound, type PlayerCount } from '../data/playerCounts.js'
import {
    emptyMineTrack,
    type MineOnTrack,
    type MineTrackPosition,
    type Track
} from '../model/gameState.js'
import { railroadsIn } from './track.js'

// Score Mining VP: nothing with no railroad in the district's hex, the claim's value with one,
// double with two or three. A large railroad is one railroad
// (rules-interpretations: Scoring counts railroads).
export function mineScore(board: BoardMap, track: Track, claimId: ClaimId): number {
    const railroads = railroadsIn(track, board.districtHexId(claimDistrict(claimId))).length
    if (railroads === 0) {
        return 0
    }
    return railroads === 1 ? claimVp(claimId) : 2 * claimVp(claimId)
}

// Score Mining VP: each mine that scores this round is marked for the closing step.
export function withScoringMarks(
    board: BoardMap,
    track: Track,
    mineTrack: readonly MineTrackPosition[]
): MineTrackPosition[] {
    return mineTrack.map((position) =>
        position === null
            ? null
            : { ...position, scored: mineScore(board, track, position.claimId) > 0 }
    )
}

// Close Mines: as many as there are players, scoring mines topmost first, then unscoring ones
// topmost first; every mine when the track holds fewer. Positions are indices from the top.
export function closingPositions(
    mineTrack: readonly MineTrackPosition[],
    playerCount: PlayerCount
): number[] {
    const occupied = mineTrack.flatMap((position, index) => (position === null ? [] : [index]))
    const scored = occupied.filter((index) => mineAt(mineTrack, index).scored)
    const unscored = occupied.filter((index) => !mineAt(mineTrack, index).scored)
    return [...scored, ...unscored].slice(0, closuresPerRound(playerCount))
}

// Close Mines: each closure's owner takes the next Replacement Order box.
export function replacementOrderOf(
    mineTrack: readonly MineTrackPosition[],
    closing: readonly number[]
): string[] {
    return closing.map((index) => mineAt(mineTrack, index).playerId)
}

// Close Mines: the remaining mines move up to close the gaps; the round's scoring marks go with the
// round.
export function mineTrackAfterClosing(
    mineTrack: readonly MineTrackPosition[],
    closing: readonly number[]
): MineTrackPosition[] {
    const remaining = mineTrack.flatMap((position, index): MineOnTrack[] =>
        position === null || closing.includes(index) ? [] : [{ ...position, scored: false }]
    )
    return [...remaining, ...emptyMineTrack(mineTrack.length - remaining.length)]
}

// Shut Down a Mine: the mine leaves the track, every mine below it moves up one position, and the
// replacement goes in the position just below the last mine; with no replacement, it stays empty.
export function mineTrackAfterShutDown(
    mineTrack: readonly MineTrackPosition[],
    shutDown: number,
    replacement: MineOnTrack | undefined
): MineTrackPosition[] {
    const remaining = mineTrack.flatMap((position, index): MineOnTrack[] =>
        position === null || index === shutDown ? [] : [position]
    )
    const placed = replacement === undefined ? remaining : [...remaining, replacement]
    return [...placed, ...emptyMineTrack(mineTrack.length - placed.length)]
}

// The positions a refill fills, from the top of the gap down.
export function emptyPositions(mineTrack: readonly MineTrackPosition[]): number[] {
    return mineTrack.flatMap((position, index) => (position === null ? [index] : []))
}

// Big Bonus: every player with a mine of the district on the track, once each, in track order.
export function bigBonusPayees(
    mineTrack: readonly MineTrackPosition[],
    districtId: DistrictId
): string[] {
    const owners = mineTrack.flatMap((position) =>
        position !== null && claimDistrict(position.claimId) === districtId
            ? [position.playerId]
            : []
    )
    return [...new Set(owners)]
}

function mineAt(mineTrack: readonly MineTrackPosition[], index: number): MineOnTrack {
    const position = mineTrack[index]
    assertExists(position, `No mine at position ${index + 1}`)
    return position
}
