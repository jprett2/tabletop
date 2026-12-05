import type { Point } from '@tabletop/common'
import { BALKAN_MAP, type HexId } from '@tabletop/balkan-railways'
import { hexCenter } from './boardGeometry.js'
import { cubeSlots } from './hexLayout.js'

export type HexCube = { playerId: string; staged: boolean }

export type PlacedCube = HexCube & { hexId: HexId; center: Point }

export type RailwayLink = { playerId: string; from: Point; to: Point }

// Every cube at its slot: each hex's cubes in arrival order, as its kind sets them.
export function placeCubes(cubesByHex: ReadonlyMap<HexId, readonly HexCube[]>): PlacedCube[] {
    return [...cubesByHex].flatMap(([hexId, cubes]) => {
        const center = hexCenter(hexId)
        const slots = cubeSlots(BALKAN_MAP.kind(hexId), cubes.length)
        return cubes.map((cube, index) => ({
            ...cube,
            hexId,
            center: { x: center.x + slots[index].x, y: center.y + slots[index].y }
        }))
    })
}

// A line between a player's cubes in each pair of neighbouring hexes, so a railway reads as one
// piece.
export function railwayLinks(cubes: readonly PlacedCube[]): RailwayLink[] {
    const byPlayerHex = new Map(cubes.map((cube) => [`${cube.playerId}|${cube.hexId}`, cube]))
    return cubes.flatMap((cube) =>
        BALKAN_MAP.adjacentHexIds(cube.hexId)
            .filter((other) => other > cube.hexId)
            .flatMap((other) => {
                const neighbour = byPlayerHex.get(`${cube.playerId}|${other}`)
                return neighbour
                    ? [{ playerId: cube.playerId, from: cube.center, to: neighbour.center }]
                    : []
            })
    )
}
