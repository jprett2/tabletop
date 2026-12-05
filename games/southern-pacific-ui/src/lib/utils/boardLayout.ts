import type { Point } from '@tabletop/common'
import { RAILROAD_ORDER, SP_MAP, type RailroadId } from '@tabletop/southern-pacific'

export type Rect = { x: number; y: number; width: number; height: number }

// Map units, as the map data places its cities.
export const CITY_RADIUS = 7.5
export const DISC_RADIUS = 11.5
export const HOME_RING_RADIUS = 14.5
export const HOME_RING_WIDTH = 4
// The most any city draws over its centre: a value disc and its edge.
export const CITY_MARK_RADIUS = 12
export const FREE_LINK_WIDTH = 2.4
export const OWNED_LINK_WIDTH = 5
export const BOX_SIZE = 12
export const CUBE_SIZE = 14
export const LINK_BOX_HALF = CUBE_SIZE / 2
// A pick: a gold ring round the box, a tag above it, and a hit area a finger can take.
export const PICK_RING = 22
export const PICK_HIT = 28
export const TAG_HEIGHT = 16
export const TAG_GAP = 2

// Room round the cities for their names: more on the east, where names run right of Lake
// Charles.
const MARGIN = { left: 70, right: 90, top: 40, bottom: 40 }

const xs = SP_MAP.cities.map((city) => city.x)
const ys = SP_MAP.cities.map((city) => city.y)

export const BOARD: Rect = {
    x: Math.min(...xs) - MARGIN.left,
    y: Math.min(...ys) - MARGIN.top,
    width: Math.max(...xs) - Math.min(...xs) + MARGIN.left + MARGIN.right,
    height: Math.max(...ys) - Math.min(...ys) + MARGIN.top + MARGIN.bottom
}

export function linkMidpoint(linkId: string): Point {
    const [from, to] = SP_MAP.link(linkId).ends.map((cityId) => SP_MAP.city(cityId))
    return { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
}

export function tagWidth(tag: string): number {
    return tag.length * 7 + 8
}

// A ring a seat may press: the link it rings and the tag above it ("Free", "$5", "Buy").
export type Ring = { linkId: string; tag: string }

// The ring's gold edge as drawn, stroke and all.
export const PICK_RING_STROKE = 3.6

// What a ring covers of the map: the gold square round the link's box, and the tag above it.
export function ringBoxes(ring: Ring): [square: Rect, tag: Rect] {
    const middle = linkMidpoint(ring.linkId)
    const outer = PICK_RING + PICK_RING_STROKE
    const width = tagWidth(ring.tag)
    return [
        { x: middle.x - outer / 2, y: middle.y - outer / 2, width: outer, height: outer },
        {
            x: middle.x - width / 2,
            y: middle.y - PICK_RING / 2 - TAG_GAP - TAG_HEIGHT,
            width,
            height: TAG_HEIGHT
        }
    ]
}

// What a pick draws: its ring, and above it the widest tag ("Free").
export function linkPickBox(linkId: string): Rect {
    const middle = linkMidpoint(linkId)
    const half = Math.max(PICK_HIT, tagWidth('Free')) / 2
    const top = middle.y - PICK_RING / 2 - TAG_GAP - TAG_HEIGHT
    return {
        x: middle.x - half,
        y: top,
        width: 2 * half,
        height: middle.y + PICK_HIT / 2 - top
    }
}

// The railroad whose home each home city is.
export const HOME_RAILROADS: ReadonlyMap<string, RailroadId> = new Map(
    RAILROAD_ORDER.map((railroadId) => [SP_MAP.home(railroadId), railroadId])
)
