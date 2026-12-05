import { HexOrientation } from '@tabletop/common'
import type { CityId, MapDefinition } from './boardMap.js'

// The place the rules name on Germany: Berlin. Germany has no Paris and no suburbs. The hex table
// (every hex, the cities with their names and colours, and any heavy black lines) is transcribed
// from the printed board and follows, with the board's orientation; until then the map holds no
// hex, and the board model is tested on a fixture map.

export const BERLIN: CityId = 'city.de.berlin'

export const GERMANY_MAP: MapDefinition = {
    id: 'map.de',
    key: 'de',
    orientation: HexOrientation.Flat,
    hexes: [],
    cities: [],
    impassable: []
}
