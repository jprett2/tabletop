import * as Type from 'typebox'
import { Color } from '@tabletop/common'
import type { MapId } from './maps.js'

export const RAILROAD_IDS = [
    'railroad.red',
    'railroad.blue',
    'railroad.green',
    'railroad.yellow',
    'railroad.purple',
    'railroad.black'
] as const

export const RailroadId = Type.Enum(RAILROAD_IDS)
export type RailroadId = Type.Static<typeof RailroadId>

// Components: 33 cubes of each colour; each is track on the map, a share in a player's hand, the
// railroad's points marker, or in its box (rules-interpretations: Cubes).
export const CUBES_PER_RAILROAD = 33

// Setup: one cube of each colour marks the railroad's points for the whole game.
export const MARKERS_PER_RAILROAD = 1

// Setup: on France each railroad starts with one cube in a Paris Suburb; Germany has none.
export const STARTING_TRACK_PER_RAILROAD: Readonly<Record<MapId, number>> = {
    'map.fr': 1,
    'map.de': 0
}

// Germany, Start a Railroad: a map with no start hexes starts each railroad by this action instead.
export function startsByAction(mapId: MapId): boolean {
    return STARTING_TRACK_PER_RAILROAD[mapId] === 0
}

export type RailroadDefinition = {
    readonly id: RailroadId
    readonly printedName: string
    // The cube colour. Its drawn value is the UI palette's; until the palette is drawn, the seat
    // palette's value for this colour stands in.
    readonly colour: Color
}

export const RAILROADS: readonly RailroadDefinition[] = [
    { id: 'railroad.red', printedName: 'Red', colour: Color.Red },
    { id: 'railroad.blue', printedName: 'Blue', colour: Color.Blue },
    { id: 'railroad.green', printedName: 'Green', colour: Color.Green },
    { id: 'railroad.yellow', printedName: 'Yellow', colour: Color.Yellow },
    { id: 'railroad.purple', printedName: 'Purple', colour: Color.Purple },
    { id: 'railroad.black', printedName: 'Black', colour: Color.Black }
]

// Setup: the cubes of one colour that go into the bag for the opening draw, all but the marker
// and, on France, the suburb's starting cube.
export function bagCubesPerRailroad(mapId: MapId): number {
    return CUBES_PER_RAILROAD - MARKERS_PER_RAILROAD - STARTING_TRACK_PER_RAILROAD[mapId]
}

// One value for each railroad, keyed by its id.
export function everyRailroad<Value>(value: Value): Record<RailroadId, Value> {
    return {
        'railroad.red': value,
        'railroad.blue': value,
        'railroad.green': value,
        'railroad.yellow': value,
        'railroad.purple': value,
        'railroad.black': value
    }
}
