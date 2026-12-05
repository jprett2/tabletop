import { assertExists } from '@tabletop/common'
import type { BoardMap } from '../data/boardMap.js'
import { DISTRICT_VP, claimCount, totalClaims, type ClaimCounts } from '../data/claims.js'
import type { DistrictId } from '../data/coloradoMap.js'
import { closuresPerRound, type PlayerCount } from '../data/playerCounts.js'
import {
    emptyMineTrack,
    type ColoradoMidlandGameState,
    type HydratedColoradoMidlandGameState,
    type MineOnTrack,
    type MineTrackPosition,
    type ReplacementBox,
    type Track
} from '../model/gameState.js'
import { railroadsIn } from './track.js'

// A claim placed on the Mine Track becomes a mine with an id of its own, drawn from the public
// stream so a game replays it identically (rules-interpretations: A mine named by its id), and the
// next of its district's cards (rules-interpretations: Claim names).
export function newMine(
    state: HydratedColoradoMidlandGameState,
    districtId: DistrictId,
    playerId: string
): MineOnTrack {
    return {
        mineId: state.getPublicPrng().randId(),
        districtId,
        claimNumber: nextClaimNumber(state.mineTrack, state.discards, districtId),
        playerId,
        scored: false
    }
}

// Which of its district's cards the next claim placed is: one past the district's claims placed
// before it, those on the Mine Track and those closed or shut down (rules-interpretations: Claim
// names).
export function nextClaimNumber(
    mineTrack: readonly MineTrackPosition[],
    discards: ClaimCounts,
    districtId: DistrictId
): number {
    const onTrack = mineTrack.filter((mine) => mine?.districtId === districtId).length
    return onTrack + claimCount(discards, districtId) + 1
}

// Score Mining VP: nothing with no railroad in the district's hex, the claim's value with one,
// double with two or three. A large railroad is one railroad
// (rules-interpretations: Scoring counts railroads).
export function mineScore(board: BoardMap, track: Track, districtId: DistrictId): number {
    const railroads = railroadsIn(track, board.districtHexId(districtId)).length
    if (railroads === 0) {
        return 0
    }
    return railroads === 1 ? DISTRICT_VP[districtId] : 2 * DISTRICT_VP[districtId]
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
            : { ...position, scored: mineScore(board, track, position.districtId) > 0 }
    )
}

// Close Mines: as many as there are players, scoring mines topmost first, then unscoring ones
// topmost first; every mine when the track holds fewer (rules-interpretations: Closing). Positions
// are indices from the top.
export function closingPositions(
    mineTrack: readonly MineTrackPosition[],
    playerCount: PlayerCount
): number[] {
    const occupied = mineTrack.flatMap((position, index) => (position === null ? [] : [index]))
    const scored = occupied.filter((index) => mineAt(mineTrack, index).scored)
    const unscored = occupied.filter((index) => !mineAt(mineTrack, index).scored)
    return [...scored, ...unscored].slice(0, closuresPerRound(playerCount))
}

// Close Mines: each closure's owner takes the next Replacement Order box. Once the remaining mines
// move up, the boxes refill the gap from its top: the first box the position just below the last
// remaining mine, and so on down.
export function replacementBoxes(
    mineTrack: readonly MineTrackPosition[],
    closing: readonly number[]
): ReplacementBox[] {
    const remaining = mineTrack.filter((position) => position !== null).length - closing.length
    return closing.map((index, box) => ({
        playerId: mineAt(mineTrack, index).playerId,
        position: remaining + box
    }))
}

// What the refills read: the track, the Replacement Order and each player's Holdings.
export type RefillPosition = Pick<ColoradoMidlandGameState, 'mineTrack' | 'replacementOrder'> & {
    players: readonly Pick<ColoradoMidlandGameState['players'][number], 'playerId' | 'holdings'>[]
}

// Refilling: in Replacement Order, the first box whose position is still empty and whose player
// still holds a claim. A player with empty Holdings is skipped and their position stays empty
// (rules-interpretations: Refilling). Nothing once every box is filled or skipped, or outside the
// end of a round.
export function nextRefill(position: RefillPosition): ReplacementBox | undefined {
    return position.replacementOrder.find(
        (box) =>
            position.mineTrack[box.position] === null &&
            position.players.some(
                (player) => player.playerId === box.playerId && totalClaims(player.holdings) > 0
            )
    )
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
// replacement goes in the position just below the last mine; with no replacement, it stays empty
// (rules-interpretations: Shut down).
export function mineTrackAfterShutDown(
    mineTrack: readonly MineTrackPosition[],
    shutDownMineId: string,
    replacement: MineOnTrack | undefined
): MineTrackPosition[] {
    const remaining = mineTrack.flatMap((position): MineOnTrack[] =>
        position === null || position.mineId === shutDownMineId ? [] : [position]
    )
    const placed = replacement === undefined ? remaining : [...remaining, replacement]
    return [...placed, ...emptyMineTrack(mineTrack.length - placed.length)]
}

// The positions a refill fills, from the top of the gap down.
export function emptyPositions(mineTrack: readonly MineTrackPosition[]): number[] {
    return mineTrack.flatMap((position, index) => (position === null ? [index] : []))
}

// Big Bonus: every player with a mine of the district on the track, once each, in track order
// (rules-interpretations: Big Bonus).
export function bigBonusPayees(
    mineTrack: readonly MineTrackPosition[],
    districtId: DistrictId
): string[] {
    const owners = mineTrack.flatMap((position) =>
        position !== null && position.districtId === districtId ? [position.playerId] : []
    )
    return [...new Set(owners)]
}

// The mine at a position the closing step has found occupied.
function mineAt(mineTrack: readonly MineTrackPosition[], index: number): MineOnTrack {
    const position = mineTrack[index]
    assertExists(position, `No mine at position ${index + 1}`)
    return position
}
