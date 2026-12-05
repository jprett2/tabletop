import { HexOrientation } from '@tabletop/common'
import type { CityId, MapDefinition } from './boardMap.js'

// The places the rules name on France: Paris and its six suburbs (hex kinds `paris` and
// `suburb`, `SUBURB_IDS`), and Marseille. The hex table (every hex, the cities with their names
// and colours, Paris, the suburbs and the heavy black lines) is transcribed from the printed board
// and follows, with the board's orientation; until then the map holds no hex, and the board model
// is tested on a fixture map.

export const MARSEILLE: CityId = 'city.fr.marseille'

export const FRANCE_MAP: MapDefinition = {
    id: 'map.fr',
    key: 'fr',
    orientation: HexOrientation.Flat,
    hexes: [],
    cities: [],
    impassable: []
}
