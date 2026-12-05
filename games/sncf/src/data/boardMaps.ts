import { BoardMap } from './boardMap.js'
import { FRANCE_MAP } from './franceMap.js'
import { GERMANY_MAP } from './germanyMap.js'
import type { MapId } from './maps.js'

// Both sides of the board, as the game plays them.
export const BOARD_MAPS: Readonly<Record<MapId, BoardMap>> = {
    'map.fr': new BoardMap(FRANCE_MAP),
    'map.de': new BoardMap(GERMANY_MAP)
}

// Components: the side of the board the game is played on.
export function boardMap(mapId: MapId): BoardMap {
    return BOARD_MAPS[mapId]
}
