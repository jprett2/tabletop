import { DefaultStateLogger, type GameRuntime } from '@tabletop/common'
import {
    BalkanRailwaysGameStateValidator,
    type BalkanRailwaysGameState,
    type HydratedBalkanRailwaysGameState
} from '../model/gameState.js'
import { BalkanRailwaysApiActions } from './apiActions.js'
import { BalkanRailwaysColors } from './colors.js'
import { BalkanRailwaysGameExploration } from './exploration.js'
import { BalkanRailwaysHydrator } from './hydrator.js'
import { BalkanRailwaysGameInitializer } from './initializer.js'
import { BalkanRailwaysProgression } from './progression.js'
import { BalkanRailwaysScoring } from './scoring.js'
import { BalkanRailwaysStateHandlers } from './stateHandlers.js'

// Nothing is hidden: cash, loans, income, cards and the board are public, and the only random
// draw is the seat order at setup, from the public stream. So the runtime registers no
// `visibility` and nothing draws from the protected stream.
export const BalkanRailwaysRuntime = {
    randomnessVersion: 1,
    exploration: new BalkanRailwaysGameExploration(),
    initializer: new BalkanRailwaysGameInitializer(),
    canonicalStateValidator: BalkanRailwaysGameStateValidator,
    hydrator: new BalkanRailwaysHydrator(),
    stateHandlers: BalkanRailwaysStateHandlers,
    apiActions: BalkanRailwaysApiActions,
    playerColors: BalkanRailwaysColors,
    scoring: new BalkanRailwaysScoring(),
    progression: new BalkanRailwaysProgression(),
    stateLogger: new DefaultStateLogger()
} satisfies GameRuntime<BalkanRailwaysGameState, HydratedBalkanRailwaysGameState>
