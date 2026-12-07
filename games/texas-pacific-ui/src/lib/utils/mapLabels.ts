import { HexKind, type MapHex } from '@tabletop/texas-pacific'
import { figureWidth } from '$lib/fonts/figureMetrics.js'

/** A city's centre: the cream hexagon inside its grey rim, centre to corner in map units. */
export const CITY_CENTRE_RADIUS = 32

// A city's name in its hex: one line, or two at its first space when longer than nine letters.
export function nameLines(name: string): string[] {
    const space = name.indexOf(' ')
    if (name.length <= 9 || space < 0) {
        return [name]
    }
    return [name.slice(0, space), name.slice(space + 1)]
}

/** A name line's baseline below its hex's centre: one line under the coins, or two. */
export function nameBaseline(lines: readonly string[], index: number): number {
    return (lines.length === 2 ? 7 : 13) + index * 11.5
}

/** How wide the city's centre is at a baseline that far below its middle (a flat-top hexagon). */
export function nameRoom(baseline: number): number {
    return 2 * (CITY_CENTRE_RADIUS - Math.abs(baseline) / Math.sqrt(3))
}

// A name's size: 12.5 for a short one, 11.5 for a long one or two lines, and smaller only where
// a line, measured in the map's face, would run past the city's centre.
export function nameFontSize(lines: readonly string[]): number {
    const size = lines.length === 2 || lines.some((line) => line.length > 8) ? 11.5 : 12.5
    const fits = lines.map(
        (line, index) => nameRoom(nameBaseline(lines, index)) / figureWidth(line, size)
    )
    return Math.min(size, Math.floor(size * Math.min(...fits) * 10) / 10)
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

/** The name tag's type size, in map units. */
export const NAME_TAG_SIZE = 13.5

// The name tag above a hex, sized to its name as the map's face sets it.
export function nameTagWidth(name: string): number {
    return Math.ceil(figureWidth(name, NAME_TAG_SIZE)) + 18
}
