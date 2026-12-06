import type { Point } from '@tabletop/common'
import { isUrbanKind, type HexKind } from '@tabletop/balkan-railways'
import { MAP_FACE, mapTextWidth } from '$lib/fonts/mapMetrics.js'
import type { BoardRect } from './boardGeometry.js'

// Every cube the same size in every slot, in map units.
export const CUBE_SIZE = 13
// A staged cube's ink outline stands this far outside it.
export const STAGED_OUTLINE = 2.6

// Where a hex's cubes sit, as offsets of each cube's centre from the hex's centre, in arrival
// order. Every cube sits above the hex's name: one centred or two side by side; Trieste, which
// holds any number, sets up to three in a row, and with four or five two above three.
export function cubeSlots(kind: HexKind, count: number): Point[] {
    if (kind === 'trieste') {
        return triesteSlots(count)
    }
    const y = isUrbanKind(kind) ? -4 : 1
    if (count === 1) {
        return [{ x: 0, y }]
    }
    return [
        { x: -8.5, y },
        { x: 8.5, y }
    ].slice(0, count)
}

function row(count: number, y: number, spacing: number): Point[] {
    return Array.from({ length: count }, (_, index) => ({
        x: (index - (count - 1) / 2) * spacing,
        y
    }))
}

function triesteSlots(count: number): Point[] {
    if (count <= 3) {
        return row(count, -4, 15)
    }
    return [...row(2, -15, 15), ...row(count - 2, -1, 15)]
}

export function cubeBox(slot: Point): BoardRect {
    return {
        x: slot.x - CUBE_SIZE / 2,
        y: slot.y - CUBE_SIZE / 2,
        width: CUBE_SIZE,
        height: CUBE_SIZE
    }
}

// A name at the hex's foot, in one line or two, each line's baseline and largest width.
export type NameLine = { text: string; baseline: number; size: number; maxWidth: number }

// Names too long for one line at the hex's foot, broken where the board breaks them.
const BROKEN_NAMES: Readonly<Record<string, readonly [string, string]>> = {
    Thessalonika: ['Thessa-', 'lonika'],
    'Stara Zagora': ['Stara', 'Zagora'],
    'Banja Luka': ['Banja', 'Luka'],
    'Novi Pazar': ['Novi', 'Pazar'],
    Virovitica: ['Viro-', 'vitica']
}

export function nameLines(name: string): NameLine[] {
    const broken = BROKEN_NAMES[name]
    if (broken) {
        return [
            { text: broken[0], baseline: 10.5, size: 9.6, maxWidth: 46 },
            { text: broken[1], baseline: 19.5, size: 9.6, maxWidth: 28 }
        ]
    }
    return [{ text: name, baseline: 15, size: 10.4, maxWidth: 44 }]
}

// A line's width as drawn: its own width in the map's face, squeezed only past its largest width.
// Every name is drawn at exactly this width, so the layout holds while the face loads too.
export function lineWidth(line: NameLine): number {
    return Math.min(mapTextWidth(line.text, line.size), line.maxWidth)
}

// The box a name takes, as offsets from the hex's centre.
export function nameBox(name: string): BoardRect {
    const lines = nameLines(name)
    const width = Math.max(...lines.map(lineWidth))
    const first = lines[0]
    const last = lines[lines.length - 1]
    const top = first.baseline - first.size * MAP_FACE.capital
    const bottom = last.baseline + last.size * MAP_FACE.descent
    return { x: -width / 2, y: top, width, height: bottom - top }
}

// The marks a kind carries above its centre: a letter in a disc, the hills' H and the
// mountain's peak, as boxes from the hex's centre.
export const LETTER_DISC = { y: -18.5, radius: 6.6 }
export const HILLS_MARK = { baseline: -12, size: 10 }
export const PEAK = 'M-8 -10L-2 -20L1 -15L3.5 -18L8 -10Z'

export function markBox(kind: HexKind): BoardRect | undefined {
    if (kind === 'hills') {
        const top = HILLS_MARK.baseline - HILLS_MARK.size * MAP_FACE.capital
        return { x: -4, y: top, width: 8, height: HILLS_MARK.baseline - top }
    }
    if (kind === 'mountain') {
        return { x: -8, y: -20, width: 16, height: 10 }
    }
    if (isUrbanKind(kind) && kind !== 'trieste') {
        const { y, radius } = LETTER_DISC
        return { x: -radius, y: y - radius, width: 2 * radius, height: 2 * radius }
    }
    return undefined
}

// A ring's tag, at the hex's top right: its figure's size in the map face, and its box from the
// hex's centre, wide enough for the figure with room each side and set just right of the widest
// kind mark (the letter disc, the mountain's peak) so it never covers one.
export const TAG_SIZE = 12.5
const TAG_PADDING = 3.5
const MARK_HALF_WIDTH = Math.max(LETTER_DISC.radius, 8)

export function tagBox(figure: string): BoardRect {
    return {
        x: MARK_HALF_WIDTH + 1,
        y: -31,
        width: mapTextWidth(figure, TAG_SIZE) + 2 * TAG_PADDING,
        height: 17
    }
}
