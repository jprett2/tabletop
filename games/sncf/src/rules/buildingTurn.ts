import { assertExists } from '@tabletop/common'
import * as Type from 'typebox'
import type { BoardMap } from '../data/boardMap.js'
import { BUILD_LIMIT } from '../data/limits.js'
import type { RailroadId } from '../data/railroads.js'
import type { BuildingTurn, HydratedSncfGameState, SncfProjectedState } from '../model/gameState.js'
import { hasLegalPlacement } from './placement.js'
import { hasSupply } from './supply.js'

// Build Railroad Track: why a build ended by itself: five track placed, the railroad's box empty,
// or no hex left that it may enter.
export type FinishBuildReason = Type.Static<typeof FinishBuildReason>
export const FinishBuildReason = Type.Union([
    Type.Literal('limit'),
    Type.Literal('empty-box'),
    Type.Literal('nothing-legal')
])

// Build Railroad Track: track is placed only in the seat's own building turn.
export function isBuildingTurnOf(state: HydratedSncfGameState, playerId: string): boolean {
    return state.building !== undefined && state.turnManager.currentTurn()?.playerId === playerId
}

// Build Railroad Track: a railroad builds one to five track, each a cube from its box placed where
// the placement test allows; the build ends by itself once it can place no more.
export function buildingTurnEnd(
    board: BoardMap,
    state: SncfProjectedState,
    building: BuildingTurn
): FinishBuildReason | undefined {
    if (building.placed >= BUILD_LIMIT) {
        return 'limit'
    }
    if (!hasSupply(state, building.railroadId)) {
        return 'empty-box'
    }
    return hasLegalPlacement(board, state, building.railroadId) ? undefined : 'nothing-legal'
}

// Leaves the building turn, returning its railroad and how many track it placed.
export function closeBuildingTurn(state: SncfProjectedState): {
    railroadId: RailroadId
    placed: number
} {
    assertExists(state.building, 'No building turn is open')
    const { railroadId, placed } = state.building
    state.building = undefined
    return { railroadId, placed }
}
