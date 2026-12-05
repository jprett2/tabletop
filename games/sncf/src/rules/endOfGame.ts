import * as Type from 'typebox'
import type { BoardMap, City } from '../data/boardMap.js'
import { boardMap } from '../data/boardMaps.js'
import { MARSEILLE } from '../data/franceMap.js'
import { EMPTY_BOXES_TO_END } from '../data/limits.js'
import type { MapId } from '../data/maps.js'
import type { HydratedSncfGameState, SncfProjectedState, Track } from '../model/gameState.js'
import { reachesAny } from './reach.js'
import { fitsStartRule, unstartedRailroads } from './startRailroad.js'
import { emptyBoxCount } from './supply.js'
import { railroadsIn, startedRailroads } from './track.js'
import { hasAnAction } from './turn.js'

// End of the Game: what ended the game. France: a railroad has built into Marseille, or five
// boxes are empty. Germany: every purple city holds a railroad, or some purple city never can. On
// any map, as a safeguard, the next seat has no action at all.
export type EndTrigger = Type.Static<typeof EndTrigger>
export const EndTrigger = Type.Union([
    Type.Literal('marseille'),
    Type.Literal('empty-boxes'),
    Type.Literal('purple-filled'),
    Type.Literal('purple-unreachable'),
    Type.Literal('no-action')
])

type MapEndCheck = (board: BoardMap, state: SncfProjectedState) => EndTrigger[]

// End of the Game (France): Marseille holds a railroad's cube, or five boxes are empty, counting
// the boxes as they stand when the turn completes (rules-interpretations: Marseille, Five empty
// boxes).
function franceEndTriggers(board: BoardMap, state: SncfProjectedState): EndTrigger[] {
    const triggers: EndTrigger[] = []
    if (railroadsIn(state.track, board.cityHexId(MARSEILLE)).length > 0) {
        triggers.push('marseille')
    }
    if (emptyBoxCount(state) >= EMPTY_BOXES_TO_END) {
        triggers.push('empty-boxes')
    }
    return triggers
}

// End of the Game (Germany): the purple cities, whose filling ends the game, in the map's order.
export function purpleCities(board: BoardMap): City[] {
    return board.cities.filter((city) => city.colour === 'purple')
}

// End of the Game (Germany): a railroad could still come to hold the city with no cube in it: some
// railroad on the map could enter it, one hex after another from its track, under the placement
// rules but whatever its box holds; or some railroad not yet on the map could start in it. Cube
// counts are ignored, since a sale refills a box (rules-interpretations: Germany's end).
export function mayStillBeFilled(board: BoardMap, track: Track, city: City): boolean {
    const reached = startedRailroads(track).some((railroadId) =>
        reachesAny(board, track, railroadId, (hexId) => hexId === city.hexId)
    )
    return reached || (unstartedRailroads(track).length > 0 && fitsStartRule(board, track, city.id))
}

// End of the Game (Germany): every purple city holds a railroad's cube, or some purple city with no
// cube can no longer come to hold one. Replaces both of France's conditions: Germany has no
// Marseille, and empty boxes do not end it (rules-interpretations: Germany's end).
function germanyEndTriggers(board: BoardMap, state: SncfProjectedState): EndTrigger[] {
    const empty = purpleCities(board).filter(
        (city) => railroadsIn(state.track, city.hexId).length === 0
    )
    if (empty.length === 0) {
        return ['purple-filled']
    }
    return empty.some((city) => !mayStillBeFilled(board, state.track, city))
        ? ['purple-unreachable']
        : []
}

// Each map's end check: Germany replaces France's with its own.
const MAP_END_CHECKS: Readonly<Record<MapId, MapEndCheck>> = {
    'map.fr': franceEndTriggers,
    'map.de': germanyEndTriggers
}

// End of the Game: checked once a turn is over, and only then; the game ends when any trigger
// holds. The map's own check reads public state only. Failing it, the game also ends if the seat
// next in turn order would have no action at all, which France never reaches (rules-interpretations:
// No action at all).
export function endTriggers(state: HydratedSncfGameState): EndTrigger[] {
    const triggers = MAP_END_CHECKS[state.mapId](boardMap(state.mapId), state)
    if (triggers.length > 0) {
        return triggers
    }
    const nextPlayerId = state.turnManager.nextPlayer(state.turnManager.lastPlayer())
    return hasAnAction(state, nextPlayerId) ? [] : ['no-action']
}
