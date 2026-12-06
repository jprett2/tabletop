import {
    ACTION_SPACES,
    RULE_TABLES,
    type ActionSpace,
    type HydratedIberianRailwaysGameState
} from '@tabletop/iberian-railways'

// One space of the Actions panel: the players whose marker is on it, in seat order. A player who
// is out has no marker.
export type ActionRow = { space: ActionSpace; playerIds: string[] }

export function actionRows(state: HydratedIberianRailwaysGameState): ActionRow[] {
    const remaining = state.turnManager.turnOrder.filter(
        (playerId) => !state.out.includes(playerId)
    )
    return ACTION_SPACES.map((space) => ({
        space,
        playerIds: remaining.filter(
            (playerId) => state.getPlayerState(playerId).lastAction === space
        )
    }))
}

// A seat in the status panel's order: whether it is to act, and whether it is out.
export type StatusSeat = { playerId: string; acting: boolean; out: boolean }

export function statusSeats(state: HydratedIberianRailwaysGameState): StatusSeat[] {
    const acting = state.result ? undefined : state.turnManager.currentTurn()?.playerId
    return state.turnManager.turnOrder.map((playerId) => ({
        playerId,
        acting: playerId === acting,
        out: state.out.includes(playerId)
    }))
}

// The Build limit panel's boxes, from the first limit to the last.
export const BUILD_LIMITS: readonly number[] = Array.from(
    { length: RULE_TABLES.buildLimit.maximum - RULE_TABLES.buildLimit.start + 1 },
    (_, index) => RULE_TABLES.buildLimit.start + index
)
