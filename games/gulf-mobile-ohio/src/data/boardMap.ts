import { assert, assertExists } from '@tabletop/common'
import { CITY_VP, TWO_VP_CITY_VP } from './building.js'
import { compareReadingOrder, neighbourCellIds, type HexId } from './hexes.js'
import type { CityId, RailroadId } from './ids.js'

export const HEX_KINDS = ['city', 'rural', 'mountain'] as const

export type HexKind = (typeof HEX_KINDS)[number]

// A rural hex holds one cube; a mountain holds none.
export type PlainHex = { id: HexId; kind: Exclude<HexKind, 'city'> }

export type CityHex = { id: HexId; kind: 'city'; cityId: CityId }

export type Hex = PlainHex | CityHex

export type CityDefinition = {
    readonly id: CityId
    readonly name: string
    // Atlanta on the Southern US.
    readonly twoVp: boolean
}

export type RailroadDefinition = {
    readonly id: RailroadId
    readonly abbreviation: string
    readonly name: string
    // One for a starting railroad, its home; two for the others, the President choosing.
    readonly startCityIds: readonly CityId[]
    // Available from setup.
    readonly starting: boolean
    // Adds a point to the charter bonus.
    readonly plusOne: boolean
}

// The expansion maps' railroads are generic lines, each named for the one city it starts in.
export function startingRailroadNamedForCity(
    id: RailroadId,
    name: string,
    homeCityId: CityId
): RailroadDefinition {
    return {
        id,
        abbreviation: name,
        name,
        startCityIds: [homeCityId],
        starting: true,
        plusOne: false
    }
}

export type MapDefinition = {
    readonly hexes: readonly Hex[]
    readonly cities: readonly CityDefinition[]
    readonly railroads: readonly RailroadDefinition[]
}

export class BoardMap {
    // In reading order (`compareReadingOrder`).
    readonly hexes: readonly Hex[]
    readonly cities: readonly CityDefinition[]
    readonly railroads: readonly RailroadDefinition[]

    private readonly hexesById: ReadonlyMap<string, Hex>
    private readonly citiesById: ReadonlyMap<CityId, CityDefinition>
    private readonly railroadsById: ReadonlyMap<RailroadId, RailroadDefinition>
    private readonly cityHexes: ReadonlyMap<CityId, HexId>
    private readonly adjacency: ReadonlyMap<HexId, readonly HexId[]>

    constructor(definition: MapDefinition) {
        this.hexes = [...definition.hexes].sort((a, b) => compareReadingOrder(a.id, b.id))
        this.cities = definition.cities
        this.railroads = definition.railroads
        this.hexesById = this.indexHexes()
        this.citiesById = new Map(definition.cities.map((city) => [city.id, city]))
        this.railroadsById = this.indexRailroads()
        this.cityHexes = this.placeCities()
        this.adjacency = this.adjacencyOf()
    }

    hasHex(hexId: string): hexId is HexId {
        return this.hexesById.has(hexId)
    }

    hex(hexId: HexId): Hex {
        const hex = this.hexesById.get(hexId)
        assertExists(hex, `No hex ${hexId} on the map`)
        return hex
    }

    kind(hexId: HexId): HexKind {
        return this.hex(hexId).kind
    }

    cityIn(hexId: HexId): CityId | undefined {
        const hex = this.hex(hexId)
        return hex.kind === 'city' ? hex.cityId : undefined
    }

    cityHexId(cityId: CityId): HexId {
        const hexId = this.cityHexes.get(cityId)
        assertExists(hexId, `No hex holds ${cityId}`)
        return hexId
    }

    city(cityId: CityId): CityDefinition {
        const city = this.citiesById.get(cityId)
        assertExists(city, `No city ${cityId} on the map`)
        return city
    }

    // The victory points a cube placed in the city scores.
    cityVp(cityId: CityId): number {
        return this.city(cityId).twoVp ? TWO_VP_CITY_VP : CITY_VP
    }

    railroad(railroadId: RailroadId): RailroadDefinition {
        const railroad = this.railroadsById.get(railroadId)
        assertExists(railroad, `No railroad ${railroadId} on the map`)
        return railroad
    }

    // In the map's railroad order.
    railroadsStartingIn(cityId: CityId): RailroadId[] {
        return this.railroads
            .filter((railroad) => railroad.startCityIds.includes(cityId))
            .map((railroad) => railroad.id)
    }

    // The hexes sharing a side with this one.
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

    private indexRailroads(): Map<RailroadId, RailroadDefinition> {
        for (const railroad of this.railroads) {
            for (const cityId of railroad.startCityIds) {
                assert(
                    this.citiesById.has(cityId),
                    `${railroad.id} starts in ${cityId}, off the map`
                )
            }
        }
        return new Map(this.railroads.map((railroad) => [railroad.id, railroad]))
    }

    private placeCities(): Map<CityId, HexId> {
        const hexesByCity = new Map<CityId, HexId>()
        for (const hex of this.hexes) {
            if (hex.kind !== 'city') {
                continue
            }
            assert(this.citiesById.has(hex.cityId), `${hex.id} holds ${hex.cityId}, off the map`)
            assert(!hexesByCity.has(hex.cityId), `The map puts ${hex.cityId} in two hexes`)
            hexesByCity.set(hex.cityId, hex.id)
        }
        return hexesByCity
    }

    private adjacencyOf(): Map<HexId, readonly HexId[]> {
        return new Map(
            this.hexes.map((hex) => [
                hex.id,
                neighbourCellIds(hex.id).filter((cellId) => this.hexesById.has(cellId))
            ])
        )
    }
}
