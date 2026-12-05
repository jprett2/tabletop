import {
    startingRailroadNamedForCity,
    type CityDefinition,
    type MapDefinition,
    type RailroadDefinition
} from './boardMap.js'

// Germany, from the Franco-German Rails expansion. Only the starting railroads and their cities are
// listed; the hex table and the other railroads follow, transcribed from the printed board and
// shares. Each railroad is named for its city.

export const GERMANY_CITIES: readonly CityDefinition[] = [
    { id: 'germany-hamburg', name: 'Hamburg', twoVp: false },
    { id: 'germany-berlin', name: 'Berlin', twoVp: false },
    { id: 'germany-dortmund', name: 'Dortmund', twoVp: false },
    { id: 'germany-kassel', name: 'Kassel', twoVp: false },
    { id: 'germany-leipzig', name: 'Leipzig', twoVp: false },
    { id: 'germany-karlsruhe', name: 'Karlsruhe', twoVp: false },
    { id: 'germany-munchen', name: 'München', twoVp: false }
]

export const GERMANY_RAILROADS: readonly RailroadDefinition[] = [
    startingRailroadNamedForCity('germany-hamburg', 'Hamburg', 'germany-hamburg'),
    startingRailroadNamedForCity('germany-berlin', 'Berlin', 'germany-berlin'),
    startingRailroadNamedForCity('germany-dortmund', 'Dortmund', 'germany-dortmund'),
    startingRailroadNamedForCity('germany-kassel', 'Kassel', 'germany-kassel'),
    startingRailroadNamedForCity('germany-leipzig', 'Leipzig', 'germany-leipzig'),
    startingRailroadNamedForCity('germany-karlsruhe', 'Karlsruhe', 'germany-karlsruhe'),
    startingRailroadNamedForCity('germany-munchen', 'München', 'germany-munchen')
]

export const GERMANY_MAP: MapDefinition = {
    hexes: [],
    cities: GERMANY_CITIES,
    railroads: GERMANY_RAILROADS
}
