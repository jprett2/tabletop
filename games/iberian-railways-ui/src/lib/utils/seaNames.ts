import type { Point } from '@tabletop/common'
import { IBERIAN_MAP } from '@tabletop/iberian-railways'
import { GEO_NAME_PLACES, LAND_OUTLINES, PENINSULA } from '$lib/data/coast.js'
import { mapTextWidth } from '$lib/fonts/mapMetrics.js'
import { BOARD, fromGrid, hexBox, overlaps, type BoardRect } from './boardGeometry.js'

// The atlas look's geography names: horizontal, each placed by a search outward from its places
// for the first spot clear of every hex, the coast and its water lines and the map's controls,
// on its own sea or land, inside the board's whole-board view. A name that fits nowhere is left
// out.
export const GEO_NAME = { size: 14, small: 11, height: 14, descent: 4 }

export type GeoName = { text: string; on: 'sea' | 'land'; x: number; y: number; box: BoardRect }

// The islands' name is set smaller, to sit among them.
function sizeOf(text: string): number {
    return text === 'Balearic Islands' ? GEO_NAME.small : GEO_NAME.size
}

const HEX_CLEARANCE = 3
// The water lines reach this far off the shore.
const WATER_REACH = 11

// The zoom, full-screen and board look controls at a desktop frame's top left, over the board's
// top left at the whole-board fit.
export const CONTROL_BAR: BoardRect = { x: 0, y: 0, width: 260, height: 50 }

export function geoNameBox(text: string, x: number, y: number): BoardRect {
    const size = sizeOf(text)
    const width = mapTextWidth(text, size) * 1.05
    return {
        x: x - width / 2,
        y: y - size,
        width,
        height: size + GEO_NAME.descent
    }
}

function inside(point: Point, outline: readonly Point[]): boolean {
    let within = false
    for (let index = 0, previous = outline.length - 1; index < outline.length; previous = index++) {
        const a = fromGrid(outline[index])
        const b = fromGrid(outline[previous])
        if (a.y > point.y !== b.y > point.y) {
            const crossing = ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x
            if (point.x < crossing) within = !within
        }
    }
    return within
}

// Whether a point lies on any land, the peninsula included.
export function onLand(point: Point): boolean {
    return LAND_OUTLINES.some((outline) => inside(point, outline))
}

// Whether a point lies on land beyond the peninsula: France or Africa.
function onOtherLand(point: Point): boolean {
    return onLand(point) && !inside(point, PENINSULA)
}

const HEX_BOXES = IBERIAN_MAP.hexes.map((hex) => {
    const box = hexBox(hex.id)
    return {
        x: box.x - HEX_CLEARANCE,
        y: box.y - HEX_CLEARANCE,
        width: box.width + 2 * HEX_CLEARANCE,
        height: box.height + 2 * HEX_CLEARANCE
    }
})

// Whether any point of a shore lies within the water lines' reach of the box.
function nearShore(box: BoardRect): boolean {
    return LAND_OUTLINES.some((outline) =>
        outline.some((gridPoint) => {
            const { x, y } = fromGrid(gridPoint)
            return (
                x >= box.x - WATER_REACH &&
                x <= box.x + box.width + WATER_REACH &&
                y >= box.y - WATER_REACH &&
                y <= box.y + box.height + WATER_REACH
            )
        })
    )
}

function samples(box: BoardRect): Point[] {
    return [
        { x: box.x, y: box.y },
        { x: box.x + box.width, y: box.y },
        { x: box.x, y: box.y + box.height },
        { x: box.x + box.width, y: box.y + box.height },
        { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    ]
}

// Clear of every hex, the desktop control bar, the coast and its water lines, inside the board,
// and wholly on the sea (or, for a land's name, on that land).
export function geoNameClear(box: BoardRect, on: 'sea' | 'land'): boolean {
    if (
        box.x < 0 ||
        box.x + box.width > BOARD.width ||
        box.y < 0 ||
        box.y + box.height > BOARD.height
    ) {
        return false
    }
    if ([...HEX_BOXES, CONTROL_BAR].some((rect) => overlaps(rect, box)) || nearShore(box)) {
        return false
    }
    return samples(box).every((point) => (on === 'land' ? onOtherLand(point) : !onLand(point)))
}

function place(text: string, on: 'sea' | 'land', middles: readonly Point[]): GeoName | undefined {
    for (const gridMiddle of middles) {
        const middle = fromGrid(gridMiddle)
        for (let radius = 0; radius < 64; radius += 4) {
            for (let angle = 0; angle < 360; angle += 15) {
                const x = middle.x + radius * Math.cos((angle * Math.PI) / 180)
                const y = middle.y + radius * Math.sin((angle * Math.PI) / 180)
                const box = geoNameBox(text, x, y)
                if (geoNameClear(box, on)) {
                    return { text, on, x, y, box }
                }
            }
        }
    }
    return undefined
}

export const GEO_NAMES: readonly GeoName[] = GEO_NAME_PLACES.flatMap(({ text, on, at }) => {
    const placed = place(text, on, at)
    return placed ? [placed] : []
})

export function geoNameSize(text: string): number {
    return sizeOf(text)
}
