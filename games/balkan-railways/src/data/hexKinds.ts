// The board's hex kinds and what each kind's rules say. Rule code reads these figures from here
// and never names a kind's numbers itself.
export const HEX_KINDS = [
    'plain',
    'hills',
    'mountain',
    'trieste',
    'town',
    'minor-city',
    'major-city',
    'major-capital',
    'istanbul-approach',
    'istanbul'
] as const
export type HexKind = (typeof HEX_KINDS)[number]

// The kinds whose hexes carry a printed name; the rural hexes and the Approaches have none.
export const NAMED_KINDS = [
    'trieste',
    'town',
    'minor-city',
    'major-city',
    'major-capital',
    'istanbul'
] as const satisfies readonly HexKind[]
export type NamedKind = (typeof NAMED_KINDS)[number]
export type UnnamedKind = Exclude<HexKind, NamedKind>

export type CityAward = 'towns' | 'minor-cities' | 'major-cities'

// Income a railway gains on first reaching an urban hex: `first` for the hex's first railway,
// `second` for every later one.
export type UrbanIncome = {
    readonly first: number
    readonly second: number
}

// How a cube may enter a hex of the kind: by any build, only by a Start placing that single
// cube, or never.
export type HexEntry = 'any-build' | 'single-cube-start' | 'never'

export type HexKindRule = {
    // Cubes the hex holds, of different players.
    readonly capacity: number | 'unlimited'
    // Added to the price of each cube placed in the hex.
    readonly terrainSurcharge: number
    // Added once to the price of a cube placed in a hex that already holds any cube.
    readonly occupiedSurcharge: number
    // Present only on urban kinds.
    readonly income?: UrbanIncome
    // The city award the hex counts for, if any.
    readonly cityAward?: CityAward
    readonly entry: HexEntry
    // A cube here leaves the build's count and price: it costs nothing.
    readonly freeCube: boolean
    // A player may hold a cube in only one hex of the kind.
    readonly onePerPlayer: boolean
}

const RURAL = {
    occupiedSurcharge: 1,
    entry: 'any-build',
    freeCube: false,
    onePerPlayer: false
} as const

const CITY = { ...RURAL, capacity: 2, terrainSurcharge: 0 } as const

export const HEX_KIND_RULES: Readonly<Record<HexKind, HexKindRule>> = {
    plain: { ...RURAL, capacity: 2, terrainSurcharge: 0 },
    hills: { ...RURAL, capacity: 2, terrainSurcharge: 1 },
    // One railway only.
    mountain: { ...RURAL, capacity: 1, terrainSurcharge: 2 },
    // No cube limit; every railway gains the same, and the occupied surcharge is charged once.
    trieste: {
        ...CITY,
        capacity: 'unlimited',
        income: { first: 1, second: 1 }
    },
    town: { ...CITY, income: { first: 2, second: 1 }, cityAward: 'towns' },
    'minor-city': { ...CITY, income: { first: 3, second: 2 }, cityAward: 'minor-cities' },
    'major-city': { ...CITY, income: { first: 4, second: 3 }, cityAward: 'major-cities' },
    // Both railways gain the same; capitals count for no city award.
    'major-capital': { ...CITY, income: { first: 5, second: 5 } },
    // Entered only by a Start of that one cube, which costs nothing; one per player; every railway
    // gains the same.
    'istanbul-approach': {
        ...CITY,
        occupiedSurcharge: 0,
        income: { first: 7, second: 7 },
        entry: 'single-cube-start',
        freeCube: true,
        onePerPlayer: true
    },
    // No track ever, and it pays nothing.
    istanbul: { ...RURAL, capacity: 0, terrainSurcharge: 0, entry: 'never' }
}

export function isNamedKind(kind: HexKind): kind is NamedKind {
    return NAMED_KINDS.some((named) => named === kind)
}

export function isUrbanKind(kind: HexKind): boolean {
    return HEX_KIND_RULES[kind].income !== undefined
}
