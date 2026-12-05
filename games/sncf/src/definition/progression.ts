import type { GameProgress, GameProgression } from '@tabletop/common'
import { EMPTY_BOXES_TO_END } from '../data/limits.js'
import { RAILROAD_IDS } from '../data/railroads.js'
import type { SncfProjectedState } from '../model/gameState.js'
import { emptyBoxCount } from '../rules/supply.js'
import { MachineState } from './states.js'

function pointsLabel(points: number): string {
    return `${points} ${points === 1 ? 'point' : 'points'}`
}

// How far a game has come, from public counts only: the railroads' points, and on France the empty
// boxes toward the five that end it (End of the Game). Germany's end is not decided by the boxes,
// so its report names the leading railroad's points alone until its own end check is built.
export class SncfProgression implements GameProgression<SncfProjectedState> {
    progress(state: SncfProjectedState): GameProgress {
        if (state.machineState === MachineState.EndOfGame) {
            return { fraction: 1, label: 'Game over', final: true }
        }
        const top = Math.max(...RAILROAD_IDS.map((railroadId) => state.points[railroadId]))
        if (state.mapId !== 'map.fr') {
            return { fraction: 0, label: `Top railroad ${pointsLabel(top)}` }
        }
        const empty = emptyBoxCount(state)
        const lastBox = empty === EMPTY_BOXES_TO_END - 1
        return {
            fraction: empty / EMPTY_BOXES_TO_END,
            label: `${empty} of ${EMPTY_BOXES_TO_END} boxes empty, top railroad ${pointsLabel(top)}`,
            ...(lastBox ? { final: true } : {})
        }
    }
}
