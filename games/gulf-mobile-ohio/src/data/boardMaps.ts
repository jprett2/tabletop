import { BoardMap } from './boardMap.js'
import { FRANCE_MAP } from './franceMap.js'
import { GERMANY_MAP } from './germanyMap.js'
import type { MapId } from './maps.js'
import { SOUTH_MAP } from './southMap.js'

// Every map the code knows; each game reads its board through `playedBoard(state.mapId)`.
export const BOARD_MAPS: Readonly<Record<MapId, BoardMap>> = {
    south: new BoardMap(SOUTH_MAP),
    france: new BoardMap(FRANCE_MAP),
    germany: new BoardMap(GERMANY_MAP)
}

export function boardMap(mapId: MapId): BoardMap {
    return BOARD_MAPS[mapId]
}
