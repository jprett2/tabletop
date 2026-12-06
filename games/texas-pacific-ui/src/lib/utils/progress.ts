import {
    RAILROADS_OUT_OF_TRACK_TO_END,
    RAILROADS_SOLD_OUT_TO_END,
    RANCH_MARKERS,
    RANCHES_LEFT_TO_END,
    ROUNDS,
    endConditions,
    railroadsOutOfTrack,
    railroadsSoldOut,
    ranchesTaken,
    roundsPlayed,
    type TexasPacificGameState
} from '@tabletop/texas-pacific'

const RANCHES_TAKEN_TO_END = RANCH_MARKERS - RANCHES_LEFT_TO_END

export type ProgressView = {
    line: string
    // The round on the round track, and whether the game is over.
    round: number
    over: boolean
}

// The round, then the nearest of the other ends as a figure: "Round 3 of 8 · 9 of 15 ranches
// taken". Once an end is met it reads "last round", and at the end "Game over after round n".
export function progressView(state: TexasPacificGameState): ProgressView {
    const played = roundsPlayed(state.rounds)
    if (state.result !== undefined) {
        return { line: `Game over after round ${played}`, round: played, over: true }
    }
    const round = played + 1
    if (endConditions(state).length > 0 || round === ROUNDS) {
        return { line: `Round ${round} of ${ROUNDS} · last round`, round, over: false }
    }
    const ends = [
        {
            share: ranchesTaken(state) / RANCHES_TAKEN_TO_END,
            text: `${ranchesTaken(state)} of ${RANCHES_TAKEN_TO_END} ranches taken`
        },
        {
            share: railroadsSoldOut(state) / RAILROADS_SOLD_OUT_TO_END,
            text: `${railroadsSoldOut(state)} of ${RAILROADS_SOLD_OUT_TO_END} railroads sold out`
        },
        {
            share: railroadsOutOfTrack(state) / RAILROADS_OUT_OF_TRACK_TO_END,
            text: `${railroadsOutOfTrack(state)} of ${RAILROADS_OUT_OF_TRACK_TO_END} railroads out of track`
        }
    ]
    const nearest = ends.reduce((best, end) => (end.share > best.share ? end : best))
    return { line: `Round ${round} of ${ROUNDS} · ${nearest.text}`, round, over: false }
}
