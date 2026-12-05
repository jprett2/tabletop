import { assertExists } from '@tabletop/common'
import type { CityColour } from './boardMap.js'
import type { MapId } from './maps.js'

// Build Railroad Track: a railroad entering a city gains the points of the city's colour. France:
// yellow 1, purple 2, red 3, and Marseille, blue, 4. Germany: yellow 1, purple 2, red 3, blue 4,
// and Berlin, white, 8.
export const CITY_POINTS: Readonly<Record<MapId, Readonly<Partial<Record<CityColour, number>>>>> = {
    'map.fr': { yellow: 1, purple: 2, red: 3, blue: 4 },
    'map.de': { yellow: 1, purple: 2, red: 3, blue: 4, white: 8 }
}

// Build Railroad Track: the points a city of the colour gives on the map (rules-interpretations:
// City points).
export function pointsOfColour(mapId: MapId, colour: CityColour): number {
    const points = CITY_POINTS[mapId][colour]
    assertExists(points, `${mapId} has no ${colour} city`)
    return points
}
