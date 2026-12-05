import { Color } from '@tabletop/common'
import type { PlayerColorPalette } from '@tabletop/frontend-components/definition/gameUiDefinition'

const DarkInk = '#1f2a36'

// The title's five seat colours, each kept apart from every colour the table draws for no player:
// the railroad colours, the board's fills, gold and the panels (palette.spec.ts). The grey seat is
// drawn teal and the white one lime, which read on the white panels where grey and white would not.
// Each matches its `--gmo-seat-*` token in app.css.
export const GulfMobileOhioSeatPalette: PlayerColorPalette = {
    [Color.Orange]: { fill: '#f47c20', text: DarkInk, contrast: DarkInk },
    [Color.Gray]: { fill: '#16a5a1', text: DarkInk, contrast: DarkInk },
    [Color.Pink]: { fill: '#e85fa8', text: DarkInk, contrast: DarkInk },
    [Color.Brown]: { fill: '#7a4a26', text: '#ffffff', contrast: '#ffffff' },
    [Color.White]: { fill: '#90c83c', text: DarkInk, contrast: DarkInk }
}
