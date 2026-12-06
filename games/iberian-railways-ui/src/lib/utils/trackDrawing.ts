import type { Point } from '@tabletop/common'
import { IBERIAN_MAP, type HexId } from '@tabletop/iberian-railways'
import { hexCenter } from './boardGeometry.js'
import { cubeSlots } from './hexLayout.js'

export type HexCube = { playerId: string; staged: boolean }

export type PlacedCube = HexCube & { hexId: HexId; center: Point }

// Every cube at its slot: each hex's cubes in arrival order, the first in the left slot.
export function placeCubes(cubesByHex: ReadonlyMap<HexId, readonly HexCube[]>): PlacedCube[] {
    return [...cubesByHex].flatMap(([hexId, cubes]) => {
        const center = hexCenter(hexId)
        const slots = cubeSlots(IBERIAN_MAP.kind(hexId))
        return cubes.flatMap((cube, index) => {
            const slot = slots.at(index)
            return slot
                ? [{ ...cube, hexId, center: { x: center.x + slot.x, y: center.y + slot.y } }]
                : []
        })
    })
}
