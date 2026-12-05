import { RAILROADS, type CityColour, type RailroadId } from '@tabletop/sncf'

export type RailroadStyle = { name: string; fill: string; text: string }

// Each railroad as the table draws it: its name, its colour and the text that reads on it.
export const RAILROAD_STYLE: Readonly<Record<RailroadId, RailroadStyle>> = {
    'railroad.red': {
        name: 'Red',
        fill: 'var(--sn-railroad-red)',
        text: 'var(--sn-on-railroad-dark)'
    },
    'railroad.blue': {
        name: 'Blue',
        fill: 'var(--sn-railroad-blue)',
        text: 'var(--sn-on-railroad-dark)'
    },
    'railroad.green': {
        name: 'Green',
        fill: 'var(--sn-railroad-green)',
        text: 'var(--sn-on-railroad-dark)'
    },
    'railroad.yellow': { name: 'Yellow', fill: 'var(--sn-railroad-yellow)', text: 'var(--sn-ink)' },
    'railroad.purple': {
        name: 'Purple',
        fill: 'var(--sn-railroad-purple)',
        text: 'var(--sn-on-railroad-dark)'
    },
    'railroad.black': {
        name: 'Black',
        fill: 'var(--sn-railroad-black)',
        text: 'var(--sn-on-railroad-dark)'
    }
}

// The railroads in the order the table lists them.
export const RAILROAD_ORDER: readonly RailroadId[] = RAILROADS.map((railroad) => railroad.id)

export function railroadName(railroadId: RailroadId): string {
    return RAILROAD_STYLE[railroadId].name
}

export type CityStyle = { tint: string; badge: string; badgeText: string; badgeEdge: string }

// A city as the map draws it: a pale tint of its points colour, and a round badge in the full
// colour with its points in the colour that reads on it; the yellow and white badges take an ink
// edge, as they would vanish on a pale tint.
export const CITY_STYLE: Readonly<Record<CityColour, CityStyle>> = {
    yellow: {
        tint: 'var(--sn-city-yellow)',
        badge: 'var(--sn-railroad-yellow)',
        badgeText: 'var(--sn-ink)',
        badgeEdge: 'var(--sn-city-name)'
    },
    purple: {
        tint: 'var(--sn-city-purple)',
        badge: 'var(--sn-railroad-purple)',
        badgeText: 'var(--sn-on-railroad-dark)',
        badgeEdge: 'none'
    },
    red: {
        tint: 'var(--sn-city-red)',
        badge: 'var(--sn-railroad-red)',
        badgeText: 'var(--sn-on-railroad-dark)',
        badgeEdge: 'none'
    },
    blue: {
        tint: 'var(--sn-city-blue)',
        badge: 'var(--sn-railroad-blue)',
        badgeText: 'var(--sn-on-railroad-dark)',
        badgeEdge: 'none'
    },
    white: {
        tint: 'var(--sn-city-white)',
        badge: 'var(--sn-badge-white)',
        badgeText: 'var(--sn-ink)',
        badgeEdge: 'var(--sn-city-name)'
    }
}
