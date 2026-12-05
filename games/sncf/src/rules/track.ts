import type { BoardMap } from '../data/boardMap.js'
import { isHexId, type HexId } from '../data/hexes.js'
import { RAILROAD_IDS, type RailroadId } from '../data/railroads.js'
import type { Track } from '../model/gameState.js'

// Build Railroad Track: the railroads with a cube in a hex, in placement order.
export function railroadsIn(track: Track, hexId: HexId): readonly RailroadId[] {
    return track[hexId] ?? []
}

// The hexes holding the railroad's cubes, in the order the track lists them.
export function trackHexesOf(track: Track, railroadId: RailroadId): HexId[] {
    return Object.entries(track)
        .filter(([, railroadIds]) => railroadIds.includes(railroadId))
        .map(([hexId]) => hexId)
        .filter(isHexId)
}

// Components: a railroad's cubes on the map, one per hex at most (Build Railroad Track).
export function trackCount(track: Track, railroadId: RailroadId): number {
    return Object.values(track).filter((railroadIds) => railroadIds.includes(railroadId)).length
}

// Germany, Start a Railroad: a railroad has started once it has any track.
export function hasTrack(track: Track, railroadId: RailroadId): boolean {
    return Object.values(track).some((railroadIds) => railroadIds.includes(railroadId))
}

// Build Railroad Track: the hex has room for one more railroad.
export function hasRoomIn(board: BoardMap, track: Track, hexId: HexId): boolean {
    return railroadsIn(track, hexId).length < board.capacity(hexId)
}

// Build Railroad Track: a railroad never has two cubes in one hex.
export function hasTrackIn(track: Track, hexId: HexId, railroadId: RailroadId): boolean {
    return railroadsIn(track, hexId).includes(railroadId)
}

// Germany, Start a Railroad: the railroads with track, in railroad order.
export function startedRailroads(track: Track): RailroadId[] {
    return RAILROAD_IDS.filter((railroadId) => hasTrack(track, railroadId))
}

// Build Railroad Track: the track once a cube of the railroad stands in the hex.
export function trackWith(
    track: Track,
    { hexId, railroadId }: { hexId: HexId; railroadId: RailroadId }
): Track {
    return { ...track, [hexId]: [...railroadsIn(track, hexId), railroadId] }
}
