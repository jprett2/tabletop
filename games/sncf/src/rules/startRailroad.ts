import { distanceAxial } from '@tabletop/common'
import type { BoardMap, CityId } from '../data/boardMap.js'
import { hexIdToAxial, isHexId, type HexId } from '../data/hexes.js'
import { START_DISTANCE } from '../data/limits.js'
import { RAILROAD_IDS, startsByAction, type RailroadId } from '../data/railroads.js'
import type { SncfProjectedState, Track } from '../model/gameState.js'
import { hasSupply } from './supply.js'
import { startedRailroads } from './track.js'

// Germany, Start a Railroad: the number of hexes between two hexes counted on the grid, heavy
// black lines making no difference (rules-interpretations: Four hexes away).
export function startHexDistance(board: BoardMap, a: HexId, b: HexId): number {
    return distanceAxial(hexIdToAxial(board.orientation, a), hexIdToAxial(board.orientation, b))
}

// Germany, Start a Railroad: the hexes holding any railroad's cube, which a start keeps its distance
// from.
function occupiedHexIds(track: Track): HexId[] {
    return Object.entries(track)
        .filter(([, railroadIds]) => railroadIds.length > 0)
        .map(([hexId]) => hexId)
        .filter(isHexId)
}

// Germany, Start a Railroad: the city lies at least 4 hexes from every hex holding another
// railroad's cube. The railroad starting has none on the map, so every cube counts; a city holding
// a cube is 0 hexes from it (rules-interpretations: Four hexes away).
export function fitsStartRule(board: BoardMap, track: Track, cityId: CityId): boolean {
    const cityHexId = board.cityHexId(cityId)
    return occupiedHexIds(track).every(
        (hexId) => startHexDistance(board, cityHexId, hexId) >= START_DISTANCE
    )
}

// Germany, Start a Railroad: the cities a railroad may start in, in the map's order.
export function startCities(board: BoardMap, track: Track): CityId[] {
    return board.cities
        .filter((city) => fitsStartRule(board, track, city.id))
        .map((city) => city.id)
}

// Germany, Start a Railroad: the railroads with no cube on the map, in railroad order.
export function unstartedRailroads(track: Track): RailroadId[] {
    const started = new Set(startedRailroads(track))
    return RAILROAD_IDS.filter((railroadId) => !started.has(railroadId))
}

// Germany, Start a Railroad: the railroads that may start, in railroad order: on a map that starts
// railroads by this action, each with no cube on the map and a cube in its box.
export function startableRailroads(state: SncfProjectedState): RailroadId[] {
    if (!startsByAction(state.mapId)) {
        return []
    }
    return unstartedRailroads(state.track).filter((railroadId) => hasSupply(state, railroadId))
}

// Germany, Start a Railroad: some railroad may start, and some city lies 4 hexes from every
// railroad's track (rules-interpretations: When a railroad may start).
export function canStartARailroad(board: BoardMap, state: SncfProjectedState): boolean {
    return startableRailroads(state).length > 0 && startCities(board, state.track).length > 0
}

// Germany, Start a Railroad: this railroad may start in this city of the board.
export function mayStart(
    board: BoardMap,
    state: SncfProjectedState,
    railroadId: RailroadId,
    cityId: string
): boolean {
    return (
        board.hasCity(cityId) &&
        startableRailroads(state).includes(railroadId) &&
        fitsStartRule(board, state.track, cityId)
    )
}

// Germany, Start a Railroad: the Locomotive's first turn must start a railroad. It is the one turn
// that begins with no railroad on the map, since every later turn follows a start, and track never
// leaves the map (rules-interpretations: When a railroad may start).
export function startIsForced(state: SncfProjectedState): boolean {
    return startsByAction(state.mapId) && startedRailroads(state.track).length === 0
}
