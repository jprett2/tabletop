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

// A ring a seat may press: the link it rings and its tag ("Free", "$5", "Buy").
export type Ring = { linkId: string; tag: string }

// Where a tag sits on its ring: above, or, when a city's name has no clear spot that does not
// touch the tag above, below or beside it (level with the ring's middle, or half a tag lower or
// higher). The order is the preference among them.
export enum TagSide {
    Above = 'Above',
    Below = 'Below',
    Right = 'Right',
    Left = 'Left',
    RightLow = 'RightLow',
    LeftLow = 'LeftLow',
    RightHigh = 'RightHigh',
    LeftHigh = 'LeftHigh'
}

export const TAG_SIDES: readonly TagSide[] = [
    TagSide.Above,
    TagSide.Below,
    TagSide.Right,
    TagSide.Left,
    TagSide.RightLow,
    TagSide.LeftLow,
    TagSide.RightHigh,
    TagSide.LeftHigh
]

export type PlacedRing = Ring & { tagSide: TagSide }

// The ring's gold edge as drawn, stroke and all.
export const PICK_RING_STROKE = 3.6

// The figure's baseline above the tag's foot.
export const TAG_BASELINE_LIFT = 4

// The tag's box, on its side of the ring, TAG_GAP clear of the ring.
export function tagBox(ring: PlacedRing): Rect {
    const middle = linkMidpoint(ring.linkId)
    const width = tagWidth(ring.tag)
    const reach = PICK_RING / 2 + TAG_GAP
    const across = { x: middle.x - width / 2, width, height: TAG_HEIGHT }
    const right = { x: middle.x + reach, width, height: TAG_HEIGHT }
    const left = { x: middle.x - reach - width, width, height: TAG_HEIGHT }
    const level = middle.y - TAG_HEIGHT / 2
    switch (ring.tagSide) {
        case TagSide.Above:
            return { ...across, y: middle.y - reach - TAG_HEIGHT }
        case TagSide.Below:
            return { ...across, y: middle.y + reach }
        case TagSide.Right:
            return { ...right, y: level }
        case TagSide.Left:
            return { ...left, y: level }
        case TagSide.RightLow:
            return { ...right, y: level + TAG_HEIGHT / 2 }
        case TagSide.LeftLow:
            return { ...left, y: level + TAG_HEIGHT / 2 }
        case TagSide.RightHigh:
            return { ...right, y: level - TAG_HEIGHT / 2 }
        case TagSide.LeftHigh:
            return { ...left, y: level - TAG_HEIGHT / 2 }
    }
}

// What a ring covers of the map: the gold square round the link's box, and its tag.
export function ringBoxes(ring: PlacedRing): [square: Rect, tag: Rect] {
    const middle = linkMidpoint(ring.linkId)
    const outer = PICK_RING + PICK_RING_STROKE
    return [
        { x: middle.x - outer / 2, y: middle.y - outer / 2, width: outer, height: outer },
        tagBox(ring)
    ]
}

// What a pick draws: its ring, and the widest tag ("Free") on whichever side of it.
export function linkPickBox(linkId: string): Rect {
    const middle = linkMidpoint(linkId)
    const across = PICK_RING / 2 + TAG_GAP + tagWidth('Free')
    const down = PICK_RING / 2 + TAG_GAP + TAG_HEIGHT
    return {
        x: middle.x - across,
        y: middle.y - down,
        width: 2 * across,
        height: 2 * down
    }
}

// The railroad whose home each home city is.
export const HOME_RAILROADS: ReadonlyMap<string, RailroadId> = new Map(
    RAILROAD_ORDER.map((railroadId) => [SP_MAP.home(railroadId), railroadId])
)
