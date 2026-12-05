import * as Type from 'typebox'
import type { BoardMap } from '../data/boardMap.js'
import { boardMap } from '../data/boardMaps.js'
import { MARSEILLE } from '../data/franceMap.js'
import { EMPTY_BOXES_TO_END } from '../data/limits.js'
import type { MapId } from '../data/maps.js'
import type { HydratedSncfGameState, SncfProjectedState } from '../model/gameState.js'
import { emptyBoxCount } from './supply.js'
import { railroadsIn } from './track.js'
import { hasAnAction } from './turn.js'

// End of the Game: what ended the game. France: a railroad has built into Marseille, or five
// boxes are empty. On any map, as a safeguard, the next seat has no action at all.
export type EndTrigger = Type.Static<typeof EndTrigger>
export const EndTrigger = Type.Union([
    Type.Literal('marseille'),
    Type.Literal('empty-boxes'),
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

// Each map's end check. Germany replaces France's with its own (Germany), which is not built yet:
// until it is, a Germany game has no end condition of its own.
const MAP_END_CHECKS: Readonly<Record<MapId, MapEndCheck>> = {
    'map.fr': franceEndTriggers,
    'map.de': () => []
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
