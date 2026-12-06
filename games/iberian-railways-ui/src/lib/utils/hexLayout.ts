import type { Point } from '@tabletop/common'
import { HEX_KIND_RULES, isUrbanKind, type HexKind } from '@tabletop/iberian-railways'
import { MAP_FACE, mapTextWidth } from '$lib/fonts/mapMetrics.js'
import type { BoardRect } from './boardGeometry.js'

// Every cube the same size in every slot, in map units (a hex radius of 30).
export const CUBE_SIZE = 12.75

// An urban hex's name bar, across the hex's upper part, as offsets from its centre; the name sits
// on it, squeezed only past its room.
export const BAR = { x: -20.25, y: -18, width: 40.5, height: 12.75, radius: 1.5 }
export const NAME = { size: 10.1, baseline: -8.1, maxWidth: 36 }

// Madrid's inner hex: its name across the middle.
export const MADRID_NAME = { size: 10.5, baseline: 3.75 }

// The rings drawn inside a hex, as a share of its radius, and their stroke widths.
export const RING = {
    terrain: { scale: 0.83, classic: 2.7, atlas: 2.25 },
    madridEdge: { scale: 0.93, width: 0.9 },
    pick: { scale: 0.86, width: 3.4 },
    pickHairline: { scale: 0.78, width: 0.9 },
    staged: { scale: 0.95, width: 3.4 }
} as const

// Where a hex's cubes sit, as offsets of each cube's centre from the hex's centre, in arrival
// order: two slots side by side below the bar (or the hex's middle in a rural hex), or one slot
// in an outer Madrid hex.
export function cubeSlots(kind: HexKind): Point[] {
    if (HEX_KIND_RULES[kind].capacity === 1) {
        return [{ x: 0, y: 1.5 }]
    }
    const y = isUrbanKind(kind) ? 6.75 : 1.5
    return [
        { x: -7.5, y },
        { x: 7.5, y }
    ]
}

export function cubeBox(slot: Point): BoardRect {
    return {
        x: slot.x - CUBE_SIZE / 2,
        y: slot.y - CUBE_SIZE / 2,
        width: CUBE_SIZE,
        height: CUBE_SIZE
    }
}

export function barBox(): BoardRect {
    return { x: BAR.x, y: BAR.y, width: BAR.width, height: BAR.height }
}

// A name as drawn: its own width in the map's face, squeezed only past the bar's room. Every
// name is drawn at exactly this width, so the layout holds while the face loads too.
export function nameWidth(name: string): number {
    return Math.min(mapTextWidth(name, NAME.size), NAME.maxWidth)
}

export function nameSqueezed(name: string): boolean {
    return mapTextWidth(name, NAME.size) > NAME.maxWidth
}

export function nameBox(name: string): BoardRect {
    const width = nameWidth(name)
    const top = NAME.baseline - NAME.size * MAP_FACE.capital
    return {
        x: -width / 2,
        y: top,
        width,
        height: NAME.baseline + NAME.size * MAP_FACE.descent - top
    }
}

// A pick's tag: what its next cube would cost, in the hex's next free slot, shifted clear of a
// cube already there. Its figure's size in the map face, and its box from the hex's centre.
export const TAG = { size: 10.5, padding: 3.5, height: 14.25, minWidth: 21, shift: 2.25, gap: 0.6 }

export function tagBox(kind: HexKind, cubesHere: number, figure: string): BoardRect {
    const slots = cubeSlots(kind)
    const slot = slots[Math.min(cubesHere, slots.length - 1)]
    const width = Math.max(TAG.minWidth, mapTextWidth(figure, TAG.size) + 2 * TAG.padding)
    const left =
        cubesHere > 0
            ? Math.max(
                  slot.x + TAG.shift - width / 2,
                  slots[cubesHere - 1].x + CUBE_SIZE / 2 + TAG.gap
              )
            : slot.x - width / 2
    return { x: left, y: slot.y - TAG.height / 2, width, height: TAG.height }
}
