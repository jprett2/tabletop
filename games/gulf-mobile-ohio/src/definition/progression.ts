import type { GameProgress, GameProgression } from '@tabletop/common'
import { RAILROAD_COLOURS } from '../data/colours.js'
import type { GulfMobileOhioGameState } from '../model/gameState.js'
import { coloursOnTheMap } from '../rules/supply.js'
import { latestTurnNumber } from '../rules/turns.js'

// How far a game has come: the turn, and the colours with a cube on the map of the six, the whole
// way once the game is over. Everything it reads is public.
export class GulfMobileOhioProgression implements GameProgression<GulfMobileOhioGameState> {
    progress(state: GulfMobileOhioGameState): GameProgress {
        const colours = coloursOnTheMap(state).length
        const total = RAILROAD_COLOURS.length
        return {
            fraction: state.result === undefined ? colours / total : 1,
            label: `Turn ${latestTurnNumber(state)} · colours on the map ${colours} of ${total}`
        }
    }
}
