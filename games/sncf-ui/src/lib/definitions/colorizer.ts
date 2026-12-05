import { Color } from '@tabletop/common'
import { DefaultColorizer } from '@tabletop/frontend-components'
import { SncfSeatPalette } from './seatPalette.js'

const DARK_INK_COLORS = new Set([Color.Orange, Color.Gray, Color.Pink, Color.White, Color.Green])

// Written out whole so Tailwind finds them; each matches its seat palette fill.
const BG_CLASSES: Partial<Record<Color, string>> = {
    [Color.Orange]: 'bg-[#f47c20]',
    [Color.Gray]: 'bg-[#139e9a]',
    [Color.Pink]: 'bg-[#e0479a]',
    [Color.Brown]: 'bg-[#7a4a1e]',
    [Color.White]: 'bg-[#a6d13a]',
    [Color.Green]: 'bg-[#84e8c0]'
}

const BORDER_CLASSES: Partial<Record<Color, string>> = {
    [Color.Orange]: 'border-[#f47c20]',
    [Color.Gray]: 'border-[#139e9a]',
    [Color.Pink]: 'border-[#e0479a]',
    [Color.Brown]: 'border-[#7a4a1e]',
    [Color.White]: 'border-[#a6d13a]',
    [Color.Green]: 'border-[#84e8c0]'
}

const TEXT_CLASSES: Partial<Record<Color, string>> = {
    [Color.Orange]: 'text-[#f47c20]',
    [Color.Gray]: 'text-[#139e9a]',
    [Color.Pink]: 'text-[#e0479a]',
    [Color.Brown]: 'text-[#7a4a1e]',
    [Color.White]: 'text-[#a6d13a]',
    [Color.Green]: 'text-[#84e8c0]'
}

export class SncfColorizer extends DefaultColorizer {
    // The seat palette is chosen to stay apart from the railroads, the board and gold; the site's
    // colour-blind palette has colours that would fall on them.
    override supportsColorblindPalette(): boolean {
        return false
    }

    override getUiColor(color?: Color): string {
        return (color && SncfSeatPalette[color]?.fill) ?? super.getUiColor(color)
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
        return color && DARK_INK_COLORS.has(color) ? 'text-[#1b1b1b]' : 'text-white'
    }

    override getBorderContrastColor(color?: Color): string {
        return color && DARK_INK_COLORS.has(color) ? 'border-[#1b1b1b]' : 'border-white'
    }
}
