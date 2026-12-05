import { CUBE_SUPPLY, RAILROAD_COLOURS, type RailroadColour } from '../data/colours.js'
import type { BoardPosition } from '../model/gameState.js'
import { colourOf } from './track.js'

// The cubes of a colour left in supply: every railroad of the colour shares them, and each
// chartered railroad's cube on its Charter share counts against them (rules-interpretations:
// Supply counts the Charter cube).
export function cubesLeft(position: BoardPosition, colour: RailroadColour): number {
    return CUBE_SUPPLY[colour] - cubesOnTheMap(position, colour) - charterCubes(position, colour)
}

// The colours with a cube on the map, in the colours' order; a cube on a Charter share is not on
// the map.
export function coloursOnTheMap(position: BoardPosition): RailroadColour[] {
    return RAILROAD_COLOURS.filter((colour) => cubesOnTheMap(position, colour) > 0)
}

function cubesOnTheMap({ track, railroads }: BoardPosition, colour: RailroadColour): number {
    return Object.values(track)
        .flat()
        .filter((railroadId) => colourOf(railroads, railroadId) === colour).length
}

function charterCubes({ railroads }: BoardPosition, colour: RailroadColour): number {
    return Object.values(railroads).filter(
        (railroad) => railroad?.status === 'chartered' && railroad.colour === colour
    ).length
}
