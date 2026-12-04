import { CUBES_PER_COLOUR_GROUP, type RailroadId } from '../data/railroads.js'
import type { StartedRailroad, Track } from '../model/gameState.js'
import { trackCount } from './track.js'

// A railroad's cubes are those of every colour group it holds, its starting cube included.
export function cubesLeft(track: Track, railroad: StartedRailroad): number {
    return CUBES_PER_COLOUR_GROUP * railroad.groups.length - trackCount(track, railroad.id)
}

export function startedRailroad(
    railroads: readonly StartedRailroad[],
    railroadId: RailroadId
): StartedRailroad | undefined {
    return railroads.find((railroad) => railroad.id === railroadId)
}
