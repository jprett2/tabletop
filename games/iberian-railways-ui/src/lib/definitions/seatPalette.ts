import { Color } from '@tabletop/common'
import type { PlayerColorPalette } from '@tabletop/frontend-components/definition/gameUiDefinition'

const ChipInk = '#1b1b1b'
const White = '#ffffff'

// Each matches its `--br-seat-*` token in app.css. Gray is drawn teal and black charcoal: drawn
// grey or black they would sit beside inner Madrid and the ink.
export const IberianRailwaysSeatPalette: PlayerColorPalette = {
    [Color.Orange]: { fill: '#f47c20', text: ChipInk, contrast: ChipInk },
    [Color.Gray]: { fill: '#139e9a', text: ChipInk, contrast: ChipInk },
    [Color.Pink]: { fill: '#e0479a', text: ChipInk, contrast: ChipInk },
    [Color.Black]: { fill: '#30343b', text: White, contrast: White },
    [Color.Green]: { fill: '#1f7a3f', text: White, contrast: White }
}
