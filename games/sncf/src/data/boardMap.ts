import * as Type from 'typebox'
import { assert, assertExists, HexOrientation } from '@tabletop/common'
import { compareReadingOrder, neighbourCellIds, type HexId } from './hexes.js'
import { MAP_KEYS, type MapId, type MapKey } from './maps.js'

// The default lets `Value.Create` build an action schema that holds a city; every action sets its
// own.
export const CityId = Type.TemplateLiteral(
    [Type.Literal('city.'), Type.Enum(MAP_KEYS), Type.Literal('.'), Type.String()],
    { default: 'city.fr.marseille' }
)
export type CityId = Type.Static<typeof CityId>

// A city's printed colour, which gives its points on each map (`data/cityPoints.ts`).
export const CITY_COLOURS = ['yellow', 'purple', 'red', 'blue', 'white'] as const
export type CityColour = (typeof CITY_COLOURS)[number]

// Setup (France): the six Paris Suburbs, each taking one railroad's starting cube.
export const SUBURB_IDS = [
    'suburb-1',
    'suburb-2',
    'suburb-3',
    'suburb-4',
    'suburb-5',
    'suburb-6'
] as const
export type SuburbId = (typeof SUBURB_IDS)[number]

export type City = {
    readonly id: CityId
    readonly name: string
    readonly hexId: HexId
    readonly colour: CityColour
}

// The board's hex kinds: a rural hex has no name; a city hex has one; Paris, in the middle of
// France, is closed; a Paris Suburb is one of the six hexes ringing it.
export type RuralHex = { readonly id: HexId; readonly kind: 'rural' }
export type CityHex = { readonly id: HexId; readonly kind: 'city'; readonly cityId: CityId }
export type ParisHex = { readonly id: HexId; readonly kind: 'paris' }
export type SuburbHex = { readonly id: HexId; readonly kind: 'suburb'; readonly suburbId: SuburbId }

export type Hex = RuralHex | CityHex | ParisHex | SuburbHex
export type HexKind = Hex['kind']

// Two hexes a heavy black line parts: not adjacent for building or for any path the rules check.
export type ImpassablePair = readonly [HexId, HexId]

// One side of the board as printed. The rules read it through `BoardMap`.
export type MapDefinition = {
    readonly id: MapId
    readonly key: MapKey
    readonly orientation: HexOrientation
    readonly hexes: readonly Hex[]
    readonly cities: readonly City[]
    readonly impassable: readonly ImpassablePair[]
}

export type HexCapacity = 0 | 1 | 2

// Build Railroad Track: a rural hex holds two railroads, a city one, and no railroad enters
// Paris. A suburb holds two, as a rural hex (rules-interpretations: Capacity).
const CAPACITY: Readonly<Record<HexKind, HexCapacity>> = {
    rural: 2,
    suburb: 2,
    city: 1,
    paris: 0
}

export class BoardMap {
    readonly id: MapId
    readonly key: MapKey
    readonly orientation: HexOrientation
    // In reading order (`compareReadingOrder`).
    readonly hexes: readonly Hex[]
    // In the map table's order.
    readonly cities: readonly City[]
    // As the map lists them, for the board to draw.
    readonly impassable: readonly ImpassablePair[]

    private readonly hexesById: ReadonlyMap<string, Hex>
    private readonly citiesById: ReadonlyMap<string, City>
    private readonly touching: ReadonlyMap<HexId, readonly HexId[]>
    private readonly adjacency: ReadonlyMap<HexId, readonly HexId[]>
    private readonly parted: ReadonlySet<string>

    constructor(definition: MapDefinition) {
        this.id = definition.id
        this.key = definition.key
        this.orientation = definition.orientation
        this.hexes = [...definition.hexes].sort((a, b) =>
            compareReadingOrder(definition.orientation, a.id, b.id)
        )
        this.cities = definition.cities
        this.impassable = definition.impassable
        this.hexesById = this.indexHexes()
        this.citiesById = this.indexCities()
        this.assertCitiesPlaced()
        this.touching = new Map(
            this.hexes.map((hex) => [hex.id, this.cellNeighboursOnBoard(hex.id)])
        )
        this.parted = this.partedPairs()
        this.adjacency = new Map(
            this.hexes.map((hex) => [
                hex.id,
                this.touchingHexIds(hex.id).filter(
                    (other) => !this.isImpassableBetween(hex.id, other)
                )
            ])
        )
        this.assertParisRinged()
    }

    hasHex(hexId: string): hexId is HexId {
        return this.hexesById.has(hexId)
    }

    hasCity(cityId: string): cityId is CityId {
        return this.citiesById.has(cityId)
    }

    hex(hexId: HexId): Hex {
        const hex = this.hexesById.get(hexId)
        assertExists(hex, `No hex ${hexId} on ${this.id}`)
        return hex
    }

    kind(hexId: HexId): HexKind {
        return this.hex(hexId).kind
    }

    city(cityId: CityId): City {
        const city = this.citiesById.get(cityId)
        assertExists(city, `No city ${cityId} on ${this.id}`)
        return city
    }

    cityIn(hexId: HexId): City | undefined {
        const hex = this.hex(hexId)
        return hex.kind === 'city' ? this.city(hex.cityId) : undefined
    }

    cityHexId(cityId: CityId): HexId {
        return this.city(cityId).hexId
    }

    // Build Railroad Track: no railroad enters Paris.
    isParis(hexId: HexId): boolean {
        return this.kind(hexId) === 'paris'
    }

    // France's Paris; Germany has none.
    parisHexId(): HexId | undefined {
        return this.hexes.find((hex) => hex.kind === 'paris')?.id
    }

    // Setup (France): the six suburbs in suburb order; none on Germany.
    suburbHexIds(): HexId[] {
        return SUBURB_IDS.flatMap((suburbId) =>
            this.hexes
                .filter((hex) => hex.kind === 'suburb' && hex.suburbId === suburbId)
                .map((hex) => hex.id)
        )
    }

    // Build Railroad Track: how many railroads the hex holds.
    capacity(hexId: HexId): HexCapacity {
        return CAPACITY[this.kind(hexId)]
    }

    // The hexes on the board sharing a side with this one, a heavy black line or not.
    touchingHexIds(hexId: HexId): readonly HexId[] {
        const touching = this.touching.get(hexId)
        assertExists(touching, `No hex ${hexId} on ${this.id}`)
        return touching
    }

    // Build Railroad Track: the hexes sharing a side with this one, less those a heavy black line
    // parts from it.
    adjacentHexIds(hexId: HexId): readonly HexId[] {
        const adjacent = this.adjacency.get(hexId)
        assertExists(adjacent, `No hex ${hexId} on ${this.id}`)
        return adjacent
    }

    isImpassableBetween(a: HexId, b: HexId): boolean {
        return this.parted.has(`${a}|${b}`)
    }

    private cellNeighboursOnBoard(hexId: HexId): HexId[] {
        return neighbourCellIds(this.orientation, hexId).filter((cellId) =>
            this.hexesById.has(cellId)
        )
    }

    private indexHexes(): Map<string, Hex> {
        const byId = new Map<string, Hex>()
        for (const hex of this.hexes) {
            assert(hex.id.startsWith(`hex.${this.key}.`), `${hex.id} is not ${this.id}’s`)
            assert(!byId.has(hex.id), `${this.id} lists ${hex.id} twice`)
            byId.set(hex.id, hex)
        }
        return byId
    }

    private indexCities(): Map<string, City> {
        const byId = new Map<string, City>()
        for (const city of this.cities) {
            assert(!byId.has(city.id), `${this.id} lists ${city.id} twice`)
            byId.set(city.id, city)
        }
        return byId
    }

    // Every city in exactly one hex: its own, which names it.
    private assertCitiesPlaced() {
        const hexOfCity = new Map<CityId, HexId>()
        for (const hex of this.hexes) {
            if (hex.kind !== 'city') {
                continue
            }
            assert(
                this.citiesById.has(hex.cityId),
                `${hex.id} names a city ${this.id} does not list`
            )
            assert(!hexOfCity.has(hex.cityId), `${this.id} puts ${hex.cityId} in two hexes`)
            hexOfCity.set(hex.cityId, hex.id)
        }
        for (const city of this.cities) {
            assert(
                hexOfCity.get(city.id) === city.hexId,
                `${city.id} is not in a city hex of ${this.id}`
            )
        }
    }

    // Every heavy black line lies between two hexes of the map that share a side.
    private partedPairs(): Set<string> {
        const parted = new Set<string>()
        for (const [a, b] of this.impassable) {
            assert(this.hasHex(a) && this.hasHex(b), `${a} and ${b} are not both on ${this.id}`)
            assert(this.touchingHexIds(a).includes(b), `${a} and ${b} share no side on ${this.id}`)
            parted.add(`${a}|${b}`).add(`${b}|${a}`)
        }
        return parted
    }

    // Setup (France): Paris, closed, ringed by the six suburbs; a map without Paris has no suburb.
    private assertParisRinged() {
        const parisHexes = this.hexes.filter((hex) => hex.kind === 'paris')
        const suburbs = this.hexes.filter((hex) => hex.kind === 'suburb')
        assert(parisHexes.length <= 1, `${this.id} has more than one Paris`)
        for (const suburbId of SUBURB_IDS) {
            assert(
                suburbs.filter((hex) => hex.suburbId === suburbId).length <= 1,
                `${this.id} lists ${suburbId} twice`
            )
        }
        const [paris] = parisHexes
        if (paris === undefined) {
            assert(suburbs.length === 0, `${this.id} has suburbs but no Paris`)
            return
        }
        const ring = new Set(this.touchingHexIds(paris.id))
        assert(
            suburbs.length === SUBURB_IDS.length &&
                ring.size === SUBURB_IDS.length &&
                suburbs.every((hex) => ring.has(hex.id)),
            `${this.id}’s Paris is not ringed by its six suburbs`
        )
    }
}
