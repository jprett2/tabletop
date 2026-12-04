import { assert, type GameProgress, type GameProgression } from '@tabletop/common'
import { totalClaims } from '../data/claims.js'
import { coloradoBoard, DISTRICT_IDS } from '../data/coloradoMap.js'
import { END_VP_THRESHOLD } from '../data/endConditions.js'
import { CLAIMS_DEALT, isPlayerCount } from '../data/playerCounts.js'
import type { ColoradoMidlandGameState } from '../model/gameState.js'
import { endTriggersAtRoundEnd } from '../rules/endOfGame.js'
import { railroadsIn } from '../rules/track.js'

type Measure = { fraction: number; label: string }

// How far a game has come: the round, and whichever end condition is nearest (the top victory
// points against 60, the fewest claims left in a Holding, the districts reached of ten). Once a
// condition is met, the round is the last. Everything it reads is public.
export class ColoradoMidlandProgression implements GameProgression<ColoradoMidlandGameState> {
    progress(state: ColoradoMidlandGameState): GameProgress {
        const board = coloradoBoard()
        const round = `Round ${state.roundManager.series.at(-1)?.number ?? 1}`
        if (endTriggersAtRoundEnd(board, state).length > 0) {
            return { fraction: 1, label: `${round} · last round`, final: true }
        }
        const reached = DISTRICT_IDS.filter(
            (districtId) => railroadsIn(state.track, board.districtHexId(districtId)).length > 0
        ).length
        const nearest = [topVp(state), fewestClaims(state), districtsReached(reached)].reduce(
            (near, measure) => (measure.fraction > near.fraction ? measure : near)
        )
        return { fraction: nearest.fraction, label: `${round} · ${nearest.label}` }
    }
}

function topVp(state: ColoradoMidlandGameState): Measure {
    const top = Math.max(...state.players.map((player) => player.vp))
    return { fraction: top / END_VP_THRESHOLD, label: `${top} of ${END_VP_THRESHOLD} VP` }
}

function fewestClaims(state: ColoradoMidlandGameState): Measure {
    const playerCount = state.players.length
    assert(isPlayerCount(playerCount), `No game of ${playerCount} players`)
    const dealt = CLAIMS_DEALT[playerCount]
    const fewest = Math.min(...state.players.map((player) => totalClaims(player.holdings)))
    return {
        fraction: (dealt - fewest) / dealt,
        label: `${fewest} ${fewest === 1 ? 'claim' : 'claims'} left`
    }
}

function districtsReached(reached: number): Measure {
    return {
        fraction: reached / DISTRICT_IDS.length,
        label: `${reached} of ${DISTRICT_IDS.length} districts reached`
    }
}
