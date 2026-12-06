import { HexKind, type MapHex } from '@tabletop/texas-pacific'

// A city's name in its hex: one line, or two at its first space when longer than nine letters.
export function nameLines(name: string): string[] {
    const space = name.indexOf(' ')
    if (name.length <= 9 || space < 0) {
        return [name]
    }
    return [name.slice(0, space), name.slice(space + 1)]
}

export function nameFontSize(lines: readonly string[]): number {
    return lines.length === 2 || lines.some((line) => line.length > 8) ? 11.5 : 12.5
}

// A city prints its name until its first cube arrives; after that its name shows as a tag.
// Start cities always print theirs.
export function namePrinted(hex: MapHex, cubes: number): boolean {
    return hex.kind === HexKind.City && cubes === 0
}

export function nameTagged(hex: MapHex, cubes: number): boolean {
    return hex.kind === HexKind.City && cubes > 0
}

// A build pick's tag: the cost only.
export function buildTag(cost: number): string {
    return `$${cost}`
}

// A pick's accessible name: the hex's name (or its kind) and, for a build, its cost.
export function pickLabel(hex: MapHex, cost?: number): string {
    const name = hex.name ?? hex.kind
    return cost === undefined ? name : `${name} ${buildTag(cost)}`
}

// The name tag above a hex, sized to its name.
export function nameTagWidth(name: string): number {
    return name.length * 7 + 18
}
