import { Color } from '@tabletop/common'
import { DefaultColorizer } from '@tabletop/frontend-components'
import { ColoradoMidlandSeatPalette } from './seatPalette.js'

const DARK_INK_COLORS = new Set([Color.Orange, Color.Gray, Color.Pink, Color.White])

// Written out whole so Tailwind finds them; each matches its seat palette fill.
const BG_CLASSES: Partial<Record<Color, string>> = {
    [Color.Orange]: 'bg-[#f47c20]',
    [Color.Gray]: 'bg-[#16a5a1]',
    [Color.Pink]: 'bg-[#e85fa8]',
    [Color.Black]: 'bg-[#30343b]',
    [Color.White]: 'bg-[#a6d13a]'
}

const BORDER_CLASSES: Partial<Record<Color, string>> = {
    [Color.Orange]: 'border-[#f47c20]',
    [Color.Gray]: 'border-[#16a5a1]',
    [Color.Pink]: 'border-[#e85fa8]',
    [Color.Black]: 'border-[#30343b]',
    [Color.White]: 'border-[#a6d13a]'
}

const TEXT_CLASSES: Partial<Record<Color, string>> = {
    [Color.Orange]: 'text-[#f47c20]',
    [Color.Gray]: 'text-[#16a5a1]',
    [Color.Pink]: 'text-[#e85fa8]',
    [Color.Black]: 'text-[#30343b]',
    [Color.White]: 'text-[#a6d13a]'
}

export class ColoradoMidlandColorizer extends DefaultColorizer {
    // The seat palette is chosen to stay apart from the railroads, the districts and gold; the
    // site's colour-blind palette has colours that would fall on them.
    override supportsColorblindPalette(): boolean {
        return false
    }

    override getUiColor(color?: Color): string {
        return (color && ColoradoMidlandSeatPalette[color]?.fill) ?? super.getUiColor(color)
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
