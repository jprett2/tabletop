import { Color } from '@tabletop/common'

// Seats are dealt these five colours first, so a seat is never read as one of the six railroads.
export const RAILROAD_FREE_SEAT_COLORS = [
    Color.Orange,
    Color.Pink,
    Color.Brown,
    Color.Gray,
    Color.White
]

// The six-player exception: the platform offers only five seat colours apart from the six
// railroad colours, so the sixth seat is green. Green appears only in six-player games, and the UI
// draws that seat in a mint hue well apart from the green railroad.
export const SIXTH_SEAT_COLOR = Color.Green

export const SncfColors = [...RAILROAD_FREE_SEAT_COLORS, SIXTH_SEAT_COLOR]
