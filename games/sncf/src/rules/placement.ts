import type { BoardMap } from '../data/boardMap.js'
import type { HexId } from '../data/hexes.js'
import { RAILROAD_IDS, type RailroadId } from '../data/railroads.js'
import type { SncfProjectedState, Track } from '../model/gameState.js'
import { canReachOpenCity } from './reach.js'
import { hasSupply } from './supply.js'
import { hasRoomIn, hasTrackIn, trackWith } from './track.js'

// The placement test's clauses in order; the first that fails is the reason. `cuts-off-a-railroad`
// is the suburb rule's.
export type PlacementRefusal =
    | 'empty-box'
    | 'not-adjacent'
    | 'railroad-in-hex'
    | 'paris'
    | 'hex-full'
    | 'impassable-side'
    | 'cuts-off-a-railroad'

export type PlacementVerdict = { legal: true } | { legal: false; reason: PlacementRefusal }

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
    state: SncfProjectedState,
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
    state: SncfProjectedState,
    railroadId: RailroadId
): HexId[] {
    return [...placementsPassing(board, state, railroadId)]
}

// Whether the placement test passes anywhere for the railroad, without listing every hex.
export function hasLegalPlacement(
    board: BoardMap,
    state: SncfProjectedState,
    railroadId: RailroadId
): boolean {
    return placementsPassing(board, state, railroadId).next().done !== true
}

// Build Railroad Track: a railroad may be picked only if it can place a track, a cube in its box
// and a hex it may enter (rules-interpretations: Picking a railroad). In railroad order.
export function buildableRailroads(board: BoardMap, state: SncfProjectedState): RailroadId[] {
    return RAILROAD_IDS.filter((railroadId) => hasLegalPlacement(board, state, railroadId))
}

function* placementsPassing(
    board: BoardMap,
    state: SncfProjectedState,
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
    state: SncfProjectedState,
    railroadId: RailroadId
): PlacementRefusal | undefined {
    return hasSupply(state, railroadId) ? undefined : 'empty-box'
}

// Build Railroad Track: the clauses about the hex, in order. Paris comes before room, as it holds
// no railroad at all.
function hexRefusal(
    board: BoardMap,
    state: SncfProjectedState,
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

// Build Railroad Track (France): the railroads other than the builder whose networks could reach a
// city with no railroad in it before its cube stands in the hex, and could not after it. A railroad
// that could reach none before loses nothing (rules-interpretations: The suburb rule).
export function railroadsCutOffBy(
    board: BoardMap,
    track: Track,
    railroadId: RailroadId,
    hexId: HexId
): RailroadId[] {
    const after = trackWith(track, { hexId, railroadId })
    return RAILROAD_IDS.filter(
        (other) =>
            other !== railroadId &&
            canReachOpenCity(board, track, other) &&
            !canReachOpenCity(board, after, other)
    )
}

// Build Railroad Track: no build may cut a railroad off from building out of its Paris Suburb to a
// city with no railroad in it; every railroad is protected, all game, from its whole network, and
// the builder may close its own way out. Germany has no Paris Suburbs, so the rule falls away there.
function suburbRuleRefusal(
    board: BoardMap,
    state: SncfProjectedState,
    railroadId: RailroadId,
    hexId: HexId
): PlacementRefusal | undefined {
    if (board.suburbHexIds().length === 0) {
        return undefined
    }
    return railroadsCutOffBy(board, state.track, railroadId, hexId).length > 0
        ? 'cuts-off-a-railroad'
        : undefined
}
