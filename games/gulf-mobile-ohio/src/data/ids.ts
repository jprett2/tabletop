import * as Type from 'typebox'

// Every city and railroad id carries its map's id, so one state schema serves every map. Each map
// lists only the cities and railroads the rulebooks name; the rest join with the map's hex table.

export const SOUTH_CITY_IDS = [
    'south-charleston',
    'south-richmond',
    'south-norfolk',
    'south-mobile',
    'south-memphis',
    'south-savannah',
    'south-wilmington',
    'south-new-orleans',
    'south-knoxville',
    'south-lynchburg',
    'south-atlanta',
    'south-macon',
    'south-montgomery',
    'south-columbus'
] as const

export const FRANCE_CITY_IDS = [
    'france-lille',
    'france-paris',
    'france-strasbourg',
    'france-tours',
    'france-lyon',
    'france-bordeaux',
    'france-nimes'
] as const

export const GERMANY_CITY_IDS = [
    'germany-hamburg',
    'germany-berlin',
    'germany-dortmund',
    'germany-kassel',
    'germany-leipzig',
    'germany-karlsruhe',
    'germany-munchen'
] as const

export const CITY_IDS = [...SOUTH_CITY_IDS, ...FRANCE_CITY_IDS, ...GERMANY_CITY_IDS] as const

export const CityId = Type.Enum(CITY_IDS)
export type CityId = Type.Static<typeof CityId>

export const SOUTH_RAILROAD_IDS = [
    'south-sc',
    'south-vc',
    'south-np',
    'south-gmo',
    'south-mc',
    'south-cen',
    'south-ww',
    'south-noj',
    'south-vt',
    'south-mw',
    'south-wp'
] as const

export const FRANCE_RAILROAD_IDS = [
    'france-lille',
    'france-paris',
    'france-strasbourg',
    'france-tours',
    'france-lyon',
    'france-bordeaux',
    'france-nimes'
] as const

export const GERMANY_RAILROAD_IDS = [
    'germany-hamburg',
    'germany-berlin',
    'germany-dortmund',
    'germany-kassel',
    'germany-leipzig',
    'germany-karlsruhe',
    'germany-munchen'
] as const

export const RAILROAD_IDS = [
    ...SOUTH_RAILROAD_IDS,
    ...FRANCE_RAILROAD_IDS,
    ...GERMANY_RAILROAD_IDS
] as const

export const RailroadId = Type.Enum(RAILROAD_IDS)
export type RailroadId = Type.Static<typeof RailroadId>
