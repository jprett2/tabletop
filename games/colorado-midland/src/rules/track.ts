import type { HexId } from '../data/hexes.js'
import type { RailroadId } from '../data/railroads.js'
import type { Track } from '../model/gameState.js'

// The railroads with a cube in a hex; a large railroad appears once.
export function railroadsIn(track: Track, hexId: HexId): readonly RailroadId[] {
    return track[hexId] ?? []
}

// A railroad's cubes on the board, one per hex at most, from all its colour groups.
export function trackCount(track: Track, railroadId: RailroadId): number {
    return Object.values(track).filter((railroadIds) => railroadIds.includes(railroadId)).length
}

// A railroad never has two cubes in one hex.
export function hasTrackIn(track: Track, hexId: HexId, railroadId: RailroadId): boolean {
    return railroadsIn(track, hexId).includes(railroadId)
}

// The track once a cube of the railroad stands in the hex.
export function trackWith(
    track: Track,
    { hexId, railroadId }: { hexId: HexId; railroadId: RailroadId }
): Track {
    return { ...track, [hexId]: [...railroadsIn(track, hexId), railroadId] }
}
