import { Color } from '@tabletop/common'

// Five seat colours stand apart from the six railroad colours, so a seat is never read as a
// railroad. A sixth seat takes green, which the UI's seat palette draws in a hue apart from the
// green railroad's cubes; seats are dealt the other five first.
export const RAILROAD_FREE_SEAT_COLORS = [
    Color.Orange,
    Color.Pink,
    Color.Brown,
    Color.Gray,
    Color.White
]

export const SIXTH_SEAT_COLOR = Color.Green

export const SncfColors = [...RAILROAD_FREE_SEAT_COLORS, SIXTH_SEAT_COLOR]
