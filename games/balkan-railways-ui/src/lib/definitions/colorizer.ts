import { Color } from '@tabletop/common'
import { DefaultColorizer } from '@tabletop/frontend-components'
import { BalkanRailwaysSeatPalette } from './seatPalette.js'

const DARK_INK_COLORS = new Set([Color.Orange, Color.Pink, Color.Gray])

// Written out whole so Tailwind finds them; each matches its seat palette fill.
const BG_CLASSES: Partial<Record<Color, string>> = {
    [Color.Orange]: 'bg-[#f07a1a]',
    [Color.Green]: 'bg-[#2b7f35]',
    [Color.Pink]: 'bg-[#e2479d]',
    [Color.Brown]: 'bg-[#7a4622]',
    [Color.Gray]: 'bg-[#14a3a0]'
}

const BORDER_CLASSES: Partial<Record<Color, string>> = {
    [Color.Orange]: 'border-[#f07a1a]',
    [Color.Green]: 'border-[#2b7f35]',
    [Color.Pink]: 'border-[#e2479d]',
    [Color.Brown]: 'border-[#7a4622]',
    [Color.Gray]: 'border-[#14a3a0]'
}

const TEXT_CLASSES: Partial<Record<Color, string>> = {
    [Color.Orange]: 'text-[#f07a1a]',
    [Color.Green]: 'text-[#2b7f35]',
    [Color.Pink]: 'text-[#e2479d]',
    [Color.Brown]: 'text-[#7a4622]',
    [Color.Gray]: 'text-[#14a3a0]'
}

export class BalkanRailwaysGameColorizer extends DefaultColorizer {
    // The seat palette keeps clear of the board's kind colours and gold; the site's colour-blind
    // palette has colours that would fall on them.
    override supportsColorblindPalette(): boolean {
        return false
    }

    override getUiColor(color?: Color): string {
        return (color && BalkanRailwaysSeatPalette[color]?.fill) ?? super.getUiColor(color)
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
