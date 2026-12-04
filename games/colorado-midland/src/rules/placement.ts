import type { BoardMap } from '../data/boardMap.js'
import type { HexId } from '../data/hexes.js'
import { RAILROAD_IDS, type RailroadId } from '../data/railroads.js'
import type { ColoradoMidlandGameState, StartedRailroad, Track } from '../model/gameState.js'
import { cubesLeft, startedRailroad } from './supply.js'
import { hasTrackIn, railroadsIn } from './track.js'

// What a placement reads: the board's track and the started railroads.
export type BuildPosition = Pick<ColoradoMidlandGameState, 'track' | 'railroads'>

// The placement test's clauses in order; the first that fails is the reason.
export type PlacementRefusal =
    | 'railroad-not-started'
    | 'no-cubes-left'
    | 'cost-over-points-left'
    | 'railroad-in-hex'
    | 'hex-full'
    | 'not-adjacent-to-own-track'

export type PlacementVerdict =
    { legal: true; cost: number } | { legal: false; reason: PlacementRefusal }

export type LegalPlacement = {
    railroadId: RailroadId
    hexId: HexId
    cost: number
}

// Capacity counts railroads, a large one once (rules-interpretations: Capacity counts railroads).
export function hasRoomIn(board: BoardMap, track: Track, hexId: HexId): boolean {
    return railroadsIn(track, hexId).length < board.capacity(hexId)
}

// Next to a hex holding the railroad's own track, never through another railroad's cube or across a
// red side (rules-interpretations: Connection by own track).
export function isAdjacentToOwnTrack(
    board: BoardMap,
    track: Track,
    railroadId: RailroadId,
    hexId: HexId
): boolean {
    return board.adjacentHexIds(hexId).some((adjacent) => hasTrackIn(track, adjacent, railroadId))
}

// Build Railroad Track: one cube of a started railroad in one hex, judged on the board as it stands
// (rules-interpretations: Placement by placement).
export function placementTest(
    board: BoardMap,
    position: BuildPosition,
    railroadId: RailroadId,
    hexId: HexId,
    pointsLeft: number
): PlacementVerdict {
    const railroad = startedRailroad(position.railroads, railroadId)
    if (!railroad) {
        return { legal: false, reason: 'railroad-not-started' }
    }
    const refusal =
        railroadRefusal(position.track, railroad) ??
        hexRefusal(board, position.track, railroadId, hexId, pointsLeft)
    return refusal ? { legal: false, reason: refusal } : { legal: true, cost: board.cost(hexId) }
}

// Every placement that passes the placement test, by railroad in colour-group order, then by hex in
// the board's reading order.
export function legalPlacements(
    board: BoardMap,
    position: BuildPosition,
    pointsLeft: number
): LegalPlacement[] {
    return [...placementsPassing(board, position, pointsLeft)]
}

// A Build goes on while this holds: no look-ahead to whether the rest of the points can be spent
// (rules-interpretations: Placement by placement).
export function anyPlacementFits(
    board: BoardMap,
    position: BuildPosition,
    pointsLeft: number
): boolean {
    return placementsPassing(board, position, pointsLeft).next().done !== true
}

// The placements the placement test passes, judged one at a time on the board as it stands.
function* placementsPassing(
    board: BoardMap,
    position: BuildPosition,
    pointsLeft: number
): Generator<LegalPlacement> {
    for (const railroadId of RAILROAD_IDS) {
        const railroad = startedRailroad(position.railroads, railroadId)
        if (!railroad || railroadRefusal(position.track, railroad)) {
            continue
        }
        for (const hex of board.hexes) {
            if (!hexRefusal(board, position.track, railroadId, hex.id, pointsLeft)) {
                yield { railroadId, hexId: hex.id, cost: board.cost(hex.id) }
            }
        }
    }
}

// A railroad with no cubes left builds no more (rules-interpretations: A railroad out of cubes).
function railroadRefusal(track: Track, railroad: StartedRailroad): PlacementRefusal | undefined {
    return cubesLeft(track, railroad) > 0 ? undefined : 'no-cubes-left'
}

// The hex's clauses in order: its cost within the points left, no cube of the railroad there yet,
// room for another railroad, and a side shared with the railroad's own track.
function hexRefusal(
    board: BoardMap,
    track: Track,
    railroadId: RailroadId,
    hexId: HexId,
    pointsLeft: number
): PlacementRefusal | undefined {
    if (board.cost(hexId) > pointsLeft) {
        return 'cost-over-points-left'
    }
    if (hasTrackIn(track, hexId, railroadId)) {
        return 'railroad-in-hex'
    }
    if (!hasRoomIn(board, track, hexId)) {
        return 'hex-full'
    }
    if (!isAdjacentToOwnTrack(board, track, railroadId, hexId)) {
        return 'not-adjacent-to-own-track'
    }
    return undefined
}
