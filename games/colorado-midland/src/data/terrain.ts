export const TERRAIN_KINDS = ['normal', 'difficult', 'pass', 'city', 'district'] as const

export type Terrain = (typeof TERRAIN_KINDS)[number]

export type TerrainRules = {
    readonly cost: number
    // How many railroads one hex of the kind holds.
    readonly capacity: number
}

export const TERRAIN: Readonly<Record<Terrain, TerrainRules>> = {
    normal: { cost: 1, capacity: 2 },
    difficult: { cost: 2, capacity: 2 },
    pass: { cost: 4, capacity: 1 },
    city: { cost: 1, capacity: 3 },
    district: { cost: 1, capacity: 3 }
}

export const BUILD_POINTS = 5
