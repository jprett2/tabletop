import * as Type from 'typebox'

// The six cube colours, which railroads take when chartered; several railroads may share one.
export const RAILROAD_COLOURS = ['green', 'yellow', 'red', 'blue', 'black', 'purple'] as const

export const RailroadColour = Type.Enum(RAILROAD_COLOURS)
export type RailroadColour = Type.Static<typeof RailroadColour>

// The cubes of each colour in the game, shared by every railroad of that colour.
export const CUBE_SUPPLY: Readonly<Record<RailroadColour, number>> = {
    green: 32,
    yellow: 26,
    red: 20,
    blue: 16,
    black: 12,
    purple: 6
}
