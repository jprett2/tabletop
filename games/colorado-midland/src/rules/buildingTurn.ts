import { assertExists } from '@tabletop/common'
import type { BoardMap } from '../data/boardMap.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { anyPlacementFits } from './placement.js'
import { takeoverOffer } from './supply.js'
import { turnPlayerId } from './turnOrder.js'

// Build Railroad Track: cubes are placed only in the turn player's own Build.
export function isBuildingTurnOf(
    state: HydratedColoradoMidlandGameState,
    playerId: string
): boolean {
    return state.building !== undefined && turnPlayerId(state) === playerId
}

// A Build is over at 0 points, or once no placement fits the points left; it never looks ahead
// (rules-interpretations: Placement by placement). A takeover offered on a railroad's last cube is
// answered first (rules-interpretations: Takeover at once and final).
export function buildIsOver(board: BoardMap, state: HydratedColoradoMidlandGameState): boolean {
    assertExists(state.building, 'No Build is open')
    const { pointsLeft } = state.building
    return (
        takeoverOffer(state) === undefined &&
        (pointsLeft === 0 || !anyPlacementFits(board, state, pointsLeft))
    )
}
