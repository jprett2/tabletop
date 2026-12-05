import { assertExists } from '@tabletop/common'
import * as Type from 'typebox'
import { boardMap } from '../data/boardMaps.js'
import { RAILROAD_IDS } from '../data/railroads.js'
import type { MachineState } from '../definition/states.js'
import type { HydratedSncfGameState, SncfProjectedState } from '../model/gameState.js'
import { buildableRailroads } from './placement.js'
import { canStartARailroad, startIsForced } from './startRailroad.js'
import { sellableRailroads } from './stock.js'
import { hasSupply } from './supply.js'

// The seat whose turn it is, as the turn manager holds it.
export function turnPlayerId(state: HydratedSncfGameState): string {
    const turn = state.turnManager.currentTurn()
    assertExists(turn, 'No turn is open')
    return turn.playerId
}

// The Turn: a turn's number in the game, the Locomotive's first turn being 1.
export const TurnNumber = Type.Integer({ minimum: 1 })

// The Turn: the number of the turn under way, or of the last turn once none is open, from the turn
// manager: turns ended plus the one open. History numbers each action by it, never by counting the
// actions a client has loaded (rules-interpretations: History).
export function turnNumber(state: SncfProjectedState): number {
    const { turnCounts, series } = state.turnManager
    const ended = Object.values(turnCounts).reduce((sum, count) => sum + count, 0)
    return ended + (series.some((turn) => turn.end === undefined) ? 1 : 0)
}

// The Turn: a round is once round the table, the Locomotive's seat first; round 1 holds the first
// turn of every seat.
export const RoundNumber = Type.Integer({ minimum: 1 })

// The Turn: the round of the turn under way, or of the last turn once none is open, from the turn
// manager's turn number and the seats in its turn order. History groups each action by it, never by
// counting the actions a client has loaded (rules-interpretations: History).
export function roundNumber(state: SncfProjectedState): number {
    return Math.max(1, Math.ceil(turnNumber(state) / state.turnManager.turnOrder.length))
}

// What every action records of when it was taken: its turn and its round.
export function turnStamp(state: SncfProjectedState): { turn: number; round: number } {
    return { turn: turnNumber(state), round: roundNumber(state) }
}

// The Turn: the seat whose turn it is, at the given step of it.
export function isTurnStepOf(
    state: HydratedSncfGameState,
    playerId: string,
    step: MachineState
): boolean {
    return state.machineState === step && state.turnManager.currentTurn()?.playerId === playerId
}

// Sell and Buy Stock: a seat holding a share has one it may sell whenever two boxes hold a share:
// whatever colour it sells, the other box has one to buy. Settled from public counts alone
// (rules-interpretations: A sale is always possible in France).
export function surelyHasASale(state: SncfProjectedState, playerId: string): boolean {
    const player = state.players.find((candidate) => candidate.playerId === playerId)
    assertExists(player, `No player ${playerId}`)
    const stockedBoxes = RAILROAD_IDS.filter((railroadId) => hasSupply(state, railroadId)).length
    return player.shareCount > 0 && stockedBoxes >= 2
}

// The Turn: the seat has an action to take on its turn: on Germany a railroad to start, a share to
// sell that leaves a buy, or a railroad to build; the turn that must start a railroad offers only
// the start. The public counts settle it on France; only when they cannot does this read the seat's
// own holdings (rules-interpretations: No action at all).
export function hasAnAction(state: HydratedSncfGameState, playerId: string): boolean {
    const board = boardMap(state.mapId)
    if (canStartARailroad(board, state)) {
        return true
    }
    return (
        !startIsForced(state) &&
        (surelyHasASale(state, playerId) ||
            buildableRailroads(board, state).length > 0 ||
            sellableRailroads(state, playerId).length > 0)
    )
}
