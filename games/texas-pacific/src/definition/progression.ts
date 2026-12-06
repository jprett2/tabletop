import type { GameProgress, GameProgression } from '@tabletop/common'
import {
    RAILROADS_OUT_OF_TRACK_TO_END,
    RAILROADS_SOLD_OUT_TO_END,
    RANCH_MARKERS,
    RANCHES_LEFT_TO_END,
    ROUNDS
} from '../components/rules.js'
import {
    endConditions,
    railroadsOutOfTrack,
    railroadsSoldOut,
    roundsPlayed
} from '../model/endCheck.js'
import type { TexasPacificGameState } from '../model/gameState.js'
import { ranchesTaken } from '../model/ranches.js'

const RANCHES_TAKEN_TO_END = RANCH_MARKERS - RANCHES_LEFT_TO_END

// End of game: the round, and how far the four end conditions have come; once one holds, or
// in the eighth round, the next General Dividends end the game.
export class TexasPacificProgression implements GameProgression<TexasPacificGameState> {
    progress(state: TexasPacificGameState): GameProgress {
        if (state.turnManager.series.length === 0) {
            return { fraction: 0, label: 'Initial auctions' }
        }
        const played = roundsPlayed(state.rounds)
        if (state.result !== undefined) {
            const rounds = played === 1 ? 'round' : 'rounds'
            return { fraction: 1, label: `Game over after ${played} ${rounds}`, final: true }
        }
        const round = played + 1
        if (endConditions(state).length > 0 || round === ROUNDS) {
            return { fraction: 1, label: `Round ${round} · last round`, final: true }
        }
        const taken = ranchesTaken(state)
        const soldOut = railroadsSoldOut(state)
        const outOfTrack = railroadsOutOfTrack(state)
        return {
            fraction: Math.max(
                played / ROUNDS,
                taken / RANCHES_TAKEN_TO_END,
                soldOut / RAILROADS_SOLD_OUT_TO_END,
                outOfTrack / RAILROADS_OUT_OF_TRACK_TO_END
            ),
            label: `Round ${round} of ${ROUNDS} · ${taken} ranches taken · ${soldOut} sold out · ${outOfTrack} out of track`
        }
    }
}
