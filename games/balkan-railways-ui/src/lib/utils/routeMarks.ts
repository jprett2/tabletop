import type { Point } from '@tabletop/common'
import type { Railway } from '@tabletop/balkan-railways'
import { railwayLinks, type PlacedCube, type RailwayLink } from './trackDrawing.js'

// A railway as the route picker marks it: the centres of its cubes and the links between them,
// so a halo or a glow can be drawn under exactly that railway and no other.
export type RailwayShape = { cubes: Point[]; links: RailwayLink[] }

export function railwayShape(placed: readonly PlacedCube[], railway: Railway): RailwayShape {
    const hexes = new Set(railway.hexIds)
    const own = placed.filter(
        (cube) => !cube.staged && cube.playerId === railway.playerId && hexes.has(cube.hexId)
    )
    return { cubes: own.map((cube) => cube.center), links: railwayLinks(own) }
}

// Where a picked railway's number sits: on its middle cube from west to east, so the numbers
// along a route read in order.
export function badgeAt(shape: RailwayShape): Point | undefined {
    const ordered = shape.cubes.toSorted((a, b) => a.x - b.x || a.y - b.y)
    return ordered[Math.floor((ordered.length - 1) / 2)]
}

// After a pick took the focused hex out of the route's reach: focus goes to the first hex still
// in reach, or to the map itself when none is left, without moving the board.
export function focusNextInReach(document: Document): void {
    const next = document.querySelector('[data-route-hex]') ?? document.querySelector('[data-map]')
    if (next instanceof SVGElement || next instanceof HTMLElement) {
        next.focus({ preventScroll: true })
    }
}
