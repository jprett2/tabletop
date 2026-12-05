import { assertExists } from '@tabletop/common'
import type { MachineState } from '../definition/states.js'
import type { HydratedSncfGameState } from '../model/gameState.js'

// The seat whose turn it is, as the turn manager holds it.
export function turnPlayerId(state: HydratedSncfGameState): string {
    const turn = state.turnManager.currentTurn()
    assertExists(turn, 'No turn is open')
    return turn.playerId
}

// The Turn: the seat whose turn it is, at the given step of it.
export function isTurnStepOf(
    state: HydratedSncfGameState,
    playerId: string,
    step: MachineState
): boolean {
    return state.machineState === step && state.turnManager.currentTurn()?.playerId === playerId
}
