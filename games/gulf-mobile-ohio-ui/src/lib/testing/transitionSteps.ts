import { GameEngine, type GameAction } from '@tabletop/common'
import {
    GulfMobileOhioRuntime,
    HydratedGulfMobileOhioGameState,
    type GulfMobileOhioGameState
} from '@tabletop/gulf-mobile-ohio'
import { tableWhere } from './scriptedPlay.js'
import type { PlayedTable } from './sessionHarness.js'

// The steps the platform's presenter replays (Colorado Midland's transitionSteps): each action,
// system actions included, with the state before it, the state after and the action as recorded.

const engine = new GameEngine(GulfMobileOhioRuntime)

export type TransitionStep = {
    from: HydratedGulfMobileOhioGameState
    to: HydratedGulfMobileOhioGameState
    action: GameAction
}

function hydrate(state: GulfMobileOhioGameState): HydratedGulfMobileOhioGameState {
    return new HydratedGulfMobileOhioGameState(structuredClone(state))
}

/** The steps from one position of a game to a later one. */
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

/**
 * The first step of a seeded scripted game (four seats, on the board in play) that satisfies
 * `found`: each move's steps are looked at as the game reaches them.
 */
export function scriptedStep(found: (step: TransitionStep) => boolean): TransitionStep {
    let step: TransitionStep | undefined
    let previous: PlayedTable | undefined
    tableWhere((table) => {
        const before = previous
        previous = table
        if (!before || table.actions.length <= before.actions.length) return false
        step = stepsBetween(before, table).find(found)
        return step !== undefined
    })
    if (!step) throw Error('No scripted step was found')
    return step
}
