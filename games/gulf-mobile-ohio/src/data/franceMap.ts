import {
    startingRailroadNamedForCity,
    type CityDefinition,
    type MapDefinition,
    type RailroadDefinition
} from './boardMap.js'

// France, from the Franco-German Rails expansion. Only the starting railroads and their cities are
// listed; the hex table and the other railroads follow, transcribed from the printed board and
// shares. Each railroad is named for its city.

export const FRANCE_CITIES: readonly CityDefinition[] = [
    { id: 'france-lille', name: 'Lille', twoVp: false },
    { id: 'france-paris', name: 'Paris', twoVp: false },
    { id: 'france-strasbourg', name: 'Strasbourg', twoVp: false },
    { id: 'france-tours', name: 'Tours', twoVp: false },
    { id: 'france-lyon', name: 'Lyon', twoVp: false },
    { id: 'france-bordeaux', name: 'Bordeaux', twoVp: false },
    { id: 'france-nimes', name: 'Nîmes', twoVp: false }
]

export const FRANCE_RAILROADS: readonly RailroadDefinition[] = [
    startingRailroadNamedForCity('france-lille', 'Lille', 'france-lille'),
    startingRailroadNamedForCity('france-paris', 'Paris', 'france-paris'),
    startingRailroadNamedForCity('france-strasbourg', 'Strasbourg', 'france-strasbourg'),
    startingRailroadNamedForCity('france-tours', 'Tours', 'france-tours'),
    startingRailroadNamedForCity('france-lyon', 'Lyon', 'france-lyon'),
    startingRailroadNamedForCity('france-bordeaux', 'Bordeaux', 'france-bordeaux'),
    startingRailroadNamedForCity('france-nimes', 'Nîmes', 'france-nimes')
]

export const FRANCE_MAP: MapDefinition = {
    hexes: [],
    cities: FRANCE_CITIES,
    railroads: FRANCE_RAILROADS
}
