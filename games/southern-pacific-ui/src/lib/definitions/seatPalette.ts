import { Color } from '@tabletop/common'
import type { PlayerColorPalette } from '@tabletop/frontend-components/definition/gameUiDefinition'

const DarkInk = '#1b1b1b'

// The title's five seat colours, each kept apart from the six railroads, the selectable gold and
// every colour the map and panels draw. Pink is deepened so its white initial reads; grey is
// drawn sky and white drawn lime, which read on the white panels and against the map's greys
// where grey and white would not.
export const SpSeatPalette: PlayerColorPalette = {
    [Color.Pink]: { fill: '#cc3385', text: '#ffffff', contrast: '#ffffff' },
    [Color.Gray]: { fill: '#3fa7e0', text: DarkInk, contrast: DarkInk },
    [Color.Yellow]: { fill: '#f2d634', text: DarkInk, contrast: DarkInk },
    [Color.Brown]: { fill: '#8a5a2b', text: '#ffffff', contrast: '#ffffff' },
    [Color.White]: { fill: '#a6d13a', text: DarkInk, contrast: DarkInk }
}
