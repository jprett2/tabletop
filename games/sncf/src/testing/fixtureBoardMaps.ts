import { BoardMap } from '../data/boardMap.js'
import type { MapId } from '../data/maps.js'
import { FIXTURE_MAP, GERMANY_FIXTURE_MAP } from './fixtureMap.js'

// For specs only, in place of `data/boardMaps.ts` until the boards are transcribed: a spec that plays
// a game mocks that module with this one, so the engine plays on the fixture maps.
//
//   vi.mock('../data/boardMaps.js', () => import('../testing/fixtureBoardMaps.js'))
export const BOARD_MAPS: Readonly<Record<MapId, BoardMap>> = {
    'map.fr': new BoardMap(FIXTURE_MAP),
    'map.de': new BoardMap(GERMANY_FIXTURE_MAP)
}

export function boardMap(mapId: MapId): BoardMap {
    return BOARD_MAPS[mapId]
}
