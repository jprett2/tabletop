import * as Type from 'typebox'

// The places the rules name. The hex table (each hex's terrain, the city and district hexes and the
// impassable sides) is transcribed from the printed board and follows; until then no hex is defined
// here, and the board model is tested on a fixture map.

export const CITY_IDS = ['denver', 'colorado-springs', 'pueblo', 'trinidad'] as const

export const CityId = Type.Enum(CITY_IDS)
export type CityId = Type.Static<typeof CityId>

export const DISTRICT_IDS = [
    'leadville',
    'silverton',
    'creede',
    'crested-butte',
    'aspen',
    'cripple-creek',
    'ouray',
    'georgetown',
    'telluride',
    'lake-city'
] as const

export const DistrictId = Type.Enum(DISTRICT_IDS)
export type DistrictId = Type.Static<typeof DistrictId>

export type Place<Id extends string> = {
    readonly id: Id
    readonly name: string
}

export const CITIES: readonly Place<CityId>[] = [
    { id: 'denver', name: 'Denver' },
    { id: 'colorado-springs', name: 'Colorado Springs' },
    { id: 'pueblo', name: 'Pueblo' },
    { id: 'trinidad', name: 'Trinidad' }
]

export const DISTRICTS: readonly Place<DistrictId>[] = [
    { id: 'leadville', name: 'Leadville' },
    { id: 'silverton', name: 'Silverton' },
    { id: 'creede', name: 'Creede' },
    { id: 'crested-butte', name: 'Crested Butte' },
    { id: 'aspen', name: 'Aspen' },
    { id: 'cripple-creek', name: 'Cripple Creek' },
    { id: 'ouray', name: 'Ouray' },
    { id: 'georgetown', name: 'Georgetown' },
    { id: 'telluride', name: 'Telluride' },
    { id: 'lake-city', name: 'Lake City' }
]
