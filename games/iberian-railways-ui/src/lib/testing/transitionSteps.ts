import { GameEngine, type GameAction } from '@tabletop/common'
import {
    IberianRailwaysRuntime,
    HydratedIberianRailwaysGameState,
    type IberianRailwaysGameState
} from '@tabletop/iberian-railways'
import type { PlayedTable } from './sessionHarness.js'

const engine = new GameEngine(IberianRailwaysRuntime)

export type TransitionStep = {
    from: HydratedIberianRailwaysGameState
    to: HydratedIberianRailwaysGameState
    action: GameAction
}

function hydrate(state: IberianRailwaysGameState): HydratedIberianRailwaysGameState {
    return new HydratedIberianRailwaysGameState(structuredClone(state))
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
