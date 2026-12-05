import { Color } from '@tabletop/common'
import { DefaultColorizer } from '@tabletop/frontend-components'
import { SpSeatPalette } from './seatPalette.js'

const DARK_INK_COLORS = new Set([Color.Gray, Color.Yellow, Color.White])

// Written out whole so Tailwind finds them; each matches its seat palette fill.
const BG_CLASSES: Partial<Record<Color, string>> = {
    [Color.Pink]: 'bg-[#cc3385]',
    [Color.Gray]: 'bg-[#3fa7e0]',
    [Color.Yellow]: 'bg-[#f2d634]',
    [Color.Brown]: 'bg-[#8a5a2b]',
    [Color.White]: 'bg-[#a6d13a]'
}

const BORDER_CLASSES: Partial<Record<Color, string>> = {
    [Color.Pink]: 'border-[#cc3385]',
    [Color.Gray]: 'border-[#3fa7e0]',
    [Color.Yellow]: 'border-[#f2d634]',
    [Color.Brown]: 'border-[#8a5a2b]',
    [Color.White]: 'border-[#a6d13a]'
}

const TEXT_CLASSES: Partial<Record<Color, string>> = {
    [Color.Pink]: 'text-[#cc3385]',
    [Color.Gray]: 'text-[#3fa7e0]',
    [Color.Yellow]: 'text-[#f2d634]',
    [Color.Brown]: 'text-[#8a5a2b]',
    [Color.White]: 'text-[#a6d13a]'
}

export class SpColorizer extends DefaultColorizer {
    // The seat palette is chosen to stay apart from the railroads and the map; the site's
    // colour-blind palette has colours that would fall on them.
    override supportsColorblindPalette(): boolean {
        return false
    }

    override getUiColor(color?: Color): string {
        return (color && SpSeatPalette[color]?.fill) ?? super.getUiColor(color)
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
