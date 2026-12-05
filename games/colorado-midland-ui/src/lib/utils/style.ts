import {
    CITIES,
    DISTRICTS,
    DISTRICT_VP,
    RAILROADS,
    type CityId,
    type DistrictId,
    type RailroadId
} from '@tabletop/colorado-midland'

export type RailroadStyle = { name: string; fill: string; text: string }

// Each colour group as the table draws it: its name, its colour and the text that reads on it.
export const RAILROAD_STYLE: Readonly<Record<RailroadId, RailroadStyle>> = {
    'railroad.purple': {
        name: 'Purple',
        fill: 'var(--cm-railroad-purple)',
        text: 'var(--cm-on-railroad-dark)'
    },
    'railroad.blue': {
        name: 'Blue',
        fill: 'var(--cm-railroad-blue)',
        text: 'var(--cm-on-railroad-dark)'
    },
    'railroad.yellow': { name: 'Yellow', fill: 'var(--cm-railroad-yellow)', text: 'var(--cm-ink)' },
    'railroad.green': {
        name: 'Green',
        fill: 'var(--cm-railroad-green)',
        text: 'var(--cm-on-railroad-dark)'
    },
    'railroad.red': {
        name: 'Red',
        fill: 'var(--cm-railroad-red)',
        text: 'var(--cm-on-railroad-dark)'
    },
    'railroad.brown': {
        name: 'Brown',
        fill: 'var(--cm-railroad-brown)',
        text: 'var(--cm-on-railroad-dark)'
    }
}

export const RAILROAD_ORDER: readonly RailroadId[] = RAILROADS.map((railroad) => railroad.id)

export function railroadName(railroadId: RailroadId): string {
    return RAILROAD_STYLE[railroadId].name
}

export type DistrictStyle = { name: string; fill: string; text: string; value: number }

const DISTRICT_NAMES: ReadonlyMap<DistrictId, string> = new Map(
    DISTRICTS.map((district) => [district.id, district.name])
)

const CITY_NAMES: ReadonlyMap<CityId, string> = new Map(CITIES.map((city) => [city.id, city.name]))

export function districtName(districtId: DistrictId): string {
    return DISTRICT_NAMES.get(districtId) ?? districtId
}

export function cityName(cityId: CityId): string {
    return CITY_NAMES.get(cityId) ?? cityId
}

// A district's hex as the table draws it: its printed colour, the text that reads on it, and the
// victory points its claims print.
export function districtStyle(districtId: DistrictId): DistrictStyle {
    return {
        name: districtName(districtId),
        fill: `var(--cm-district-${districtId})`,
        text: `var(--cm-district-${districtId}-text)`,
        value: DISTRICT_VP[districtId]
    }
}
