import * as Type from 'typebox'
import { RAILROAD_COLOURS } from '../data/colours.js'
import type { BoardPosition, GulfMobileOhioGameState } from '../model/gameState.js'
import { coloursOnTheMap } from './supply.js'

export const END_CAUSES = ['six-colours', 'all-passed'] as const

// What ended the game: all six colours on the map after a completed charter, or every player
// passing in a row.
export const EndCause = Type.Enum(END_CAUSES)
export type EndCause = Type.Static<typeof EndCause>

// End of the game: every colour has a cube on the map; a cube on a Charter share is not on the map
// (rules-interpretations: Six colours on the map). Judged only after a completed charter.
export function allColoursOnTheMap(position: BoardPosition): boolean {
    return coloursOnTheMap(position).length === RAILROAD_COLOURS.length
}

// End of the game: as many passes in a row as there are players, a cancelled charter counting as
// a Pass (rules-interpretations: All pass).
export function allPassed(
    state: Pick<GulfMobileOhioGameState, 'consecutivePasses' | 'players'>
): boolean {
    return state.consecutivePasses >= state.players.length
}

// End of the game: every player has passed in a row, or the turn ended with a completed charter
// that left all six colours on the map; undefined while the game goes on (rules-interpretations:
// All pass, Six colours on the map).
export function endCause(
    state: Pick<GulfMobileOhioGameState, 'consecutivePasses' | 'players' | 'turnEnd'> &
        BoardPosition
): EndCause | undefined {
    if (allPassed(state)) {
        return 'all-passed'
    }
    if (state.turnEnd === 'charter-completed' && allColoursOnTheMap(state)) {
        return 'six-colours'
    }
    return undefined
}

// The result: the most victory points win, and the players tied on the most share the win, with no
// tiebreak (rules-interpretations: Most victory points wins; ties share the win).
export function winningPlayerIds(
    players: readonly Pick<GulfMobileOhioGameState['players'][number], 'playerId' | 'vp'>[]
): string[] {
    const most = Math.max(...players.map((player) => player.vp))
    return players.filter((player) => player.vp === most).map((player) => player.playerId)
}
