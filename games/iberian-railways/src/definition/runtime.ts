import { DefaultStateLogger, type GameRuntime } from '@tabletop/common'
import {
    IberianRailwaysGameStateValidator,
    type IberianRailwaysGameState,
    type HydratedIberianRailwaysGameState
} from '../model/gameState.js'
import { IberianRailwaysApiActions } from './apiActions.js'
import { IberianRailwaysColors } from './colors.js'
import { IberianRailwaysGameExploration } from './exploration.js'
import { IberianRailwaysHydrator } from './hydrator.js'
import { IberianRailwaysGameInitializer } from './initializer.js'
import { IberianRailwaysProgression } from './progression.js'
import { IberianRailwaysScoring } from './scoring.js'
import { IberianRailwaysStateHandlers } from './stateHandlers.js'

// Nothing is hidden: cash, loans, income, cards and the board are public, and the only random
// draw is the seat order at setup, from the public stream. So the runtime registers no
// `visibility` and nothing draws from the protected stream.
export const IberianRailwaysRuntime = {
    randomnessVersion: 1,
    exploration: new IberianRailwaysGameExploration(),
    initializer: new IberianRailwaysGameInitializer(),
    canonicalStateValidator: IberianRailwaysGameStateValidator,
    hydrator: new IberianRailwaysHydrator(),
    stateHandlers: IberianRailwaysStateHandlers,
    apiActions: IberianRailwaysApiActions,
    playerColors: IberianRailwaysColors,
    scoring: new IberianRailwaysScoring(),
    progression: new IberianRailwaysProgression(),
    stateLogger: new DefaultStateLogger()
} satisfies GameRuntime<IberianRailwaysGameState, HydratedIberianRailwaysGameState>
