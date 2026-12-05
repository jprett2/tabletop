import { Color } from '@tabletop/common'
import type { PlayerColorPalette } from '@tabletop/frontend-components/definition/gameUiDefinition'

const SeatInk = '#1b1b1b'

// The title's six seat colours, each kept apart from every colour the table draws for no player:
// the railroads, the board's fills, gold and the panels (palette.spec.ts). The grey seat is drawn
// teal and the white one lime, which read on the white panels where grey and white would not; the
// green seat is drawn mint, so no seat reads as the Green railroad. Green is drawn mint wherever it
// shows, dealt or a player's preferred colour. Each matches its `--sn-seat-*` token in app.css.
export const SncfSeatPalette: PlayerColorPalette = {
    [Color.Orange]: { fill: '#f47c20', text: SeatInk, contrast: SeatInk },
    [Color.Gray]: { fill: '#139e9a', text: SeatInk, contrast: SeatInk },
    [Color.Pink]: { fill: '#e0479a', text: SeatInk, contrast: SeatInk },
    [Color.Brown]: { fill: '#7a4a1e', text: '#ffffff', contrast: '#ffffff' },
    [Color.White]: { fill: '#a6d13a', text: SeatInk, contrast: SeatInk },
    [Color.Green]: { fill: '#84e8c0', text: SeatInk, contrast: SeatInk }
}
