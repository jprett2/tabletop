import * as Type from 'typebox'

// The two sides of the board: France and Germany.
export const MAP_IDS = ['map.fr', 'map.de'] as const

export const MapId = Type.Enum(MAP_IDS)
export type MapId = Type.Static<typeof MapId>

// The key a map's hex and city ids carry, `hex.<key>.…` and `city.<key>.…`; one per map id.
export const MAP_KEYS = ['fr', 'de'] as const

export type MapKey = (typeof MAP_KEYS)[number]

export const MAP_KEY_OF: Readonly<Record<MapId, MapKey>> = {
    'map.fr': 'fr',
    'map.de': 'de'
}

export type MapDetails = {
    readonly name: string
    // One line under the creation form's map choice.
    readonly description: string
}

// Each map's name as the creation form lists it. This module holds no map data, so the title's
// metadata can name the maps without loading them.
export const MAP_DETAILS: Readonly<Record<MapId, MapDetails>> = {
    'map.fr': { name: 'France', description: 'The France side of the board.' },
    'map.de': { name: 'Germany', description: 'The Germany side of the board.' }
}
