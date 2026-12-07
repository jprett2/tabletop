import { GameEngine, type GameAction } from '@tabletop/common'
import {
    HydratedTexasPacificGameState,
    TexasPacificRuntime,
    type TexasPacificGameState
} from '@tabletop/texas-pacific'
import type { PlayedTable } from './sessionHarness.js'

const engine = new GameEngine(TexasPacificRuntime)

export type TransitionStep = {
    from: HydratedTexasPacificGameState
    to: HydratedTexasPacificGameState
    action: GameAction
}

function hydrate(state: TexasPacificGameState): HydratedTexasPacificGameState {
    return new HydratedTexasPacificGameState(structuredClone(state))
}

/**
 * The steps the platform's presenter replays between two positions of one game, one an action,
 * system actions included: each with the state before it, the state after and the action as it
 * was recorded.
 */
export function stepsBetween(before: PlayedTable, after: PlayedTable): TransitionStep[] {
    let state = before.state
    return after.actions.slice(before.actions.length).map((action) => {
        const next = engine.applyProcessedAction({
            action: structuredClone(action),
            state,
            game: after.game
        })
        const step = { from: hydrate(state), to: hydrate(next), action }
        state = next
        return step
    })
}

/** The one step of the given action type between two positions. */
export function stepOf(before: PlayedTable, after: PlayedTable, type: string): TransitionStep {
    const found = stepsBetween(before, after).filter((step) => step.action.type === type)
    const [step] = found
    if (!step || found.length !== 1) {
        throw Error(`Expected one ${type} step, found ${found.length}`)
    }
    return step
}

/**
 * The step of a saved game's last action of the given type: the game's state taken back to just
 * before that action, and played forward over it.
 */
export function lastStepOf(table: PlayedTable, type: string): TransitionStep {
    const index = table.actions.findLastIndex((action) => action.type === type)
    const action = table.actions[index]
    if (!action) throw Error(`No ${type} in the game`)
    let state = structuredClone(table.state)
    for (const later of table.actions.slice(index).toReversed()) {
        state = engine.undoProcessedAction({ action: withDates(later), state })
    }
    const next = engine.applyProcessedAction({
        action: withDates(structuredClone(action)),
        state,
        game: table.game
    })
    return { from: hydrate(state), to: hydrate(next), action }
}

// A saved game writes dates as ISO strings; the engine takes them as dates.
function withDates(action: GameAction): GameAction {
    return action.createdAt === undefined
        ? action
        : { ...action, createdAt: new Date(action.createdAt) }
}
