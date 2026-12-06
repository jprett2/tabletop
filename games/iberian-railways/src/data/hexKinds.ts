// The board's hex kinds and what each kind's rules say. Rule code reads these figures from here
// and never names a kind's numbers itself.
export const HEX_KINDS = [
    'plain',
    'hills',
    'river',
    'town',
    'minor-city',
    'major-city',
    'lisbon',
    'outer-madrid',
    'inner-madrid'
] as const
export type HexKind = (typeof HEX_KINDS)[number]

// The kinds whose hexes carry a printed name; the rural hexes and the outer Madrid hexes have
// none.
export const NAMED_KINDS = [
    'town',
    'minor-city',
    'major-city',
    'lisbon',
    'inner-madrid'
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

export type HexKindRule = {
    // Cubes the hex holds, of different players; none means no track ever enters it.
    readonly capacity: number
    // Added to the price of each cube placed in the hex.
    readonly terrainSurcharge: number
    // Present only on urban kinds.
    readonly income?: UrbanIncome
    // The city award the hex counts for, if any.
    readonly cityAward?: CityAward
    // A player may hold a cube in only one hex of the kind.
    readonly onePerPlayer: boolean
}

const RURAL = { capacity: 2, onePerPlayer: false } as const

const CITY = { ...RURAL, terrainSurcharge: 0 } as const

export const HEX_KIND_RULES: Readonly<Record<HexKind, HexKindRule>> = {
    plain: { ...RURAL, terrainSurcharge: 0 },
    hills: { ...RURAL, terrainSurcharge: 1 },
    river: { ...RURAL, terrainSurcharge: 1 },
    town: { ...CITY, income: { first: 2, second: 1 }, cityAward: 'towns' },
    'minor-city': { ...CITY, income: { first: 3, second: 2 }, cityAward: 'minor-cities' },
    'major-city': { ...CITY, income: { first: 4, second: 3 }, cityAward: 'major-cities' },
    // Lisbon counts for no city award.
    lisbon: { ...CITY, income: { first: 5, second: 4 } },
    // One cube each, one hex per player, and every railway gains the same; no city award.
    'outer-madrid': { ...CITY, capacity: 1, income: { first: 6, second: 6 }, onePerPlayer: true },
    // No track ever, and it pays nothing.
    'inner-madrid': { ...CITY, capacity: 0 }
}

export function isNamedKind(kind: HexKind): kind is NamedKind {
    return NAMED_KINDS.some((named) => named === kind)
}

export function isUrbanKind(kind: HexKind): boolean {
    return HEX_KIND_RULES[kind].income !== undefined
}
