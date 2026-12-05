import type { Point } from '@tabletop/common'
import { BALKAN_MAP } from '@tabletop/balkan-railways'
import { LAND_OUTLINES } from '$lib/data/coast.js'
import { BOARD, fromGrid, hexBox, overlaps, type BoardRect } from './boardGeometry.js'
import { awardsPanelRect, panelRect } from './marginPanel.js'

// The atlas look's sea names: horizontal, each placed by a search outward from its sea's middle
// for the first spot clear of every hex, the land and the margin panel, inside the board's width
// (all a desktop's whole-board fit shows).
export const SEA_NAME = { size: 13, advance: 0.57, height: 15, descent: 4 }

export type SeaName = { text: string; x: number; y: number; box: BoardRect }

// Each sea's middle, in degrees.
const SEAS: readonly { text: string; lon: number; lat: number }[] = [
    { text: 'Adriatic Sea', lon: 15.0, lat: 43.05 },
    { text: 'Black Sea', lon: 29.55, lat: 43.35 },
    { text: 'Aegean Sea', lon: 25.0, lat: 40.3 }
]

const HEX_CLEARANCE = 3

// The zoom, full-screen and board look controls at a desktop frame's top left, over the board's
// top left at the whole-board fit (at least 0.78 of a map unit a pixel from 1280 px wide).
export const CONTROL_BAR: BoardRect = { x: 0, y: 0, width: 300, height: 56 }
const UNITS_PER_DEGREE = 30 / 0.31
const LONGITUDE_SCALE = Math.cos((44.5 * Math.PI) / 180)

function fromDegrees(lon: number, lat: number): Point {
    return fromGrid({
        x: (lon - 13.2) * LONGITUDE_SCALE * UNITS_PER_DEGREE,
        y: (47.55 - lat) * UNITS_PER_DEGREE
    })
}

export function seaNameBox(text: string, x: number, y: number): BoardRect {
    const width = text.length * SEA_NAME.size * SEA_NAME.advance
    return {
        x: x - width / 2,
        y: y - SEA_NAME.height,
        width,
        height: SEA_NAME.height + SEA_NAME.descent
    }
}

// Whether a point lies on land: inside an odd number of a land outline's edges.
export function onLand(point: Point): boolean {
    return LAND_OUTLINES.some((outline) => {
        let inside = false
        for (
            let index = 0, previous = outline.length - 1;
            index < outline.length;
            previous = index++
        ) {
            const a = fromGrid(outline[index])
            const b = fromGrid(outline[previous])
            if (a.y > point.y !== b.y > point.y) {
                const crossing = ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x
                if (point.x < crossing) inside = !inside
            }
        }
        return inside
    })
}

const HEX_BOXES = BALKAN_MAP.hexes.map((hex) => {
    const box = hexBox(hex.id)
    return {
        x: box.x - HEX_CLEARANCE,
        y: box.y - HEX_CLEARANCE,
        width: box.width + 2 * HEX_CLEARANCE,
        height: box.height + 2 * HEX_CLEARANCE
    }
})

// Whether any point of a shore lies inside the box.
function shoreCrosses(box: BoardRect): boolean {
    return LAND_OUTLINES.some((outline) =>
        outline.some((gridPoint) => {
            const { x, y } = fromGrid(gridPoint)
            return x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height
        })
    )
}

// Clear of every hex, the margin panel at its tallest, the desktop control bar, the land and the
// shore, inside the board.
export function seaNameClear(box: BoardRect): boolean {
    if (
        box.x < 0 ||
        box.x + box.width > BOARD.width ||
        box.y < 0 ||
        box.y + box.height > BOARD.height
    ) {
        return false
    }
    const blocked = [...HEX_BOXES, panelRect(true), awardsPanelRect(), CONTROL_BAR]
    if (blocked.some((rect) => overlaps(rect, box)) || shoreCrosses(box)) {
        return false
    }
    const samples = [
        { x: box.x, y: box.y },
        { x: box.x + box.width, y: box.y },
        { x: box.x, y: box.y + box.height },
        { x: box.x + box.width, y: box.y + box.height },
        { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    ]
    return samples.every((point) => !onLand(point))
}

function place(text: string, lon: number, lat: number): SeaName | undefined {
    const middle = fromDegrees(lon, lat)
    for (let radius = 0; radius < 140; radius += 4) {
        for (let angle = 0; angle < 360; angle += 15) {
            const x = middle.x + radius * Math.cos((angle * Math.PI) / 180)
            const y = middle.y + radius * Math.sin((angle * Math.PI) / 180)
            const box = seaNameBox(text, x, y)
            if (seaNameClear(box)) {
                return { text, x, y, box }
            }
        }
    }
    return undefined
}

// A sea whose middle shows too little open water is left unnamed.
export const SEA_NAMES: readonly SeaName[] = SEAS.flatMap(({ text, lon, lat }) => {
    const placed = place(text, lon, lat)
    return placed ? [placed] : []
})
