import type { GameProgress, GameProgression } from '@tabletop/common'
import { EMPTY_BOXES_TO_END } from '../data/limits.js'
import { boardMap } from '../data/boardMaps.js'
import { RAILROAD_IDS } from '../data/railroads.js'
import type { SncfProjectedState } from '../model/gameState.js'
import { purpleCities } from '../rules/endOfGame.js'
import { emptyBoxCount } from '../rules/supply.js'
import { railroadsIn } from '../rules/track.js'
import { MachineState } from './states.js'

function pointsLabel(points: number): string {
    return `${points} ${points === 1 ? 'point' : 'points'}`
}

// How far a game has come, from public counts only: the railroads' points, and on France the empty
// boxes toward the five that end it, on Germany the purple cities holding a railroad (End of the
// Game).
export class SncfProgression implements GameProgression<SncfProjectedState> {
    progress(state: SncfProjectedState): GameProgress {
        if (state.machineState === MachineState.EndOfGame) {
            return { fraction: 1, label: 'Game over', final: true }
        }
        const top = Math.max(...RAILROAD_IDS.map((railroadId) => state.points[railroadId]))
        if (state.mapId === 'map.de') {
            const purple = purpleCities(boardMap(state.mapId))
            // A board with no purple city has nothing to fill: only the points tell.
            if (purple.length === 0) {
                return { fraction: 0, label: `Top railroad ${pointsLabel(top)}` }
            }
            const filled = purple.filter(
                (city) => railroadsIn(state.track, city.hexId).length > 0
            ).length
            return {
                fraction: filled / purple.length,
                label: `${filled} of ${purple.length} purple cities filled, top railroad ${pointsLabel(top)}`
            }
        }
        const empty = emptyBoxCount(state)
        return {
            fraction: empty / EMPTY_BOXES_TO_END,
            label: `${empty} of ${EMPTY_BOXES_TO_END} boxes empty, top railroad ${pointsLabel(top)}`
        }
    }
}
