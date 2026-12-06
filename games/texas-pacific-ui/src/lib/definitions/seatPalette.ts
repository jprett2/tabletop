import { Color } from '@tabletop/common'
import type { PlayerColorPalette } from '@tabletop/frontend-components/definition/gameUiDefinition'

const DarkInk = '#1f2a36'

// Each seat colour stays at least ΔE 30 from every colour the table draws for no player: grey and
// white would sit on the board's greys and creams, so they are drawn teal and lime, and purple a
// light lilac.
export const TexasPacificSeatPalette: PlayerColorPalette = {
    [Color.Orange]: { fill: '#e8742a', text: DarkInk, contrast: DarkInk },
    [Color.Pink]: { fill: '#d63384', text: '#ffffff', contrast: '#ffffff' },
    [Color.Brown]: { fill: '#8a5a2b', text: '#ffffff', contrast: '#ffffff' },
    [Color.Gray]: { fill: '#00a6b8', text: DarkInk, contrast: DarkInk },
    [Color.White]: { fill: '#94b83a', text: DarkInk, contrast: DarkInk },
    [Color.Purple]: { fill: '#b98ae0', text: DarkInk, contrast: DarkInk }
}
