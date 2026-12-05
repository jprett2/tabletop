import { assert } from '@tabletop/common'
import type { BoardMap } from '../data/boardMap.js'
import type { RailroadColour } from '../data/colours.js'
import { isHexId, type HexId } from '../data/hexes.js'
import type { CityId, RailroadId } from '../data/ids.js'
import type { RailroadStates, Track } from '../model/gameState.js'

// The railroads with a cube in a hex.
export function railroadsIn(track: Track, hexId: HexId): readonly RailroadId[] {
    return track[hexId] ?? []
}

// A railroad never has two cubes in one hex (rules-interpretations: One cube per railroad per hex).
export function hasTrackIn(track: Track, hexId: HexId, railroadId: RailroadId): boolean {
    return railroadsIn(track, hexId).includes(railroadId)
}

// The hexes holding the railroad's cubes.
export function hexesOf(track: Track, railroadId: RailroadId): HexId[] {
    return hexIdsOf(track).filter((hexId) => hasTrackIn(track, hexId, railroadId))
}

// The cities the railroad connects: those its cubes stand in, the home city included.
export function citiesReached(board: BoardMap, track: Track, railroadId: RailroadId): CityId[] {
    return hexesOf(track, railroadId).flatMap((hexId) => board.cityIn(hexId) ?? [])
}

// The track once a cube of the railroad stands in the hex.
export function trackWith(
    track: Track,
    { hexId, railroadId }: { hexId: HexId; railroadId: RailroadId }
): Track {
    return { ...track, [hexId]: [...railroadsIn(track, hexId), railroadId] }
}

// The colour a railroad took when chartered; only a chartered railroad has cubes.
export function colourOf(railroads: RailroadStates, railroadId: RailroadId): RailroadColour {
    const railroad = railroads[railroadId]
    assert(railroad?.status === 'chartered', `${railroadId} is not chartered`)
    return railroad.colour
}

// The hexes holding any cube.
export function hexIdsOf(track: Track): HexId[] {
    return Object.keys(track).filter(isHexId)
}
