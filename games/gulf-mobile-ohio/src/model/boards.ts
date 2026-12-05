import type { BoardMap } from '../data/boardMap.js'
import { boardMap } from '../data/boardMaps.js'
import type { MapId } from '../data/maps.js'

// The board each map is played on: its own, unless specs play it on a test board while the real
// maps' hex tables are not transcribed. It is held here, outside the game state, which never stores
// its board and so reads it the same way through a guarded view of the state.
let boardOfMap: (mapId: MapId) => BoardMap = boardMap

export function playedBoard(mapId: MapId): BoardMap {
    return boardOfMap(mapId)
}

// For specs only: play each map on the board given.
export function playMapsOn(boardFor: (mapId: MapId) => BoardMap): void {
    boardOfMap = boardFor
}
