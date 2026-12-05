import * as Type from 'typebox'
import type { RailroadId } from './ids.js'

// The base game's map and the two maps of the Franco-German Rails expansion. A map's id is also the
// key its city and railroad ids carry (`south-atlanta`, `south-sc`), so one state schema serves
// every map.
export const MAP_IDS = ['south', 'france', 'germany'] as const

export const MapId = Type.Enum(MAP_IDS)
export type MapId = Type.Static<typeof MapId>

export type MapDetails = {
    readonly name: string
    // One line under the creation form's map choice.
    readonly description: string
}

// Each map's name as the creation form lists it. This module holds no map data, so the title's
// metadata can name the maps without loading them.
export const MAP_DETAILS: Readonly<Record<MapId, MapDetails>> = {
    south: { name: 'Southern US', description: 'The base game’s map.' },
    france: { name: 'France', description: 'From the Franco-German Rails expansion.' },
    germany: { name: 'Germany', description: 'From the Franco-German Rails expansion.' }
}

export type MapRules = {
    // The railroad the start player must charter on the game's first turn.
    readonly forcedFirstCharter?: RailroadId
    // One more railroad, drawn at setup from the others, joins the starting set.
    readonly extraRandomStarter: boolean
}

// What differs between the maps beyond their cities and railroads (rules-interpretations: Maps and
// their starting railroads).
export const MAP_RULES: Readonly<Record<MapId, MapRules>> = {
    south: { forcedFirstCharter: 'south-sc', extraRandomStarter: false },
    france: { extraRandomStarter: false },
    germany: { extraRandomStarter: true }
}
