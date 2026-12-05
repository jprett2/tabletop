import type { BoardMap } from '../data/boardMap.js'
import type { HexId } from '../data/hexes.js'
import { RAILROAD_IDS, type RailroadId } from '../data/railroads.js'
import type { SncfGameState, Track } from '../model/gameState.js'
import { hasSupply } from './supply.js'
import { hasTrackIn, railroadsIn } from './track.js'

// The placement test's clauses in order; the first that fails is the reason. `cuts-off-a-railroad`
// is the suburb rule's, which `suburbRuleRefusal` will test.
export type PlacementRefusal =
    | 'empty-box'
    | 'not-adjacent'
    | 'railroad-in-hex'
    | 'paris'
    | 'hex-full'
    | 'impassable-side'
    | 'cuts-off-a-railroad'

export type PlacementVerdict = { legal: true } | { legal: false; reason: PlacementRefusal }

// Build Railroad Track: the hex has room for one more railroad.
export function hasRoomIn(board: BoardMap, track: Track, hexId: HexId): boolean {
    return railroadsIn(track, hexId).length < board.capacity(hexId)
}

// Build Railroad Track: next to a hex holding the railroad's own cube, not across a heavy black
// line; another railroad's cube never connects it (rules-interpretations: Connection).
export function isAdjacentToOwnTrack(
    board: BoardMap,
    track: Track,
    railroadId: RailroadId,
    hexId: HexId
): boolean {
    return board.adjacentHexIds(hexId).some((adjacent) => hasTrackIn(track, adjacent, railroadId))
}

// Build Railroad Track: one cube of the railroad in the hex. The clauses: a cube in its box; next to
// its own track; not a hex it already holds; not Paris; room in the hex; not only across a heavy
// black line; and the suburb rule.
export function placementTest(
    board: BoardMap,
    state: SncfGameState,
    railroadId: RailroadId,
    hexId: HexId
): PlacementVerdict {
    const refusal =
        railroadRefusal(state, railroadId) ??
        hexRefusal(board, state, railroadId, hexId) ??
        suburbRuleRefusal(board, state, railroadId, hexId)
    return refusal === undefined ? { legal: true } : { legal: false, reason: refusal }
}

// Every hex the placement test passes for the railroad, in the map's reading order.
export function legalPlacements(
    board: BoardMap,
    state: SncfGameState,
    railroadId: RailroadId
): HexId[] {
    return [...placementsPassing(board, state, railroadId)]
}

// Whether the placement test passes anywhere for the railroad, without listing every hex.
export function hasLegalPlacement(
    board: BoardMap,
    state: SncfGameState,
    railroadId: RailroadId
): boolean {
    return placementsPassing(board, state, railroadId).next().done !== true
}

// Build Railroad Track: a railroad may be picked only if it can place a track, a cube in its box
// and a hex it may enter (rules-interpretations: Picking a railroad). In railroad order.
export function buildableRailroads(board: BoardMap, state: SncfGameState): RailroadId[] {
    return RAILROAD_IDS.filter((railroadId) => hasLegalPlacement(board, state, railroadId))
}

function* placementsPassing(
    board: BoardMap,
    state: SncfGameState,
    railroadId: RailroadId
): Generator<HexId> {
    if (railroadRefusal(state, railroadId) !== undefined) {
        return
    }
    for (const hex of board.hexes) {
        if (
            hexRefusal(board, state, railroadId, hex.id) === undefined &&
            suburbRuleRefusal(board, state, railroadId, hex.id) === undefined
        ) {
            yield hex.id
        }
    }
}

// Build Railroad Track: each track is a cube from the railroad's box.
function railroadRefusal(
    state: SncfGameState,
    railroadId: RailroadId
): PlacementRefusal | undefined {
    return hasSupply(state, railroadId) ? undefined : 'empty-box'
}

// Build Railroad Track: the clauses about the hex, in order. Paris comes before room, as it holds
// no railroad at all.
function hexRefusal(
    board: BoardMap,
    state: SncfGameState,
    railroadId: RailroadId,
    hexId: HexId
): PlacementRefusal | undefined {
    const touchesOwnTrack = board
        .touchingHexIds(hexId)
        .some((touching) => hasTrackIn(state.track, touching, railroadId))
    if (!touchesOwnTrack) {
        return 'not-adjacent'
    }
    if (hasTrackIn(state.track, hexId, railroadId)) {
        return 'railroad-in-hex'
    }
    if (board.isParis(hexId)) {
        return 'paris'
    }
    if (!hasRoomIn(board, state.track, hexId)) {
        return 'hex-full'
    }
    if (!isAdjacentToOwnTrack(board, state.track, railroadId, hexId)) {
        return 'impassable-side'
    }
    return undefined
}

// Build Railroad Track: no build may cut a railroad off from building out of its Paris Suburb to a
// city with no railroad in it. The hook for that rule's reach search, which follows; until it is
// written no placement is refused here.
function suburbRuleRefusal(
    _board: BoardMap,
    _state: SncfGameState,
    _railroadId: RailroadId,
    _hexId: HexId
): PlacementRefusal | undefined {
    return undefined
}
