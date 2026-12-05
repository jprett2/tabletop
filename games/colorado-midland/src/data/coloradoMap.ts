import { HexOrientation } from '@tabletop/common'
import * as Type from 'typebox'
import { BoardMap, type MapDefinition } from './boardMap.js'
import { COLORADO_HEXES, COLORADO_IMPASSABLE } from './coloradoHexes.js'

// The places the rules name, and the board: its hex table (each hex's terrain, the city, district and
// pass hexes, and the red sides) is transcribed from the printed board, in `coloradoHexes.ts`.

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

export const COLORADO_MAP: MapDefinition = {
    orientation: HexOrientation.Flat,
    hexes: COLORADO_HEXES,
    impassable: COLORADO_IMPASSABLE
}

const COLORADO_BOARD = new BoardMap(COLORADO_MAP)

// The game's board: every action and state handler reads the map through this.
export function coloradoBoard(): BoardMap {
    return COLORADO_BOARD
}
