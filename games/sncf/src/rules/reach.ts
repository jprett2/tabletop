import type { BoardMap } from '../data/boardMap.js'
import type { HexId } from '../data/hexes.js'
import type { RailroadId } from '../data/railroads.js'
import type { Track } from '../model/gameState.js'
import { hasRoomIn, hasTrackIn, railroadsIn, trackHexesOf } from './track.js'

// The hexes the railroad could enter one after another from its track, or from the given hexes,
// under the placement rules but ignoring cube counts; in the map's reading order. The hexes it
// starts from are not among them. Shared by the suburb rule (France) and the end check (Germany).
export function reachableHexIds(
    board: BoardMap,
    track: Track,
    railroadId: RailroadId,
    from: readonly HexId[] = trackHexesOf(track, railroadId)
): HexId[] {
    const reached = new Set(walk(board, track, railroadId, from))
    return board.hexes.filter((hex) => reached.has(hex.id)).map((hex) => hex.id)
}

// Whether the railroad could enter, one hex after another, some hex that meets the goal.
export function reachesAny(
    board: BoardMap,
    track: Track,
    railroadId: RailroadId,
    isGoal: (hexId: HexId) => boolean,
    from: readonly HexId[] = trackHexesOf(track, railroadId)
): boolean {
    for (const hexId of walk(board, track, railroadId, from)) {
        if (isGoal(hexId)) {
            return true
        }
    }
    return false
}

// Build Railroad Track (France, the suburb rule): a city with no railroad in it.
export function isOpenCity(board: BoardMap, track: Track, hexId: HexId): boolean {
    return board.cityIn(hexId) !== undefined && railroadsIn(track, hexId).length === 0
}

// Build Railroad Track (France, the suburb rule): whether the railroad's network could still reach
// a city with no railroad in it.
export function canReachOpenCity(board: BoardMap, track: Track, railroadId: RailroadId): boolean {
    return reachesAny(board, track, railroadId, (hexId) => isOpenCity(board, track, hexId))
}

// Build Railroad Track: the railroad could enter the hex next, counts aside: not Paris, not a hex
// it already holds, and room for one more railroad. The board's adjacency already leaves out a
// hex across a heavy black line.
function mayEnter(board: BoardMap, track: Track, railroadId: RailroadId, hexId: HexId): boolean {
    return (
        !board.isParis(hexId) &&
        !hasTrackIn(track, hexId, railroadId) &&
        hasRoomIn(board, track, hexId)
    )
}

function* walk(
    board: BoardMap,
    track: Track,
    railroadId: RailroadId,
    from: readonly HexId[]
): Generator<HexId, void, undefined> {
    const seen = new Set<HexId>(from)
    const frontier = [...from]
    for (let hexId = frontier.pop(); hexId !== undefined; hexId = frontier.pop()) {
        for (const next of board.adjacentHexIds(hexId)) {
            if (seen.has(next)) {
                continue
            }
            seen.add(next)
            if (mayEnter(board, track, railroadId, next)) {
                frontier.push(next)
                yield next
            }
        }
    }
}
