import { Color } from '@tabletop/common'
import * as Type from 'typebox'

// A railroad is named by the colour group it started with; a group it takes over keeps its own id
// in the railroad's list of groups.
export const RAILROAD_IDS = [
    'railroad.purple',
    'railroad.blue',
    'railroad.yellow',
    'railroad.green',
    'railroad.red',
    'railroad.brown'
] as const

export const RailroadId = Type.Enum(RAILROAD_IDS)
export type RailroadId = Type.Static<typeof RailroadId>

export const CUBES_PER_COLOUR_GROUP = 32

export const MAX_COLOUR_GROUPS_PER_RAILROAD = 3

export type RailroadDefinition = {
    readonly id: RailroadId
    readonly name: string
    readonly color: Color
}

export const RAILROADS: readonly RailroadDefinition[] = [
    { id: 'railroad.purple', name: 'Purple', color: Color.Purple },
    { id: 'railroad.blue', name: 'Blue', color: Color.Blue },
    { id: 'railroad.yellow', name: 'Yellow', color: Color.Yellow },
    { id: 'railroad.green', name: 'Green', color: Color.Green },
    { id: 'railroad.red', name: 'Red', color: Color.Red },
    { id: 'railroad.brown', name: 'Brown', color: Color.Brown }
]
