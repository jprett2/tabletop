import { Color } from '@tabletop/common'
import { DefaultColorizer } from '@tabletop/frontend-components'
import { GulfMobileOhioSeatPalette } from './seatPalette.js'

const DARK_INK_COLORS = new Set([Color.Orange, Color.Gray, Color.Pink, Color.White])

// Written out whole so Tailwind finds them; each matches its seat palette fill.
const BG_CLASSES: Partial<Record<Color, string>> = {
    [Color.Orange]: 'bg-[#f47c20]',
    [Color.Gray]: 'bg-[#16a5a1]',
    [Color.Pink]: 'bg-[#e85fa8]',
    [Color.Brown]: 'bg-[#7a4a26]',
    [Color.White]: 'bg-[#90c83c]'
}

const BORDER_CLASSES: Partial<Record<Color, string>> = {
    [Color.Orange]: 'border-[#f47c20]',
    [Color.Gray]: 'border-[#16a5a1]',
    [Color.Pink]: 'border-[#e85fa8]',
    [Color.Brown]: 'border-[#7a4a26]',
    [Color.White]: 'border-[#90c83c]'
}

const TEXT_CLASSES: Partial<Record<Color, string>> = {
    [Color.Orange]: 'text-[#f47c20]',
    [Color.Gray]: 'text-[#16a5a1]',
    [Color.Pink]: 'text-[#e85fa8]',
    [Color.Brown]: 'text-[#7a4a26]',
    [Color.White]: 'text-[#90c83c]'
}

// The seats drawn in the title's own palette.
export class GulfMobileOhioColorizer extends DefaultColorizer {
    // The seat palette is chosen to stay apart from the railroad colours, the board and gold; the
    // site's colour-blind palette has colours that would fall on them.
    override supportsColorblindPalette(): boolean {
        return false
    }

    override getUiColor(color?: Color): string {
        return (color && GulfMobileOhioSeatPalette[color]?.fill) ?? super.getUiColor(color)
    }

    override getBgColor(color?: Color): string {
        return (color && BG_CLASSES[color]) ?? super.getBgColor(color)
    }

    override getBorderColor(color?: Color): string {
        return (color && BORDER_CLASSES[color]) ?? super.getBorderColor(color)
    }

    override getTextColor(color?: Color, asPlayerColor: boolean = false): string {
        if (asPlayerColor) {
            return (color && TEXT_CLASSES[color]) ?? super.getTextColor(color, asPlayerColor)
        }
        return color && DARK_INK_COLORS.has(color) ? 'text-[#1f2a36]' : 'text-white'
    }

    override getBorderContrastColor(color?: Color): string {
        return color && DARK_INK_COLORS.has(color) ? 'border-[#1f2a36]' : 'border-white'
    }
}
