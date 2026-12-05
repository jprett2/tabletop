import { assert, assertExists, HexOrientation } from '@tabletop/common'
import type { CityId, DistrictId } from './coloradoMap.js'
import { compareReadingOrder, neighbourCellIds, type HexId } from './hexes.js'
import { TERRAIN, type Terrain } from './terrain.js'

export type TerrainHex = { id: HexId; terrain: Exclude<Terrain, 'pass' | 'city' | 'district'> }

// A pass carries its printed place name, for the board's label.
export type PassHex = { id: HexId; terrain: 'pass'; name: string }

export type CityHex = { id: HexId; terrain: 'city'; cityId: CityId }

export type DistrictHex = { id: HexId; terrain: 'district'; districtId: DistrictId }

export type Hex = TerrainHex | PassHex | CityHex | DistrictHex

// Two hexes a printed red side parts: not adjacent for building.
export type ImpassablePair = readonly [HexId, HexId]

export type MapDefinition = {
    readonly orientation: HexOrientation
    readonly hexes: readonly Hex[]
    readonly impassable: readonly ImpassablePair[]
}

export class BoardMap {
    readonly orientation: HexOrientation
    // In reading order (`compareReadingOrder`).
    readonly hexes: readonly Hex[]
    // As the map lists them, for the board to draw.
    readonly impassable: readonly ImpassablePair[]

    private readonly hexesById: ReadonlyMap<string, Hex>
    private readonly cityHexes: ReadonlyMap<CityId, HexId>
    private readonly districtHexes: ReadonlyMap<DistrictId, HexId>
    private readonly adjacency: ReadonlyMap<HexId, readonly HexId[]>

    constructor(definition: MapDefinition) {
        this.orientation = definition.orientation
        this.hexes = [...definition.hexes].sort((a, b) =>
            compareReadingOrder(definition.orientation, a.id, b.id)
        )
        this.impassable = definition.impassable
        this.hexesById = this.indexHexes()
        this.cityHexes = this.placeHexes((hex) => (hex.terrain === 'city' ? hex.cityId : undefined))
        this.districtHexes = this.placeHexes((hex) =>
            hex.terrain === 'district' ? hex.districtId : undefined
        )
        this.adjacency = this.adjacencyOf(definition.impassable)
    }

    hasHex(hexId: string): hexId is HexId {
        return this.hexesById.has(hexId)
    }

    hex(hexId: HexId): Hex {
        const hex = this.hexesById.get(hexId)
        assertExists(hex, `No hex ${hexId} on the map`)
        return hex
    }

    terrain(hexId: HexId): Terrain {
        return this.hex(hexId).terrain
    }

    // Build Railroad Track: the points a cube in the hex costs.
    cost(hexId: HexId): number {
        return TERRAIN[this.terrain(hexId)].cost
    }

    // How many railroads the hex holds.
    capacity(hexId: HexId): number {
        return TERRAIN[this.terrain(hexId)].capacity
    }

    cityIn(hexId: HexId): CityId | undefined {
        const hex = this.hex(hexId)
        return hex.terrain === 'city' ? hex.cityId : undefined
    }

    districtIn(hexId: HexId): DistrictId | undefined {
        const hex = this.hex(hexId)
        return hex.terrain === 'district' ? hex.districtId : undefined
    }

    cityHexId(cityId: CityId): HexId {
        const hexId = this.cityHexes.get(cityId)
        assertExists(hexId, `No hex holds ${cityId}`)
        return hexId
    }

    districtHexId(districtId: DistrictId): HexId {
        const hexId = this.districtHexes.get(districtId)
        assertExists(hexId, `No hex holds ${districtId}`)
        return hexId
    }

    // The hexes sharing a side with this one, less any a red side parts from it.
    adjacentHexIds(hexId: HexId): readonly HexId[] {
        const adjacent = this.adjacency.get(hexId)
        assertExists(adjacent, `No hex ${hexId} on the map`)
        return adjacent
    }

    private indexHexes(): Map<string, Hex> {
        const byId = new Map<string, Hex>()
        for (const hex of this.hexes) {
            assert(!byId.has(hex.id), `The map lists ${hex.id} twice`)
            byId.set(hex.id, hex)
        }
        return byId
    }

    private placeHexes<Id extends string>(placeOf: (hex: Hex) => Id | undefined): Map<Id, HexId> {
        const hexesByPlace = new Map<Id, HexId>()
        for (const hex of this.hexes) {
            const place = placeOf(hex)
            if (place === undefined) {
                continue
            }
            assert(!hexesByPlace.has(place), `The map puts ${place} in two hexes`)
            hexesByPlace.set(place, hex.id)
        }
        return hexesByPlace
    }

    private adjacencyOf(impassable: readonly ImpassablePair[]): Map<HexId, readonly HexId[]> {
        const touching = (hexId: HexId) =>
            neighbourCellIds(this.orientation, hexId).filter((cellId) => this.hexesById.has(cellId))
        const parted = new Set<string>()
        for (const [a, b] of impassable) {
            assert(this.hasHex(a) && this.hasHex(b), `${a} and ${b} are not both on the map`)
            assert(touching(a).includes(b), `${a} and ${b} share no side`)
            parted.add(`${a}|${b}`).add(`${b}|${a}`)
        }
        return new Map(
            this.hexes.map((hex) => [
                hex.id,
                touching(hex.id).filter((other) => !parted.has(`${hex.id}|${other}`))
            ])
        )
    }
}
