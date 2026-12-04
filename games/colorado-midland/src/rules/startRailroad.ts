import type { BoardMap } from '../data/boardMap.js'
import { CITY_IDS, type CityId } from '../data/coloradoMap.js'
import type { Track } from '../model/gameState.js'
import { hasRoomIn } from './placement.js'
import { unusedColourGroups, type TakeoverPosition } from './supply.js'

// Start a Railroad: any of the four cities holding fewer than three railroads.
export function citiesWithRoom(board: BoardMap, track: Track): CityId[] {
    return CITY_IDS.filter((cityId) => hasRoomIn(board, track, board.cityHexId(cityId)))
}

// Start a Railroad needs an unused colour group and a city with room
// (rules-interpretations: Start a railroad).
export function canStartRailroad(
    board: BoardMap,
    position: Pick<TakeoverPosition, 'track' | 'railroads'>
): boolean {
    return (
        unusedColourGroups(position.railroads).length > 0 &&
        citiesWithRoom(board, position.track).length > 0
    )
}
