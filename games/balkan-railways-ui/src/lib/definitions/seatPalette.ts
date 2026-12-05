import { Color } from '@tabletop/common'
import type { PlayerColorPalette } from '@tabletop/frontend-components/definition/gameUiDefinition'

const ChipInk = '#1b1b1b'
const White = '#ffffff'

// Each matches its `--br-seat-*` token in app.css. Grey is drawn teal: drawn grey it would sit
// beside inner Istanbul's.
export const BalkanRailwaysSeatPalette: PlayerColorPalette = {
    [Color.Orange]: { fill: '#f07a1a', text: ChipInk, contrast: ChipInk },
    [Color.Green]: { fill: '#2b7f35', text: White, contrast: White },
    [Color.Pink]: { fill: '#e2479d', text: ChipInk, contrast: ChipInk },
    [Color.Brown]: { fill: '#7a4622', text: White, contrast: White },
    [Color.Gray]: { fill: '#14a3a0', text: ChipInk, contrast: ChipInk }
}
