import type { CityDefinition, MapDefinition, RailroadDefinition } from './boardMap.js'

// The base game's map. Only the cities and railroads the rulebook names are listed; the hex table
// and the other railroads follow, transcribed from the printed board and shares.

export const SOUTH_CITIES: readonly CityDefinition[] = [
    { id: 'south-charleston', name: 'Charleston', twoVp: false },
    { id: 'south-richmond', name: 'Richmond', twoVp: false },
    { id: 'south-norfolk', name: 'Norfolk', twoVp: false },
    { id: 'south-mobile', name: 'Mobile', twoVp: false },
    { id: 'south-memphis', name: 'Memphis', twoVp: false },
    { id: 'south-savannah', name: 'Savannah', twoVp: false },
    { id: 'south-wilmington', name: 'Wilmington', twoVp: false },
    { id: 'south-new-orleans', name: 'New Orleans', twoVp: false },
    { id: 'south-knoxville', name: 'Knoxville', twoVp: false },
    { id: 'south-lynchburg', name: 'Lynchburg', twoVp: false },
    { id: 'south-atlanta', name: 'Atlanta', twoVp: true },
    { id: 'south-macon', name: 'Macon', twoVp: false },
    { id: 'south-montgomery', name: 'Montgomery', twoVp: false },
    { id: 'south-columbus', name: 'Columbus', twoVp: false }
]

export const SOUTH_RAILROADS: readonly RailroadDefinition[] = [
    {
        id: 'south-sc',
        abbreviation: 'SC',
        name: 'South Carolina',
        startCityIds: ['south-charleston'],
        starting: true,
        plusOne: false
    },
    {
        id: 'south-vc',
        abbreviation: 'VC',
        name: 'Virginia Central',
        startCityIds: ['south-richmond'],
        starting: true,
        plusOne: true
    },
    {
        id: 'south-np',
        abbreviation: 'N&P',
        name: 'Norfolk & Petersburg',
        startCityIds: ['south-norfolk'],
        starting: true,
        plusOne: false
    },
    {
        id: 'south-gmo',
        abbreviation: 'GM&O',
        name: 'Gulf, Mobile & Ohio',
        startCityIds: ['south-mobile'],
        starting: true,
        plusOne: true
    },
    {
        id: 'south-mc',
        abbreviation: 'M&C',
        name: 'Memphis & Charleston',
        startCityIds: ['south-memphis'],
        starting: true,
        plusOne: true
    },
    {
        id: 'south-cen',
        abbreviation: 'CEN',
        name: 'Central',
        startCityIds: ['south-savannah'],
        starting: true,
        plusOne: false
    },
    {
        id: 'south-ww',
        abbreviation: 'W&W',
        name: 'Wilmington & Weldon',
        startCityIds: ['south-wilmington'],
        starting: true,
        plusOne: false
    },
    {
        id: 'south-noj',
        abbreviation: 'NO&J',
        name: 'New Orleans & Jackson',
        startCityIds: ['south-new-orleans'],
        starting: true,
        plusOne: false
    },
    {
        id: 'south-vt',
        abbreviation: 'V&T',
        name: 'Virginia & Tennessee',
        startCityIds: ['south-knoxville', 'south-lynchburg'],
        starting: false,
        plusOne: false
    },
    {
        id: 'south-mw',
        abbreviation: 'M&W',
        name: 'Macon & Western',
        startCityIds: ['south-atlanta', 'south-macon'],
        starting: false,
        plusOne: false
    },
    {
        id: 'south-wp',
        abbreviation: 'WP',
        name: 'West Point',
        startCityIds: ['south-atlanta', 'south-montgomery'],
        starting: false,
        plusOne: false
    }
]

export const SOUTH_MAP: MapDefinition = {
    hexes: [],
    cities: SOUTH_CITIES,
    railroads: SOUTH_RAILROADS
}
