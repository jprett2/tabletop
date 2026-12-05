import type { GameProgress, GameProgression } from '@tabletop/common'
import { SHARES_PER_RAILROAD, TRACK_CUBES_PER_RAILROAD } from '../model/economy.js'
import { HydratedSpGameState, type SpGameState } from '../model/gameState.js'
import { RAILROAD_ORDER } from '../model/railroads.js'

// The game ends when a railroad has placed every track cube or players hold every share, so
// whichever is nearer measures how far it has gone.
export class SpProgression implements GameProgression<SpGameState> {
    progress(data: SpGameState): GameProgress {
        const state = new HydratedSpGameState(data)
        const cubesPlaced = Math.max(
            ...RAILROAD_ORDER.map(
                (railroadId) => TRACK_CUBES_PER_RAILROAD - state.cubesLeft(railroadId)
            )
        )
        const allShares = SHARES_PER_RAILROAD * RAILROAD_ORDER.length
        const sharesHeld = state.railroads.reduce(
            (sum, railroad) => sum + railroad.owners.length,
            0
        )
        const progress: GameProgress = {
            fraction: Math.max(cubesPlaced / TRACK_CUBES_PER_RAILROAD, sharesHeld / allShares),
            label: `Round ${state.roundNumber()} · Cubes ${cubesPlaced}/${TRACK_CUBES_PER_RAILROAD} · Shares ${sharesHeld}/${allShares}`
        }
        if (state.result !== undefined) {
            progress.final = true
        }
        return progress
    }
}
