import { Color } from '@tabletop/common'
import { DefaultColorizer } from '@tabletop/frontend-components'
import { IberianRailwaysSeatPalette } from './seatPalette.js'

const DARK_INK_COLORS = new Set([Color.Orange, Color.Pink, Color.Gray])

// Written out whole so Tailwind finds them; each matches its seat palette fill.
const BG_CLASSES: Partial<Record<Color, string>> = {
    [Color.Orange]: 'bg-[#f47c20]',
    [Color.Green]: 'bg-[#1f7a3f]',
    [Color.Pink]: 'bg-[#e0479a]',
    [Color.Black]: 'bg-[#30343b]',
    [Color.Gray]: 'bg-[#139e9a]'
}

const BORDER_CLASSES: Partial<Record<Color, string>> = {
    [Color.Orange]: 'border-[#f47c20]',
    [Color.Green]: 'border-[#1f7a3f]',
    [Color.Pink]: 'border-[#e0479a]',
    [Color.Black]: 'border-[#30343b]',
    [Color.Gray]: 'border-[#139e9a]'
}

const TEXT_CLASSES: Partial<Record<Color, string>> = {
    [Color.Orange]: 'text-[#f47c20]',
    [Color.Green]: 'text-[#1f7a3f]',
    [Color.Pink]: 'text-[#e0479a]',
    [Color.Black]: 'text-[#30343b]',
    [Color.Gray]: 'text-[#139e9a]'
}

export class IberianRailwaysGameColorizer extends DefaultColorizer {
    // The seat palette keeps clear of the city bars, the river, the hills, Madrid and gold; the
    // site's colour-blind palette has colours that would fall on them.
    override supportsColorblindPalette(): boolean {
        return false
    }

    override getUiColor(color?: Color): string {
        return (color && IberianRailwaysSeatPalette[color]?.fill) ?? super.getUiColor(color)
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
